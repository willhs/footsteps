'use client';

import { useEffect } from 'react';

/** The app has no service worker. An old one (the retired Dots view's tile proxy, public/sw.js) may still be registered in a
 * browser that visited before: unregister it so requests go straight to the network and HTTP cache. */
export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((reg) => reg.unregister().catch(() => {})))
      .catch(() => {});
  }, []);

  return null;
}
