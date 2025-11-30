import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { getVapidPublicKey, registerPushSubscription } from '@/lib/api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationSetup() {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }

    // Check if already subscribed
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.pushManager.getSubscription().then((sub) => {
          setSubscribed(!!sub);
        });
      });
    }
  }, []);

  const requestPermission = async () => {
    setLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result === 'granted') {
        await subscribeToNotifications();
      }
    } catch (err) {
      console.error('Failed to request notification permission:', err);
    } finally {
      setLoading(false);
    }
  };

  const subscribeToNotifications = async () => {
    try {
      // Register service worker
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      // Get VAPID public key from server
      const vapidPublicKey = await getVapidPublicKey();
      if (!vapidPublicKey) {
        console.error('No VAPID public key available');
        return;
      }

      // Subscribe to push
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      // Send subscription to server
      await registerPushSubscription(subscription);
      setSubscribed(true);
    } catch (err) {
      console.error('Failed to subscribe to notifications:', err);
    }
  };

  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return null;
  }

  if (permission === 'granted' && subscribed) {
    return null;
  }

  if (permission === 'denied') {
    return (
      <div className="bg-muted px-4 py-2 text-sm text-center text-muted-foreground">
        Notifications are blocked. Enable them in browser settings to receive alerts.
      </div>
    );
  }

  return (
    <div className="bg-muted px-4 py-2 flex items-center justify-between">
      <span className="text-sm text-muted-foreground">
        Enable notifications to know when the agent is done
      </span>
      <Button size="sm" variant="secondary" onClick={requestPermission} disabled={loading}>
        {loading ? 'Enabling...' : 'Enable'}
      </Button>
    </div>
  );
}
