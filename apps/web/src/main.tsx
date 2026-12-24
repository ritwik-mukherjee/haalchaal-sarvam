import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-tamil";
import "@fontsource/tiro-devanagari-hindi";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { queryClient } from "./api.ts";
import { Shell } from "./components/Shell.tsx";
import { buttonClass, PageTitle } from "./components/ui.tsx";
import "./index.css";
import { Call } from "./pages/Call.tsx";
import { Settings } from "./pages/Settings.tsx";
import { Today } from "./pages/Today.tsx";

const NotFound = () => <><PageTitle title="This page doesn't exist" /><Link to="/" className={buttonClass()}>Go to Today</Link></>;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Today />} />
            <Route path="call" element={<Call />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
