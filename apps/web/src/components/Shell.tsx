import type { AlertEvent, Parent } from "@haalchaal/server/types";
import { BookHeart, ChartLine, House, type LucideIcon, Pill, Phone, Settings } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { refreshAll, useParents, useStatus } from "../api.ts";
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

/** Alerts reach every open tab as they are raised. One notification is shown per alert, however many tabs are open. */
function useAlertEvents() {
  useEffect(() => {
    const events = new EventSource("/api/events");
    events.addEventListener("alert", (event: MessageEvent<string>) => {
      const alert = JSON.parse(event.data) as AlertEvent;
      void refreshAll();
      chime();
      if ("Notification" in window && Notification.permission === "granted") {
        // Android Chrome allows notifications only from a service worker.
        try { new Notification(alert.title, { tag: alert.id, body: "Open HaalChaal to read what was said." }); } catch { /* the page still shows it */ }
      }
    });
    return () => events.close();
  }, []);
}

function ModeBanner() {
  const { data } = useStatus();
  if (!data) return null;
  const live = data.mode === "live";
  return (
    <p className={cx("px-4 py-2 text-center text-sm", live ? "bg-forest text-white" : "bg-saffron-wash text-ink")}>
      {live
        ? <><strong>Live.</strong> Calls and scans use Sarvam's models.</>
        : <><strong>Demo Mode.</strong> Conversations are scripted and Prism's numbers are simulated. Add a SARVAM_API_KEY to go live.</>}
    </p>
  );
}

export function Shell() {
  const parents = useParents();
  const [chosen, setChosen] = useState(saved.read);
  const [inCall, setInCall] = useState(false);
  useAlertEvents();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const choose = useCallback((id: string) => { saved.write(id); setChosen(id); }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3">Skip to content</a>
      <ModeBanner />
      <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col lg:flex-row">
        <Loaded query={parents}>
          {(list) => {
            const parent = list.find((p) => p.id === chosen) ?? list[0]!;
            return (
              <ParentContext value={{ parent, choose, setInCall }}>
                <header className="flex shrink-0 items-center gap-4 px-5 pt-5 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:gap-8 lg:pt-10">
                  <NavLink to="/" className="flex items-center gap-2.5 text-forest">
                    <Kolam columns={2} rows={3} className="h-9 w-auto text-terracotta" weight={0.32} />
                    <span className="font-display text-2xl">HaalChaal</span>
                  </NavLink>
                  <label className="ml-auto lg:ml-0">
                    <span className="sr-only lg:not-sr-only lg:mb-1 lg:block lg:text-sm lg:text-soft">Checking in on</span>
                    <select className="field font-semibold" value={parent.id} onChange={(e) => choose(e.target.value)} disabled={inCall} title={inCall ? "End the call to switch" : undefined}>
                      {list.map((p) => <option key={p.id} value={p.id}>{p.calledAs}, {p.city}</option>)}
                    </select>
                  </label>
                  <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0">
                    <ul className="flex lg:flex-col lg:gap-1">
                      {NAV.map(({ to, label, icon: Icon }) => (
                        <li key={to} className="flex-1">
                          <NavLink to={to} end className={({ isActive }) => cx(
                            "flex flex-col items-center gap-0.5 py-2 text-xs lg:flex-row lg:gap-3 lg:rounded-xl lg:px-3 lg:py-2.5 lg:text-base",
                            isActive ? "font-semibold text-terracotta lg:bg-shell lg:text-ink" : "text-soft hover:text-ink")}>
                            <Icon className="size-5" aria-hidden />{label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </header>
                <main id="main" key={parent.id} className="min-w-0 flex-1 px-5 pt-8 pb-28 lg:px-10 lg:pt-10 lg:pb-16"><ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary></main>
              </ParentContext>
            );
          }}
        </Loaded>
      </div>
    </div>
  );
}
