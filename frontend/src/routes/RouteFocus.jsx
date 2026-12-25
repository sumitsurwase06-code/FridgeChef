import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Render inside Suspense so the destination exists before moving focus.
export function RouteFocus() {
  const { pathname, hash, state } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    const heading = document.querySelector('h1');
    const title = heading?.textContent.trim().replace(/\s+/g, ' ');
    document.title = title ? title + ' | FridgeChef AI' : 'FridgeChef AI';
    if (previous.current !== pathname && !hash && !state?.scrollTo && !document.querySelector('dialog[open]')) {
      const target = heading || document.getElementById('main-content');
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    }
    previous.current = pathname;
  }, [pathname, hash, state]);
  return null;
}
