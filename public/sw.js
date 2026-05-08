self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

/** TierTrack Web Push Notification Support */
self.addEventListener('push', function(event) {
  let data = { 
    title: 'TierTrack Alert', 
    body: 'Resource needs attention',
    tag: 'tiertrack-alert'
  };
  
  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch(e) {}

  const options = {
    body: data.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: data.tag || 'tiertrack-alert',
    requireInteraction: true,
    actions: [
      { action: 'open', title: 'View App' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(windowClients => {
      if (windowClients.length > 0) {
        windowClients[0].focus();
        // Option here could be to postMessage to reload
      } else {
        clients.openWindow('/');
      }
    })
  );
});
