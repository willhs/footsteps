import { useEffect, type RefObject } from 'react';

/** Publishes an element's height as a CSS variable on the page, for the layout that must stay clear of it. */
export default function usePublishHeight(ref: RefObject<HTMLElement | null>, variable: `--${string}`) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty(variable, `${Math.ceil(el.getBoundingClientRect().height)}px`));
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty(variable);
    };
  }, [ref, variable]);
}
