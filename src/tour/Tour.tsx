// Phone tour: schema work is a desktop job, so phones get the key flow as a short,
// tappable animation, with a way to send the link to a computer or open the full editor.
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { SceneView, T } from "../../scene/Scene";
import { createGuide, type Guide } from "../guide/guide";
import { ITEMS, TOPICS } from "../guide-data";
import "./tour.css";

interface Step { id: string; start: number; end: number; title: string; text: string }
const STEPS: Step[] = [
  { id: "add", start: 0, end: T.reuse, title: "Add a field", text: "Press + on the schema. A preview row shows where Loyalty will land while you name it and pick its type." },
  { id: "reuse", start: T.reuse, end: T.click2, title: "Make it reusable", text: "Turn on Reusable data type. Loyalty is saved as its own type, named once." },
  { id: "nest", start: T.click2, end: T.ident, title: "Add a field inside it", text: "Press + on Loyalty to add loyaltyId, a String." },
  { id: "identity", start: T.ident, end: T.fade, title: "Make it the primary identity", text: "Check Identity and Primary identity. The tree marks the field, and its path keeps the hotel's namespace." },
];

/* Camera: a 300 x 420 window into the 720 x 540 scene that follows the action. */
const CAM_W = 300;
const CAM_H = 420;
const PANEL_X = 720 - 282;
const CAM: [number, number][] = [
  [0, 0], [1.9, 0], [2.4, PANEL_X], [6.1, PANEL_X], [6.5, 50], [7.0, 50], [7.5, PANEL_X],
  [10.9, PANEL_X], [11.4, 0], [12.4, 0], [12.9, PANEL_X], [T.end, PANEL_X],
];
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
function camX(t: number) {
  for (let i = 1; i < CAM.length; i++) {
    const [t1, x1] = CAM[i];
    if (t <= t1) {
      const [t0, x0] = CAM[i - 1];
      return x0 + (x1 - x0) * ease((t - t0) / (t1 - t0 || 1));
    }
  }
  return PANEL_X;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Tour({ onOpenApp }: { onOpenApp: () => void }) {
  const [t, setT] = useState(() => (reduced() ? STEPS[0].end - 0.05 : 0));
  const [playing, setPlaying] = useState(() => !reduced());
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const [width, setWidth] = useState(CAM_W);
  const stage = useRef<HTMLDivElement>(null);
  const guide = useRef<Guide | null>(null);
  const askRef = useRef<HTMLButtonElement>(null);

  const stepIndex = Math.max(0, STEPS.findIndex((s) => t >= s.start && t < s.end));
  const step = t >= T.fade ? STEPS[STEPS.length - 1] : STEPS[stepIndex];

  // Clock
  useEffect(() => {
    if (!playing || !ready) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setT((v) => (v + dt >= T.end ? 0 : v + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, ready]);

  // Fit the camera window to the screen width
  useEffect(() => {
    const el = stage.current!;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Guide
  useEffect(() => {
    const g = createGuide({
      page: "schema-editor-tour",
      title: "Schema Editor",
      items: ITEMS,
      topics: TOPICS,
      topic: "tour",
      email: "nordfeltkel@gmail.com",
      trigger: askRef.current,
    });
    guide.current = g;
    return () => g.destroy();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const goTo = (s: Step) => {
    if (reduced()) {
      setPlaying(false);
      setT(s.end - 0.05);
    } else {
      setT(s.start);
      setPlaying(true);
    }
  };

  const share = async () => {
    const url = location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: "Schema Editor demo by Kelli Nordfelt", text: "Try this on a computer:", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast("Link copied. Open it on a computer.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setToast(url);
    }
  };

  const k = width / CAM_W;
  const progress = Math.min(1, Math.max(0, (Math.min(t, T.fade) - step.start) / (step.end - step.start)));

  return (
    <div className="tour">
      <header className="tour-head">
        <p className="tour-eyebrow">Concept demo · Schema Editor</p>
        <h1>Build a guest profile schema</h1>
        <p className="tour-lede">
          How a data architect adds a field, saves it as a reusable type and makes it the guest's identity. The editor is made
          for desktop, so here's the 15-second version.
        </p>
      </header>

      <div className="tour-stage" ref={stage} style={{ height: CAM_H * k }}>
        <div
          className="tour-cam"
          aria-hidden="true"
          style={{ transform: `scale(${k}) translateX(${-camX(t)}px)` }}
        >
          <SceneView t={t} onReady={() => setReady(true)} />
        </div>
        <p className="tour-sr" aria-live="polite">{`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}: ${step.title}`}</p>
        <button className="tour-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause animation" : "Play animation"}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </div>

      <ol className="tour-steps">
        {STEPS.map((s, i) => {
          const on = s === step;
          return (
            <li key={s.id} className={on ? "on" : ""}>
              <button className="tour-step" onClick={() => goTo(s)} aria-current={on ? "step" : undefined}>
                <span className="tour-num">{i + 1}</span>
                <span className="tour-txt">
                  <strong>{s.title}</strong>
                  <span>{s.text}</span>
                </span>
              </button>
              {on && (
                <>
                  <span className="tour-bar" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
                  <button className="tour-why" onClick={() => guide.current?.open(s.id)}>
                    Why it works this way
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ol>

      <div className="tour-actions">
        <button className="tour-primary" onClick={share}>Send the link to my computer</button>
        <button className="tour-secondary" onClick={onOpenApp}>Try the full editor here</button>
        <button className="tour-ask" ref={askRef}>Ask about this work</button>
      </div>

      <p className="tour-foot">
        Independent portfolio project by Kelli Nordfelt, not affiliated with Adobe. Sample data.{" "}
        <a href="https://kellinordfelt.com">kellinordfelt.com</a>
      </p>
      {toast && <p className="tour-toast" role="status">{toast}</p>}
    </div>
  );
}
