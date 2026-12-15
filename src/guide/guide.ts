// "Ask about this work": a page-aware guide that answers predicted questions with
// Kelli's own case-study text. No live AI and no server: typed questions are matched
// to the closest written answer, or offered an email to Kelli.
//
// Engagement can be counted for free: if a GoatCounter script is on the page, every
// open, question and unanswered question is sent to it as an event. Nothing is sent
// anywhere without it.

export interface GuideItem {
  id: string;
  /** The question as shown on its chip. */
  q: string;
  /** The answer, in Kelli's words. Plain text; blank lines start new paragraphs. */
  a: string;
  /** Extra words people might type for this question. */
  tags?: string[];
  link?: { label: string; href: string };
}

export interface GuideTopic {
  id: string;
  /** Shown in the header: "Ask about this · {title}". */
  title: string;
  /** One line of context shown above the questions, e.g. the step being shown. */
  lead?: string;
  /** Items to suggest first while this topic is current. */
  ids: string[];
}

export interface GuideConfig {
  /** Short id for counting, e.g. "schema-editor". */
  page: string;
  /** Project name, used in the email subject. */
  title: string;
  items: GuideItem[];
  topics?: GuideTopic[];
  topic?: string;
  email?: string;
  /** Use existing buttons as triggers instead of the floating one. */
  trigger?: HTMLElement | HTMLElement[] | null;
  /** Floating button label. */
  label?: string;
  /** Where the panel docks on wide screens. */
  dock?: "right" | "left";
}

export interface Guide {
  open(topic?: string): void;
  close(): void;
  setTopic(id: string): void;
  destroy(): void;
  readonly isOpen: boolean;
}

declare global {
  interface Window {
    goatcounter?: { count?: (o: { path: string; title?: string; event?: boolean }) => void };
  }
}

/* -------------------------------------------------------------- matching */
const STOP = new Set(
  "a an the and or but of to in on for with at by from is are was were be been it its this that these those what which who whom whose why how when where do does did can could would should will i you she her he his they them their me my we our us about tell more explain please there here as so if than then into over any some just".split(
    " ",
  ),
);
const SYN: Record<string, string> = {
  issue: "problem", challenge: "problem", pain: "problem", painpoint: "problem", struggle: "problem",
  user: "persona", users: "persona", audience: "persona", customer: "persona", customers: "persona", people: "persona",
  impact: "result", outcome: "result", outcomes: "result", metric: "result", metrics: "result", success: "result", measure: "result",
  job: "role", position: "role", responsible: "role", responsibility: "role", contribution: "role", lead: "role",
  colleague: "team", collaborate: "team", collaborated: "team", partner: "team", partners: "team", worked: "team",
  study: "research", test: "research", tests: "research", prototype: "research", evidence: "research", interview: "research", interviews: "research", testing: "research", tested: "research", usability: "research",
  phone: "mobile", iphone: "mobile", android: "mobile", desktop: "mobile",
  ai: "ml", model: "ml", machine: "ml", learning: "ml", automation: "ml",
  business: "opportunity", value: "opportunity", matter: "opportunity", important: "opportunity", goal: "opportunity",
  regret: "change", differently: "change", improve: "change", next: "change", learn: "change", learned: "change", lesson: "change", lessons: "change", hindsight: "change",
  a11y: "accessible", accessibility: "accessible", screenreader: "accessible", keyboard: "accessible",
};
function stem(w: string) {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}
function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => SYN[w] ?? stem(w));
}
interface Indexed { item: GuideItem; head: Set<string>; body: Set<string> }
function index(items: GuideItem[]): Indexed[] {
  return items.map((item) => ({
    item,
    head: new Set([...tokens(item.q), ...(item.tags ?? []).flatMap(tokens)]),
    body: new Set(tokens(item.a)),
  }));
}
/** Best written answer for a typed question, or null when nothing fits well. */
export function match(items: GuideItem[], text: string): GuideItem | null {
  const qt = [...new Set(tokens(text))];
  if (!qt.length) return null;
  let best: { item: GuideItem; score: number; head: number } | null = null;
  for (const ix of index(items)) {
    let score = 0;
    let head = 0;
    for (const t of qt) {
      if (ix.head.has(t)) { score += 3; head++; }
      else if (ix.body.has(t)) score += 1;
    }
    const norm = score / qt.length;
    if (!best || norm > best.score) best = { item: ix.item, score: norm, head };
  }
  if (!best) return null;
  // A question-level hit, or a short query whose every word appears in one answer.
  if (best.head > 0 && best.score >= 1) return best.item;
  if (best.head === 0 && qt.length <= 2 && best.score >= 1) return best.item;
  return null;
}

/* ------------------------------------------------------------------- UI */
const ICON =
  '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z"/><path d="M8.2 8a1.8 1.8 0 1 1 2.6 1.6c-.5.3-.8.6-.8 1.2"/><path d="M10 12.6v.01"/></svg>';
const CLOSE =
  '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const SEND =
  '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg>';

let uid = 0;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const paras = (s: string) => s.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join("");

export function createGuide(cfg: GuideConfig): Guide {
  const id = `kng-${++uid}`;
  const byId = new Map(cfg.items.map((i) => [i.id, i]));
  const topics = new Map((cfg.topics ?? []).map((t) => [t.id, t]));
  let topic = cfg.topic ?? "";
  let isOpen = false;
  let showAll = false;
  const asked = new Set<string>();
  const phone = matchMedia("(max-width: 699px)");

  const count = (what: string, detail = "") => {
    const path = `guide/${cfg.page}/${what}${detail ? `/${detail}` : ""}`;
    window.dispatchEvent(new CustomEvent("kn-guide", { detail: { page: cfg.page, what, detail } }));
    try { window.goatcounter?.count?.({ path, title: cfg.title, event: true }); } catch { /* counting is optional */ }
  };

  /* triggers */
  let triggers: HTMLElement[] = cfg.trigger ? ([] as HTMLElement[]).concat(cfg.trigger) : [];
  if (!triggers.length) {
    const fab = document.createElement("button");
    fab.className = "kng-fab";
    fab.innerHTML = `${ICON}<span>${esc(cfg.label ?? "Ask about this")}</span>`;
    document.body.append(fab);
    triggers = [fab];
  }
  let opener: HTMLElement = triggers[0];
  for (const t of triggers) {
    t.setAttribute("aria-expanded", "false");
    t.setAttribute("aria-controls", id);
    t.addEventListener("click", () => {
      opener = t;
      if (isOpen) close();
      else open();
    });
  }
  const setTriggers = (on: boolean) =>
    triggers.forEach((t) => {
      t.setAttribute("aria-expanded", String(on));
      t.classList.toggle("on", on);
    });

  /* panel */
  const scrim = document.createElement("div");
  scrim.className = "kng-scrim";
  scrim.hidden = true;
  scrim.addEventListener("click", () => close());

  const panel = document.createElement("section");
  panel.id = id;
  panel.className = `kng-panel${cfg.dock === "left" ? " left" : ""}`;
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", `${id}-h`);
  panel.innerHTML = `
    <header class="kng-head">
      <div>
        <p class="kng-eyebrow">Ask about this</p>
        <h2 class="kng-title" id="${id}-h" tabindex="-1"></h2>
      </div>
      <button class="kng-x" type="button" aria-label="Close">${CLOSE}</button>
    </header>
    <div class="kng-body">
      <p class="kng-lead"></p>
      <div class="kng-log" aria-live="polite"></div>
      <div class="kng-suggest">
        <p class="kng-label">Suggested questions</p>
        <div class="kng-chips"></div>
        <button class="kng-more" type="button"></button>
      </div>
    </div>
    <form class="kng-form">
      <label class="kng-sr" for="${id}-in">Ask your own question</label>
      <input id="${id}-in" class="kng-in" type="text" autocomplete="off" maxlength="200" placeholder="Ask your own question" />
      <button class="kng-send" type="submit" aria-label="Ask">${SEND}</button>
    </form>
    <p class="kng-note">Answers come from Kelli's own case-study notes, not a live AI.</p>`;
  document.body.append(scrim, panel);

  const $ = <T extends HTMLElement>(s: string) => panel.querySelector<T>(s)!;
  const title = $("h2");
  const lead = $(".kng-lead");
  const log = $(".kng-log");
  const chips = $(".kng-chips");
  const more = $<HTMLButtonElement>(".kng-more");
  const input = $<HTMLInputElement>(".kng-in");

  $(".kng-x").addEventListener("click", () => close());
  more.addEventListener("click", () => {
    showAll = !showAll;
    renderChips();
  });
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    const hit = match(cfg.items, text);
    if (hit) {
      count("typed", hit.id);
      answer(hit, text);
    } else {
      count("unanswered", encodeURIComponent(text.toLowerCase().slice(0, 80)));
      fallback(text);
    }
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab" && phone.matches) {
      // Keep focus inside the sheet while it covers the page.
      const f = [...panel.querySelectorAll<HTMLElement>("button, input, a[href]")].filter((el) => el.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  function suggestions(): GuideItem[] {
    const t = topics.get(topic);
    const first = (t?.ids ?? []).map((i) => byId.get(i)).filter(Boolean) as GuideItem[];
    const rest = cfg.items.filter((i) => !first.includes(i));
    return [...first, ...rest].filter((i) => !asked.has(i.id));
  }

  function renderHead() {
    const t = topics.get(topic);
    title.textContent = t?.title ?? cfg.title;
    lead.textContent = t?.lead ?? "";
    lead.hidden = !t?.lead;
  }

  function renderChips() {
    const list = suggestions();
    const shown = showAll ? list : list.slice(0, 4);
    chips.innerHTML = "";
    for (const item of shown) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "kng-chip";
      b.textContent = item.q;
      b.addEventListener("click", () => {
        count("asked", item.id);
        answer(item);
      });
      chips.append(b);
    }
    $(".kng-suggest").hidden = list.length === 0;
    more.hidden = list.length <= 4;
    more.textContent = showAll ? "Fewer questions" : `More questions (${list.length - 4})`;
  }

  function addTurn(q: string, html: string) {
    const turn = document.createElement("div");
    turn.className = "kng-turn";
    turn.innerHTML = `<p class="kng-q">${esc(q)}</p><div class="kng-a">${html}</div>`;
    log.append(turn);
    showAll = false;
    renderChips();
    requestAnimationFrame(() => turn.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }

  function answer(item: GuideItem, typed?: string) {
    asked.add(item.id);
    const link = item.link ? `<p><a class="kng-link" href="${esc(item.link.href)}">${esc(item.link.label)}</a></p>` : "";
    const head = typed ? `<p class="kng-closest">Closest answer: ${esc(item.q)}</p>` : "";
    addTurn(typed ?? item.q, head + paras(item.a) + link);
  }

  function fallback(text: string) {
    const mail = cfg.email
      ? `<p><a class="kng-link" href="mailto:${cfg.email}?subject=${encodeURIComponent(`Question about ${cfg.title}`)}&body=${encodeURIComponent(text)}">Email Kelli</a></p>`
      : "";
    addTurn(text, `<p>That one isn't written up here yet. Kelli's happy to talk it through.</p>${mail}`);
  }

  function open(t?: string) {
    if (t) setTopic(t);
    if (isOpen) return;
    isOpen = true;
    renderHead();
    renderChips();
    panel.hidden = false;
    scrim.hidden = !phone.matches;
    document.documentElement.classList.toggle("kng-lock", phone.matches);
    setTriggers(true);
    title.focus();
    count("open", topic);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    panel.hidden = true;
    scrim.hidden = true;
    document.documentElement.classList.remove("kng-lock");
    setTriggers(false);
    if (opener.offsetParent) opener.focus();
  }

  function setTopic(next: string) {
    if (next === topic) return;
    topic = next;
    if (isOpen) {
      renderHead();
      renderChips();
    }
  }

  return {
    open,
    close,
    setTopic,
    destroy() {
      close();
      panel.remove();
      scrim.remove();
      if (!cfg.trigger) triggers.forEach((t) => t.remove());
    },
    get isOpen() {
      return isOpen;
    },
  };
}
