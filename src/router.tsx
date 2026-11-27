import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

/** Vite serves the production build from /KBR-Holidays/ on GitHub Pages. */
const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

export interface ScreenEntry {
  /** Unique id for this visit; the same page visited twice gets two entries. */
  id: string;
  /** App-relative path, e.g. /travels/bus-123 */
  path: string;
  /** Position in the in-app back stack. */
  index: number;
  /** Extra root entry that keeps Back inside the app on the first page. */
  guard?: boolean;
  /** The page the app was opened on; it has no earlier page to go back to. */
  first?: boolean;
}

export type AppRoute =
  | { name: 'home' }
  | { name: 'travels' }
  | { name: 'bus'; busId: string }
  | { name: 'calendar'; busId?: string }
  | { name: 'add-buses' }
  | { name: 'booking' }
  | { name: 'login' };

interface RouterContextValue {
  screens: ScreenEntry[];
  current: ScreenEntry;
  navigate: (path: string) => void;
  back: (fallbackPath?: string) => void;
  canGoBack: boolean;
  href: (path: string) => string;
}

const RouterContext = createContext<RouterContextValue | null>(null);

const newId = () =>
  `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function normalizePath(pathname: string): string {
  let path = pathname || '/';
  if (BASE && path.startsWith(BASE)) path = path.slice(BASE.length);
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path || '/';
}

export function parseRoute(path: string): AppRoute {
  const segments = normalizePath(path).split('/').filter(Boolean);

  if (segments.length === 0) return { name: 'home' };

  switch (segments[0]) {
    case 'travels':
      return segments[1]
        ? { name: 'bus', busId: decodeURIComponent(segments[1]) }
        : { name: 'travels' };
    case 'calendar':
      return segments[1]
        ? { name: 'calendar', busId: decodeURIComponent(segments[1]) }
        : { name: 'calendar' };
    case 'add-buses':
      return { name: 'add-buses' };
    case 'booking':
      return { name: 'booking' };
    case 'login':
      return { name: 'login' };
    default:
      return { name: 'home' };
  }
}

export function AppRouterProvider({ children }: { children: React.ReactNode }) {
  const [screens, setScreens] = useState<ScreenEntry[]>(() => {
    const path = normalizePath(window.location.pathname);
    // A guard entry sits behind the first real page so a Back press on the
    // home screen stays in the app (important inside a mobile WebView).
    const guard: ScreenEntry = { id: newId(), path, index: 0, guard: true };
    const entry: ScreenEntry = { id: newId(), path, index: 1, first: true };
    window.history.replaceState(
      { kbr: { id: guard.id, index: guard.index } },
      '',
      window.location.href
    );
    window.history.pushState(
      { kbr: { id: entry.id, index: entry.index } },
      '',
      window.location.href
    );
    return [guard, entry];
  });

  const [currentId, setCurrentId] = useState(() => screens[screens.length - 1].id);
  const stateRef = useRef({ screens, currentId });
  const scrollPositions = useRef<Record<string, number>>({});

  // Always point at the latest render's state for listeners and callbacks.
  stateRef.current = { screens, currentId };

  const navigate = useCallback((path: string) => {
    const normalized = normalizePath(path);
    const { screens: list, currentId: activeId } = stateRef.current;
    const active = list.find((screen) => screen.id === activeId);
    if (!active) return;

    if (active.path === normalized) return;

    scrollPositions.current[activeId] = window.scrollY;

    const next: ScreenEntry = {
      id: newId(),
      path: normalized,
      index: Math.max(active.index, 0) + 1,
    };
    const activePosition = list.findIndex((screen) => screen.id === activeId);
    const nextList = [...list.slice(0, activePosition + 1), next];

    window.history.pushState(
      { kbr: { id: next.id, index: next.index } },
      '',
      `${BASE}${normalized}`
    );

    scrollPositions.current[next.id] = 0;
    stateRef.current = { screens: nextList, currentId: next.id };
    setScreens(nextList);
    setCurrentId(next.id);
  }, []);

  const back = useCallback(
    (fallbackPath = '/') => {
      const { screens: list, currentId: activeId } = stateRef.current;
      const active = list.find((screen) => screen.id === activeId);
      if (!active) return;

      if (active.index > 0 && !active.guard && !active.first) {
        window.history.back();
      } else {
        // There is no earlier in-app screen; go to the requested parent page
        // instead of leaving the site.
        navigate(fallbackPath);
      }
    },
    [navigate]
  );

  // Browser / hardware Back and Forward. Unknown or external entries are
  // replaced with the current in-app screen so Back never exits the app.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const incoming = event.state?.kbr;
      const { screens: list, currentId: activeId } = stateRef.current;
      const active = list.find((screen) => screen.id === activeId);

      if (!incoming || !list.some((screen) => screen.id === incoming.id)) {
        if (active) {
          window.history.pushState(
            { kbr: { id: active.id, index: active.index } },
            '',
            `${BASE}${active.path}`
          );
        }
        return;
      }

      stateRef.current = { ...stateRef.current, currentId: incoming.id };
      setCurrentId(incoming.id);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Track scroll continuously so Back can restore the exact position even
  // when the browser fires popstate before a navigation handler runs.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        scrollPositions.current[stateRef.current.currentId] = window.scrollY;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    // "instant" overrides the global CSS smooth-scroll behaviour so a restored
    // position is reached before the page is revealed.
    window.scrollTo({
      top: scrollPositions.current[currentId] ?? 0,
      behavior: 'instant' as ScrollBehavior,
    });
  }, [currentId]);

  const value = useMemo<RouterContextValue>(() => {
    const current = screens.find((screen) => screen.id === currentId) || screens[0];
    return {
      screens,
      current,
      navigate,
      back,
      canGoBack: current.index > 0 && !current.guard && !current.first,
      href: (path: string) => `${BASE}${normalizePath(path)}`,
    };
  }, [screens, currentId, navigate, back]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useAppRouter(): RouterContextValue {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useAppRouter must be used inside AppRouterProvider');
  }
  return context;
}
