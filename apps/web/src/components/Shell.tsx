import type { AlertEvent, Parent } from "@haalchaal/server/types";
import { BookHeart, ChartLine, House, type LucideIcon, Pill, Phone, Settings } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { refreshAll, useDashboard, useParents, useStatus } from "../api.ts";
import { chime } from "../lib/audio.ts";
import { cx } from "../lib/format.ts";
import { Kolam } from "./Kolam.tsx";
import { ErrorBoundary, Loaded } from "./ui.tsx";

const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Today", icon: House },
  { to: "/call", label: "Call", icon: Phone },
  { to: "/medicines", label: "Medicines", icon: Pill },
  { to: "/memories", label: "Memories", icon: BookHeart },
  { to: "/trends", label: "Trends", icon: ChartLine },
  { to: "/settings", label: "Settings", icon: Settings },
];

const TITLES: Record<string, string> = { ...Object.fromEntries(NAV.map((n) => [n.to, n.label])), "/doctor": "For the doctor" };

const ParentContext = createContext<{ parent: Parent; choose: (id: string) => void; /** The menu is locked while a call is running. */ setInCall: (on: boolean) => void } | null>(null);
export function useParent() {
  const value = useContext(ParentContext);
  if (!value) throw new Error("useParent must be used inside Shell");
  return value;
}

/** The browser can refuse storage. The choice then lasts until the page is reloaded. */
const saved = {
  read: () => { try { return localStorage.getItem("parent"); } catch { return null; } },
  write: (id: string) => { try { localStorage.setItem("parent", id); } catch { /* nothing to do */ } },
};

/**
 * What the address asks for. `?embed=1` shows a page with nothing around it, inside the tour. `?parent=<id>` picks the
 * parent for this frame only and is never saved. Both outlive the address, so they hold while the frame moves between pages.
 */
function useFrame() {
  const { search } = useLocation();
  const frame = useRef({ embed: false, parent: null as string | null });
  const asked = new URLSearchParams(search);
  if (asked.has("embed")) frame.current.embed = asked.get("embed") === "1";
  if (asked.has("parent")) frame.current.parent = asked.get("parent");
  return frame.current;
}

/** Alerts reach every open tab as they are raised. One notification is shown per alert, however many tabs are open. */
function useAlertEvents(quiet: boolean) {
  useEffect(() => {
    const events = new EventSource("/api/events");
    events.addEventListener("alert", (event: MessageEvent<string>) => {
      const alert = JSON.parse(event.data) as AlertEvent;
      void refreshAll();
      if (quiet) return; // the page around this frame speaks for it
      chime();
      if ("Notification" in window && Notification.permission === "granted") {
        // Android Chrome allows notifications only from a service worker.
        try { new Notification(alert.title, { tag: alert.id, body: "Open HaalChaal to read what was said." }); } catch { /* the page still shows it */ }
      }
    });
    return () => events.close();
  }, [quiet]);
}

function ModeBanner() {
  const { data } = useStatus();
  if (!data) return null;
  const live = data.mode === "live";
  return (
    <p className={cx("px-4 py-1.5 text-center text-sm print:hidden", live ? "bg-forest text-white" : "bg-saffron-wash text-ink")}>
      {live
        ? <><strong>Live.</strong> Calls and scans use Sarvam's models.</>
        : <><strong>Demo Mode.</strong> <span className="sm:hidden">Scripted calls, simulated numbers.</span><span className="max-sm:hidden">Conversations are scripted and Prism's numbers are simulated. Add a SARVAM_API_KEY to go live.</span></>}
    </p>
  );
}

/** How many alerts are waiting, on the way to the page that shows them. */
function OpenCount({ parentId }: { parentId: string }) {
  const count = useDashboard(parentId).data?.openAlerts.filter((a) => a.severity !== "info").length ?? 0;
  if (!count) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-critical px-1.5 text-xs font-semibold text-white max-lg:absolute max-lg:top-1 max-lg:left-1/2 max-lg:ml-1.5 lg:ml-auto">
      {count}<span className="sr-only"> {count === 1 ? "alert" : "alerts"} open</span>
    </span>
  );
}

const GEAR = "grid size-11 place-items-center rounded-full border";

export function Shell() {
  const parents = useParents();
  const frame = useFrame();
  const { embed } = frame;
  const [chosen, setChosen] = useState(saved.read);
  const [inCall, setInCall] = useState(false);
  useAlertEvents(embed);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const shown = useRef(pathname);
  useEffect(() => {
    document.title = `${TITLES[pathname.replace(/(.)\/$/, "$1")] ?? (pathname.startsWith("/calls/") ? "A call" : "Page not found")} · HaalChaal`;
    if (shown.current === pathname) return;
    shown.current = pathname;
    window.scrollTo(0, 0);
    // Otherwise the keyboard is left on a link of the page before, and nothing says that the page has changed.
    main.current?.focus({ preventScroll: true });
  }, [pathname]);
  const choose = useCallback((id: string) => {
    if (!embed) saved.write(id);
    frame.parent = null;
    setChosen(id);
  }, [embed, frame]);

  return (
    <div className="flex min-h-dvh flex-col pt-[env(safe-area-inset-top)]">
      {!embed && <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3">Skip to content</a>}
      {!embed && <ModeBanner />}
      <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col lg:flex-row print:block print:max-w-none">
        <Loaded query={parents} fallback={(state) => (
          <div className="m-auto w-full max-w-md p-8 text-center">
            {!embed && <><Kolam columns={2} rows={3} className="mx-auto h-16 w-auto text-terracotta" weight={0.32} /><p className="mt-3 mb-6 font-display text-3xl text-forest">HaalChaal</p></>}
            {state}
          </div>
        )}>
          {(list) => {
            const parent = list.find((p) => p.id === frame.parent) ?? list.find((p) => p.id === chosen) ?? list[0]!;
            return (
              <ParentContext value={{ parent, choose, setInCall }}>
                {!embed && (
                  <header className="flex shrink-0 items-center gap-3 px-5 pt-4 max-sm:gap-2 lg:sticky lg:top-0 lg:max-h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:gap-8 lg:self-start lg:pt-10 print:hidden">
                    <NavLink to="/" className="flex min-h-11 items-center gap-2.5 text-forest">
                      <Kolam columns={2} rows={3} className="h-9 w-auto text-terracotta" weight={0.32} />
                      <span className="font-display text-xl sm:text-2xl">HaalChaal</span>
                    </NavLink>
                    <label className="ml-auto min-w-0 lg:ml-0">
                      <span className="sr-only lg:not-sr-only lg:mb-1 lg:block lg:text-sm lg:text-soft">Checking in on</span>
                      <select className="field font-semibold" value={parent.id} onChange={(e) => choose(e.target.value)} disabled={inCall} title={inCall ? "End the call to switch" : undefined}>
                        {list.map((p) => <option key={p.id} value={p.id}>{p.calledAs}, {p.city}</option>)}
                      </select>
                    </label>
                    {/* Five tabs fit a thumb. The sixth page sits up here on a phone. */}
                    <NavLink to="/settings" aria-label="Settings" className={({ isActive }) => cx(GEAR, "shrink-0 lg:hidden", isActive ? "border-terracotta text-terracotta" : "border-edge bg-white text-soft")}><Settings className="size-5" aria-hidden /></NavLink>
                    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0">
                      <ul className="flex lg:flex-col lg:gap-1">
                        {NAV.map(({ to, label, icon: Icon }) => (
                          <li key={to} className={cx("min-w-0 flex-1", to === "/settings" && "max-lg:hidden")}>
                            <NavLink to={to} end className={({ isActive }) => cx(
                              "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-base",
                              "transition-colors", isActive ? "font-semibold text-terracotta lg:bg-forest lg:text-white" : "text-soft hover:text-ink lg:hover:bg-shell/60")}>
                              <Icon className="size-5" aria-hidden />{label}{to === "/" && <OpenCount parentId={parent.id} />}
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  </header>
                )}
                <main id="main" ref={main} tabIndex={-1} key={parent.id} className={cx("min-w-0 flex-1 outline-none print:p-0", embed ? "p-4 sm:p-6" : "px-5 pt-6 pb-28 lg:px-10 lg:pt-10 lg:pb-16")}>
                  <ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary>
                </main>
              </ParentContext>
            );
          }}
        </Loaded>
      </div>
    </div>
  );
}
