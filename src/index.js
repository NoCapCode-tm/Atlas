import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import "./styles/index.css";
import App from "./App";
import reportWebVitals from "./reportWebVitals";

const container = document.getElementById("root");

const hasPreRenderedHtml =
  Boolean(container) &&
  Array.from(container.childNodes).some((node) => node.nodeType === 1);

if (container && hasPreRenderedHtml && typeof window !== "undefined") {
  const preRenderedVp = container
    .querySelector("[data-atlas-vp]")
    ?.getAttribute("data-atlas-vp");
  if (preRenderedVp) {
    window.__ATLAS_HYDRATE_VP__ = preRenderedVp;
  }
}

const rootTree = (
  <React.StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </React.StrictMode>
);

// Hydrate only when pre-rendered DOM elements exist (e.g. react-snap / SSR);
// empty CSR mounts use createRoot to avoid React 19 hydration mismatches.
if (container) {
  if (hasPreRenderedHtml) {
    hydrateRoot(container, rootTree);
  } else {
    createRoot(container).render(rootTree);
  }
}

reportWebVitals();
