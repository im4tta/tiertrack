import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import pg from 'pg';
import webPush from 'web-push';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import cron from 'node-cron';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(bodyParser.json());

// Setup VAPID for web push
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidEmail = process.env.VAPID_EMAIL;

if (!vapidPublicKey || !vapidPrivateKey || !vapidEmail) {
  console.error('❌ Missing VAPID env vars (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_EMAIL). Push notifications disabled.');
} else {
  webPush.setVapidDetails(`mailto:${vapidEmail}`, vapidPublicKey, vapidPrivateKey);
}

// Push subscription endpoints - uses DB with memory fallback

app.post('/api/push-subscribe', async (req, res) => {
  const { endpoint, keys } = req.body;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ error: 'Invalid subscription data' });
  }
  
  try {
    if (pool) {
      await pool.query(
        `INSERT INTO push_subscriptions (endpoint, p256dh, auth) 
         VALUES ($1, $2, $3) 
         ON CONFLICT (endpoint) DO UPDATE SET created_at = CURRENT_TIMESTAMP`,
        [endpoint, keys.p256dh, keys.auth]
      );
    }
    res.status(201).json({ success: true });
  } catch (e) {
    console.error('Failed to save subscription:', e);
    res.status(500).json({ error: 'Failed to save subscription' });
  }
});

app.post('/api/push-notify', async (req, res) => {
  const { title, message } = req.body;
  const payload = JSON.stringify({ title, body: message, tag: 'tiertrack-alert' });
  
  let subscriptions: any[] = [];
  
  // Get subscriptions from DB if available
  if (pool) {
    try {
      const result = await pool.query('SELECT endpoint, p256dh, auth FROM push_subscriptions');
      subscriptions = result.rows.map(row => ({
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth }
      }));
    } catch (e) {
      console.error('Failed to fetch subscriptions:', e);
    }
  }
  
  const failedEndpoints: string[] = [];
  
  for (const sub of subscriptions) {
    try {
      await webPush.sendNotification(sub, payload);
    } catch (e: any) {
      console.error('Push error:', e);
      // Remove expired subscriptions (404/410)
      if (e.statusCode === 404 || e.statusCode === 410) {
        failedEndpoints.push(sub.endpoint);
      }
    }
  }
  
  // Clean up expired subscriptions from DB
  if (pool && failedEndpoints.length > 0) {
    try {
      await pool.query(
        'DELETE FROM push_subscriptions WHERE endpoint = ANY($1)',
        [failedEndpoints]
      );
    } catch (e) {
      console.error('Failed to cleanup expired subscriptions:', e);
    }
  }
  
  res.status(200).json({ success: true, sent: subscriptions.length - failedEndpoints.length, removed: failedEndpoints.length });
});


// Neon DB Setup
const { Pool } = pg;
const pool = process.env.DATABASE_URL 
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }) 
  : null;

// Initialize DB schema
if (pool) {
  pool.query(`
    CREATE TABLE IF NOT EXISTS resources (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      type VARCHAR(50) NOT NULL,
      status VARCHAR(50) NOT NULL,
      x FLOAT NOT NULL,
      y FLOAT NOT NULL,
      email VARCHAR(255),
      "dashboardUrl" VARCHAR(255)
    );
    ALTER TABLE resources ADD COLUMN IF NOT EXISTS email VARCHAR(255);
    ALTER TABLE resources ADD COLUMN IF NOT EXISTS "dashboardUrl" VARCHAR(255);
    CREATE TABLE IF NOT EXISTS links (
      id VARCHAR(255) PRIMARY KEY,
      source_id VARCHAR(255) NOT NULL,
      target_id VARCHAR(255) NOT NULL
    );
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id SERIAL PRIMARY KEY,
      endpoint VARCHAR(500) NOT NULL UNIQUE,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `).then(() => console.log('✅ DB tables created')).catch(e => console.error('DB error:', e));
} else {
  console.log('⚠️ No DATABASE_URL provided.');
}

// SSE Setup for Realtime Sync
let sseClients: { id: number, res: express.Response }[] = [];

app.get('/api/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  const clientId = Date.now();
  const newClient = { id: clientId, res };
  sseClients.push(newClient);

  req.on('close', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
  });
});

function broadcastEvent(type: string, payload?: any) {
  const dataString = JSON.stringify(payload || {});
  for (const client of sseClients) {
    client.res.write(`event: ${type}\n`);
    client.res.write(`data: ${dataString}\n\n`);
  }
}

app.get('/api/resources', async (req, res) => {
  if (!pool) return res.json([]);
  try {
    const result = await pool.query('SELECT id, name, type, status, x, y, email, "dashboardUrl" FROM resources');
    res.json(result.rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.post('/api/resources', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'No DB' });
  try {
    const { id, name, type, status, x, y, email, dashboardUrl } = req.body;
    const result = await pool.query(
      'INSERT INTO resources (id, name, type, status, x, y, email, "dashboardUrl") VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [id, name, type, status, x, y, email, dashboardUrl]
    );
    broadcastEvent('sync');
    res.json(result.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.put('/api/resources/:id', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'No DB' });
  try {
    const { id } = req.params;
    const keys = Object.keys(req.body);
    const setClauses = keys.map((key, i) => `"${key}" = $${i+1}`).join(', ');
    const values = keys.map(key => req.body[key]);
    values.push(id);
    
    const result = await pool.query(
      `UPDATE resources SET ${setClauses} WHERE id = $${values.length} RETURNING *`,
      values
    );
    broadcastEvent('sync');
    res.json(result.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/resources/:id', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'No DB' });
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM links WHERE source_id = $1 OR target_id = $1', [id]);
    await pool.query('DELETE FROM resources WHERE id = $1', [id]);
    broadcastEvent('sync');
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.get('/api/links', async (req, res) => {
  if (!pool) return res.json([]);
  try {
    const result = await pool.query('SELECT id, source_id as "sourceId", target_id as "targetId" FROM links');
    res.json(result.rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.post('/api/links', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'No DB' });
  try {
    const { id, sourceId, targetId } = req.body;
    await pool.query(
      'INSERT INTO links (id, source_id, target_id) VALUES ($1, $2, $3)',
      [id, sourceId, targetId]
    );
    broadcastEvent('sync');
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/links/:id', async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'No DB' });
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM links WHERE id = $1', [id]);
    broadcastEvent('sync');
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});


// Firebase Admin for cron job to query Firestore
let adminDb: ReturnType<typeof getFirestore> | null = null;
if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    const adminApp = initializeApp({ credential: cert(serviceAccount) }, 'admin');
    adminDb = getFirestore(adminApp);
    console.log('✅ Firebase Admin initialized for cron jobs');
  } catch (e) {
    console.error('⚠️ Firebase Admin init failed:', e);
  }
}

// Cron job: Check for paused resources needing 7-day reminders
// Runs daily at 9:00 AM
cron.schedule('0 9 * * *', async () => {
  if (!adminDb || !pool) {
    console.log('⏭️ Skipping reminder check - Firebase Admin or DB not available');
    return;
  }

  console.log('🔔 Running daily reminder check...');

  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Query Firestore for paused resources older than 7 days
    const snapshot = await adminDb
      .collection('resources')
      .where('status', '==', 'Paused')
      .where('pausedAt', '<=', sevenDaysAgo.toISOString())
      .get();

    if (snapshot.empty) {
      console.log('✅ No paused resources need reminders');
      return;
    }

    const resources = snapshot.docs.map(d => d.data());
    console.log(`📊 Found ${resources.length} paused resources needing reminders`);

    // Get all push subscriptions
    const subResult = await pool.query('SELECT endpoint, p256dh, auth FROM push_subscriptions');
    const subscriptions = subResult.rows.map(row => ({
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth }
    }));

    if (subscriptions.length === 0) {
      console.log('⚠️ No push subscriptions found');
      return;
    }

    // Send notification for each resource
    const failedEndpoints: string[] = [];
    let sentCount = 0;

    for (const resource of resources) {
      const payload = JSON.stringify({
        title: `⏰ ${resource.name} - Paused for 7+ days`,
        body: `Resource "${resource.name}" has been paused for over 7 days. Consider resuming or reviewing.`,
        tag: `tiertrack-paused-${resource.id}`,
        data: { resourceId: resource.id, type: 'paused-reminder' }
      });

      for (const sub of subscriptions) {
        try {
          await webPush.sendNotification(sub, payload);
          sentCount++;
        } catch (e: any) {
          if (e.statusCode === 404 || e.statusCode === 410) {
            failedEndpoints.push(sub.endpoint);
          }
        }
      }
    }

    // Clean up expired subscriptions
    if (failedEndpoints.length > 0) {
      const uniqueFailed = [...new Set(failedEndpoints)];
      await pool.query(
        'DELETE FROM push_subscriptions WHERE endpoint = ANY($1)',
        [uniqueFailed]
      );
      console.log(`🗑️ Removed ${uniqueFailed.length} expired subscriptions`);
    }

    console.log(`✅ Reminder check complete: ${sentCount} notifications sent`);

  } catch (e) {
    console.error('❌ Reminder check failed:', e);
  }
});

console.log('⏰ Daily reminder cron scheduled for 9:00 AM');

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
