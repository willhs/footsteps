import { useEffect, useState } from 'react';

/** A phone's screen: narrow upright, or short on its side. The same words as the `phone` variant in app/globals.css (lib/guards/styles.test.ts). */
export const PHONE_SCREEN = '(orientation: portrait) and (max-width: 639px), (orientation: landscape) and (max-height: 500px)';

/** Whether the screen is a phone's now. False until asked, after mount: the static HTML must not guess. */
export default function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.(PHONE_SCREEN);
    if (!query) return;
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}
