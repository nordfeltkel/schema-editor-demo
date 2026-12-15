// Filming entry: step the clock from Playwright (window.__setT) and capture frames.
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-400-italic.css";
import "@fontsource/source-sans-3/latin-600.css";
import "@fontsource/source-sans-3/latin-700.css";
import "../src/styles.css";
import "./film.css";
import { DURATION, SceneView } from "./Scene";

declare global {
  interface Window {
    __setT: (t: number) => void;
    __ready: boolean;
    __duration: number;
  }
}

function Film() {
  const [t, setT] = useState(0);
  return (
    <SceneView
      t={t}
      onReady={() => {
        window.__setT = (v: number) => flushSync(() => setT(v));
        window.__duration = DURATION;
        window.__ready = true;
      }}
    />
  );
}

createRoot(document.getElementById("root")!).render(<Film />);
