import React, { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Sidebar } from './components/Sidebar.tsx';
import { Dashboard } from './routes/Dashboard.tsx';
import { Resources } from './routes/Resources.tsx';
import { FlowMap } from './routes/FlowMap.tsx';
import { useStore } from './store.ts';
import './index.css';
import { auth } from './lib/firebase.ts';
import { onAuthStateChanged, signInWithRedirect, signInWithPopup, GoogleAuthProvider, signOut, getRedirectResult } from 'firebase/auth';

const ALLOWED_EMAILS = (import.meta.env.VITE_ALLOWED_EMAILS || '')
  .split(',')
  .map((e: string) => e.trim())
  .filter(Boolean);


function AuthWrapper({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(true);
  const [errorMSG, setErrorMSG] = useState('');
  const initRealtimeData = useStore(state => state.initRealtimeData);
  const stopRealtimeData = useStore(state => state.stopRealtimeData);

  useEffect(() => {
    console.log('AuthWrapper useEffect - starting');
    
    // Handle redirect result when returning from Google auth
    getRedirectResult(auth).then((result) => {
      console.log('getRedirectResult result:', result);
      if (result?.user) {
        console.log('User authenticated:', result.user.email);
        console.log('User email in ALLOWED_EMAILS:', ALLOWED_EMAILS.includes(result.user.email || ''));
        
        if (!ALLOWED_EMAILS.includes(result.user.email || '')) {
          console.log('User email not in allowed list, signing out');
          signOut(auth);
          setErrorMSG('Unauthorized account.');
          setUser(null);
          setLoading(false);
        } else {
          console.log('User authorized, setting up session');
          setUser(result.user);
          initRealtimeData();
          requestNotificationPermission();
          setLoading(false);
        }
      } else {
        console.log('No user from redirect result');
        setLoading(false);
      }
    }).catch((e: any) => {
      console.error('getRedirectResult error:', e);
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
        setErrorMSG('Failed to sign in: ' + (e.message || e.code));
      }
      setLoading(false);
    });

    const unsub = onAuthStateChanged(auth, (u) => {
      console.log('onAuthStateChanged triggered with user:', u?.email);
      if (u) {
        console.log('Checking if user email is allowed:', u.email, 'in', ALLOWED_EMAILS);
        if (!ALLOWED_EMAILS.includes(u.email || '')) {
          console.log('User email not allowed, signing out');
          signOut(auth);
          setErrorMSG('Unauthorized account.');
          setUser(null);
        } else {
          console.log('User allowed, setting up session');
          setUser(u);
          initRealtimeData();
          // Request push notification permission
          requestNotificationPermission();
        }
      } else {
        console.log('No user in onAuthStateChanged');
        setUser(null);
        stopRealtimeData();
      }
      setLoading(false);
    });
    return unsub;
  }, [initRealtimeData, stopRealtimeData]);

  const handleLogin = async () => {
    console.log('handleLogin called');
    setErrorMSG('');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      console.log('Starting signInWithPopup (temporarily switched from redirect)');
      const result = await signInWithPopup(auth, provider);
      console.log('signInWithPopup completed with result:', result);
      
      // Handle the result directly since popup returns immediately
      if (result?.user) {
        console.log('Popup authentication successful for user:', result.user.email);
        if (!ALLOWED_EMAILS.includes(result.user.email || '')) {
          console.log('User email not in allowed list, signing out');
          signOut(auth);
          setErrorMSG('Unauthorized account.');
          setUser(null);
        } else {
          console.log('User authorized, setting up session');
          setUser(result.user);
          initRealtimeData();
          requestNotificationPermission();
        }
      }
    } catch (e: any) {
      console.error('signInWithPopup error:', e);
      setErrorMSG('Failed to sign in: ' + (e.message || e.code));
    }
  }

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-zinc-50 dark:bg-[#0c0c0e] text-zinc-900 dark:text-white">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50 dark:bg-[#0c0c0e] text-zinc-900 dark:text-white">
        <div className="flex flex-col items-center gap-6 p-10 max-w-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#fbbf24] flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(251,191,36,0.3)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>
          </div>
          <h1 className="font-sans font-bold text-3xl tracking-tighter uppercase">TierTrack</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Sign in to manage and visualize your cloud infrastructure securely.</p>
          
          {errorMSG && (
            <div className="w-full p-3 rounded bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-bold uppercase tracking-wider">
              {errorMSG}
            </div>
          )}

          <button 
            onClick={handleLogin}
            className="mt-4 px-6 py-3 bg-[#fbbf24] hover:bg-[#f59e0b] text-black font-bold uppercase tracking-widest text-xs rounded transition-colors w-full"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppLayout() {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-50 dark:bg-[#0c0c0e] text-zinc-900 dark:text-[#e2e2e7] font-mono transition-colors">
      <Sidebar />
      <main className="flex-1 flex flex-col h-full relative z-10 transition-colors pt-14 md:pt-0">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/flow" element={<FlowMap />} />
        </Routes>
      </main>
    </div>
  );
}

// Push Notification Permission
async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    return;
  }
  
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    subscribeToPushNotifications();
  }
}

async function subscribeToPushNotifications() {
  const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidKey) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey)
    });
    // Send subscription to server
    await fetch('/api/push-subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription)
    });
  } catch (err) {
    console.error('Push subscription failed:', err);
  }
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Service worker reg for PWA and push
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => console.error('SW registration failed:', err));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthWrapper>
        <AppLayout />
      </AuthWrapper>
    </BrowserRouter>
  </StrictMode>
);
