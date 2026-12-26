import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

export type Tab = 'today' | 'contacts' | 'settings';
export const MODES = ['view', 'edit', 'add', 'quicklog', 'prep'] as const;
export type Mode = (typeof MODES)[number];
/** `picked`: the contact was chosen inside quick log, so one step back is the choosing screen. */
export interface Nav { tab: Tab; openId: string | null; mode: Mode; picked?: boolean }
interface Entry { crmNav: Nav; depth: number; scroll?: number }

export const HOME: Nav = { tab: 'today', openId: null, mode: 'view' };

const entry = (): Entry | null => (history.state?.crmNav ? (history.state as Entry) : null);
const replace = (e: Entry) => history.replaceState(e, '');

/**
 * Keeps every screen as a step in the browser history, so the phone's back button moves inside the app.
 * Today is the bottom step, a tab sits one step above it, and cards and forms sit above the tab.
 */
export function useNav(restored: () => Nav) {
  const [nav, setNav] = useState<Nav>(() => entry()?.crmNav ?? restored());
  const scroll = useRef<number | null>(null);
  // While the browser is moving back, taps are ignored so one tap never counts twice.
  const travelling = useRef<{ target: Nav | null; timer: number } | null>(null);

  const show = useCallback((next: Nav, scrollTo: number) => { scroll.current = scrollTo; setNav(next); }, []);

  const arrive = useCallback(() => {
    const t = travelling.current;
    if (t) clearTimeout(t.timer);
    travelling.current = null;
    const e = entry();
    const next = t?.target ?? e?.crmNav ?? HOME;
    if (t?.target || !e) replace({ crmNav: next, depth: e?.depth ?? 0 });
    show(next, t?.target ? 0 : e?.scroll ?? 0);
  }, [show]);

  useEffect(() => {
    history.scrollRestoration = 'manual';
    if (!entry()) replace({ crmNav: nav, depth: 0 });
    window.addEventListener('popstate', arrive);
    return () => { window.removeEventListener('popstate', arrive); clearTimeout(travelling.current?.timer); };
  }, []);

  useLayoutEffect(() => {
    if (scroll.current === null) return;
    window.scrollTo(0, scroll.current);
    scroll.current = null;
  }, [nav]);

  const travel = useCallback((steps: number, target: Nav | null) => {
    // If the browser does not move, `arrive` still runs, so the app never gets stuck.
    travelling.current = { target, timer: window.setTimeout(arrive, 600) };
    history.go(-steps);
  }, [arrive]);

  /** Shows a screen at a given step, dropping the steps above it. By default, one step deeper. */
  const go = useCallback((target: Nav, at?: number) => {
    if (travelling.current) return;
    const cur = entry() ?? { crmNav: HOME, depth: 0 };
    const to = at ?? cur.depth + 1;
    if (to < cur.depth) return travel(cur.depth - to, target);
    if (to === cur.depth) replace({ crmNav: target, depth: to });
    else {
      replace({ ...cur, scroll: window.scrollY });
      history.pushState({ crmNav: target, depth: cur.depth + 1 } satisfies Entry, '');
    }
    show(target, 0);
  }, [show, travel]);

  const back = useCallback(() => {
    if (travelling.current) return;
    const cur = entry();
    if (cur && cur.depth > 0) return travel(1, null);
    // Nothing below, for example right after renewing the Google connection: go up one screen.
    const n = cur?.crmNav ?? HOME;
    go(n.mode === 'view' ? { ...n, openId: null } : { tab: n.tab, openId: n.openId, mode: 'view' }, 0);
  }, [go, travel]);

  const selectTab = useCallback((tab: Tab) => {
    const cur = entry() ?? { crmNav: HOME, depth: 0 };
    const noBase = cur.depth === 0 && cur.crmNav.tab !== 'today';
    go({ tab, openId: null, mode: 'view' }, tab === 'today' || noBase ? 0 : 1);
  }, [go]);

  /** Replaces the current screen, or the one `steps` below it. */
  const finish = useCallback((target: Nav, steps = 0) => go(target, Math.max(0, (entry()?.depth ?? 0) - steps)), [go]);

  return { nav, go, back, finish, selectTab };
}
