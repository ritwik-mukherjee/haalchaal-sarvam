import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-tamil";
import "@fontsource/tiro-devanagari-hindi";
import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { queryClient } from "./api.ts";
import { Shell } from "./components/Shell.tsx";
import { buttonClass, PageTitle } from "./components/ui.tsx";
import "./index.css";
import { Call } from "./pages/Call.tsx";
import { Medicines } from "./pages/Medicines.tsx";
import { Memories } from "./pages/Memories.tsx";
import { Settings } from "./pages/Settings.tsx";
import { Today } from "./pages/Today.tsx";

// Recharts is large, so it loads only when Trends is opened.
const Trends = lazy(() => import("./pages/Trends.tsx").then((m) => ({ default: m.Trends })));

const NotFound = () => <><PageTitle title="This page doesn't exist" /><Link to="/" className={buttonClass()}>Go to Today</Link></>;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Today />} />
            <Route path="call" element={<Call />} />
            <Route path="medicines" element={<Medicines />} />
            <Route path="memories" element={<Memories />} />
            <Route path="trends" element={<Suspense fallback={<p role="status" className="py-16 text-soft">Loading</p>}><Trends /></Suspense>} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
