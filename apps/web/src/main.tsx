import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-tamil";
import "@fontsource-variable/anek-bangla";
import "@fontsource-variable/anek-gujarati";
import "@fontsource-variable/anek-gurmukhi";
import "@fontsource-variable/anek-kannada";
import "@fontsource-variable/anek-malayalam";
import "@fontsource-variable/anek-odia";
import "@fontsource-variable/anek-telugu";
import "@fontsource/tiro-devanagari-hindi";
import "@fontsource/tiro-devanagari-marathi";
import "@fontsource/tiro-bangla";
import "@fontsource/tiro-gurmukhi";
import "@fontsource/tiro-kannada";
import "@fontsource/tiro-tamil";
import "@fontsource/tiro-telugu";
import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { queryClient } from "./api.ts";
import { Shell } from "./components/Shell.tsx";
import { buttonClass, ErrorBoundary, PageTitle } from "./components/ui.tsx";
import "./index.css";
import { Call } from "./pages/Call.tsx";
import { CallPage } from "./pages/CallPage.tsx";
import { Doctor } from "./pages/Doctor.tsx";
import { Medicines } from "./pages/Medicines.tsx";
import { Memories } from "./pages/Memories.tsx";
import { ParentPhone } from "./pages/ParentPhone.tsx";
import { Settings } from "./pages/Settings.tsx";
import { Today } from "./pages/Today.tsx";
import { Tour } from "./pages/Tour.tsx";
import { Try } from "./pages/Try.tsx";

// Recharts is large, so it loads only when Trends is opened.
const loadTrends = () => import("./pages/Trends.tsx");
const Trends = lazy(() => loadTrends().then((m) => ({ default: m.Trends })));

const NotFound = () => <><PageTitle title="This page doesn't exist" /><Link to="/" className={buttonClass()}>Go to Today</Link></>;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            {/* What the parent holds, and the side-by-side tour. Neither has the dashboard around it. */}
            <Route path="p/:parentId" element={<ParentPhone />} />
            <Route path="tour" element={<Tour />} />
            <Route path="try" element={<Try />} />
            <Route element={<Shell />}>
              <Route index element={<Today />} />
              <Route path="call" element={<Call />} />
              <Route path="calls/:callId" element={<CallPage />} />
              <Route path="medicines" element={<Medicines />} />
              <Route path="memories" element={<Memories />} />
              <Route path="trends" element={<Suspense fallback={<p role="status" className="py-16 text-soft">Loading</p>}><Trends /></Suspense>} />
              <Route path="doctor" element={<Doctor />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

// Fetched shortly after first paint, so Trends opens without a pause.
setTimeout(() => void loadTrends().catch(() => {}), 2000);
