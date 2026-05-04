// src/hooks/usePushNotifications.js
// Browser Web Notifications API wrapper.

import { useState } from 'react';

export function usePushNotifications() {
  const [permission, setPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );

  async function requestPermission() {
    if (typeof Notification === 'undefined') return 'denied';
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }

  function sendNotification(title, body, options = {}) {
    if (permission !== 'granted') return;
    if (typeof Notification === 'undefined') return;

    const n = new Notification(title, {
      body,
      icon:  '/favicon.svg',
      badge: '/logo-96.png',
      tag:   options.tag || 'tradenova',
      ...options,
    });

    n.onclick = () => {
      window.focus();
      n.close();
      if (options.url) window.location.href = options.url;
    };

    return n;
  }

  return { permission, requestPermission, sendNotification };
}
