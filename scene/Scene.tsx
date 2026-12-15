// The Schema Editor animation (portfolio card, case-study hero and the phone tour): a close-up of the tree while a field is added,
// spec'd as a reusable data type, and given an identity. Every frame is a pure
// function of time, so scene/render.py can step the clock and film it.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-400-italic.css";
import "@fontsource/source-sans-3/latin-600.css";
import "@fontsource/source-sans-3/latin-700.css";
import "./scene.css";
import { INITIAL_FIELDS, type FieldNode } from "../src/data/schema";
import { GHOST_ID, ROOT_ID, flattenTree, toFieldName, type FlatRow, type Treeline } from "../src/lib/tree";
import {
  AddCircleSolidIcon,
  BreadcrumbChevron,
  CollapseIcon,
  ExpandIcon,
  FilterSolidIcon,
  LockIcon as Lock6,
  SearchIcon,
  SectionChevron,
  UnionSchemaIcon,
  AsteriskIcon,
  BracesIcon,
  ComboChevron,
  CopyIcon,
  DraftIcon,
  IdentityIcon,
  LockIcon,
  ObjectIcon,
  RemoveCircleIcon,
  RootIcon,
  ScalarIcon,
  SwitchGraphic,
  TreeChevron,
} from "../src/components/icons";

/* -------------------------------------------------------------- timeline */
export const T = {
  click1: 1.5, // + on the schema root
  type1: 2.15, // "Loyalty"
  dt1Open: 3.3,
  dt1Pick: 3.9, // Object
  reuse: 4.65, // make it a reusable data type
  add1: 5.55,
  click2: 6.65, // + on loyalty
  type2: 7.2, // "Loyalty ID"
  dt2Open: 8.5,
  dt2Pick: 9.05, // String
  ident: 9.8, // identity, primary
  add2: 10.7,
  fade: 13.6, // cross-fade back to the start
  end: 14.4,
};
export const DURATION = T.end;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const typed = (text: string, t: number, start: number, cps: number) =>
  text.slice(0, Math.max(0, Math.min(text.length, Math.floor((t - start) * cps + 1e-6))));
const within = (t: number, a: number, b: number) => t >= a && t < b;

/* ------------------------------------------------------------------ data */
type SceneNode = FieldNode & { identity?: boolean; reusable?: boolean };
const GROUP = "Loyalty Details";
const LOYALTY: SceneNode = { id: "loyalty", name: "loyalty", displayName: "Loyalty", type: "Loyalty", kind: "object", fieldGroup: GROUP, reusable: true, children: [] };
const LOYALTY_ID: SceneNode = { id: "loyalty/loyaltyId", name: "loyaltyId", displayName: "Loyalty ID", type: "String", kind: "scalar", fieldGroup: GROUP, identity: true };
const BASE = INITIAL_FIELDS as SceneNode[];

/* ---------------------------------------------------------------- cursor */
interface Action {
  k?: string;
  x?: number;
  y?: number;
  at: number;
  click?: boolean;
  /** Where in the target to land, as a fraction of its width (default: center). */
  fx?: number;
}
/** `?full` renders the whole editor (case study hero); otherwise a close-up of the tree (homepage card). */
const FULL = new URLSearchParams(location.search).has("full");
const REST = FULL ? { x: 1010, y: 780 } : { x: 612, y: 488 };
const ACTIONS: Action[] = [
  { ...REST, at: 0 },
  { k: "root-add", at: T.click1, click: true },
  { k: "dtype", at: T.dt1Open, click: true, fx: 0.4 },
  { k: "opt-Object", at: T.dt1Pick, click: true, fx: 0.3 },
  { k: "reuse", at: T.reuse, click: true },
  { k: "add-btn", at: T.add1, click: true },
  { k: "loyalty-add", at: T.click2, click: true },
  { k: "dtype", at: T.dt2Open, click: true, fx: 0.4 },
  { k: "opt-String", at: T.dt2Pick, click: true, fx: 0.3 },
  { k: "identity", at: T.ident, click: true },
  { k: "add-btn", at: T.add2, click: true },
  { ...REST, at: T.add2 + 1.5 },
];
type Point = { x: number; y: number };

function cursorAt(t: number, pts: Point[]) {
  let pos = pts[0];
  for (let i = 1; i < ACTIONS.length; i++) {
    const a = ACTIONS[i - 1];
    const b = ACTIONS[i];
    const start = Math.max(a.at + 0.15, b.at - 0.62);
    const arrive = b.at - 0.1;
    if (t < start) break;
    const p = ease(seg(t, start, arrive));
    pos = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * p, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * p };
  }
  let press = 0;
  let ripple: null | { p: number; x: number; y: number } = null;
  ACTIONS.forEach((a, i) => {
    if (!a.click) return;
    press = Math.max(press, 1 - Math.abs(t - a.at) / 0.09);
    if (within(t, a.at, a.at + 0.42)) ripple = { p: (t - a.at) / 0.42, ...pts[i] };
  });
  return { ...pos, press: clamp(press), ripple: ripple as null | { p: number; x: number; y: number } };
}

/** The cursor is over this target just before and while it clicks. */
const hot = (t: number, k: string) => ACTIONS.some((a) => a.k === k && within(t, a.at - 0.26, a.at + 0.1));
const pressed = (t: number, k: string) => ACTIONS.some((a) => a.k === k && within(t, a.at, a.at + 0.12));

/* ------------------------------------------------------------------ tree */
const GRAY = "#6E6E6E";
const BLUE = "#1473E6";
const TOP = "M20 29L20 0";
const BRANCH = "M40 28H28C23.5817 28 20 24.4183 20 20V0";
const BOTTOM = "M20 28L20 56";
const LINES: Record<Treeline, [string, boolean][]> = {
  hidden: [],
  default: [[TOP, false], [BRANCH, false], [BOTTOM, false]],
  end: [[BRANCH, false]],
  vert: [[TOP, false], [BOTTOM, false]],
  vertSel: [[TOP, true], [BOTTOM, true]],
  lineSel: [[BRANCH, false], [TOP, true], [BOTTOM, true]],
  lSel: [[TOP, false], [BRANCH, true], [BOTTOM, false]],
  lEndSel: [[BRANCH, true]],
};

function Lines({ v, dashed }: { v: Treeline; dashed?: boolean }) {
  const parts = LINES[v];
  if (!parts.length) return null;
  return (
    <svg className="tl" width="40" height="56" viewBox="0 0 40 56" fill="none" aria-hidden="true">
      {parts.map(([d, sel], i) => (
        <path
          key={i}
          d={dashed && !sel && d === TOP ? "M20 29L20 20" : d}
          stroke={sel ? BLUE : GRAY}
          strokeWidth={sel ? 3 : 2}
          strokeDasharray={dashed && sel ? "5 3" : undefined}
        />
      ))}
    </svg>
  );
}

interface Ghost {
  parentId: string;
  name: string;
  type: string;
  shape: "square" | "circle";
  link?: boolean;
  identity?: boolean;
  grow: number;
}

function Tip({ text, show }: { text: string; show: boolean }) {
  return show ? <span className="s-tip">{text}</span> : null;
}

function PillBtn({ k, t, tip, children }: { k?: string; t: number; tip?: string; children: ReactNode }) {
  const isHot = k ? hot(t, k) : false;
  return (
    <span className={`pill-btn s-btn${isHot ? " hot" : ""}${k && pressed(t, k) ? " down" : ""}`} data-k={k}>
      {children}
      {tip && <Tip text={tip} show={isHot && k ? ACTIONS.some((a) => a.k === k && within(t, a.at - 0.45, a.at + 0.02)) : false} />}
    </span>
  );
}

function Tree({ t, fields, open, selectedId, ghost, rootPill, rowPill }: {
  t: number;
  fields: SceneNode[];
  open: Set<string>;
  selectedId: string | null;
  ghost: Ghost | null;
  rootPill: number;
  rowPill: { id: string; show: number } | null;
}) {
  const rows = flattenTree(fields, open, ghost?.parentId ?? null, ghost ? GHOST_ID : selectedId);
  const rootSelected = selectedId === null && !ghost;
  return (
    <div className="tree">
      <div className={`ti root${rootSelected ? " selected" : ""}`}>
        <span className="cell">
          <span className="ficon">
            <RootIcon selected={rootSelected} />
          </span>
          <span className="root-name">Guest Profile</span>
        </span>
        <span className="pill s-pill" style={{ opacity: rootPill, visibility: rootPill > 0 ? "visible" : "hidden" }}>
          <PillBtn k="root-add" t={t} tip="Add field">
            <AddCircleSolidIcon />
          </PillBtn>
          <PillBtn t={t}>
            <BracesIcon />
          </PillBtn>
        </span>
      </div>
      {rows.map((r) => (r.id === GHOST_ID && ghost ? <GhostRow key={GHOST_ID} row={r} ghost={ghost} /> : <Row key={r.id} t={t} row={r} selected={r.id === selectedId && !ghost} pill={rowPill?.id === r.id ? rowPill.show : 0} />))}
    </div>
  );
}

function GhostRow({ row, ghost }: { row: FlatRow; ghost: Ghost }) {
  return (
    <div className="s-grow" style={{ height: 56 * ghost.grow, opacity: 0.25 + 0.75 * ghost.grow }}>
      <div className="ti ghost">
        {row.lines.map((v, k) => (
          <span key={k} className="lv">
            <Lines v={v} dashed={k === row.depth - 1} />
          </span>
        ))}
        <span className="cell">
          <span className="ficon">{ghost.identity ? <IdentityIcon draft /> : <DraftIcon shape={ghost.shape} link={ghost.link} />}</span>
          <span className="lock-slot" />
          <span className="name">{ghost.name}</span>
          <span className="pipe">|</span>
          <span className="type">{ghost.type}</span>
        </span>
      </div>
    </div>
  );
}

function Row({ t, row: r, selected, pill }: { t: number; row: FlatRow; selected: boolean; pill: number }) {
  const n = r.node as SceneNode;
  const isObject = n.kind === "object";
  const locked = n.fieldGroup !== GROUP;
  return (
    <div className={`ti${selected ? " selected" : ""}`}>
      {r.lines.map((v, k) => (
        <span key={k} className="lv">
          <Lines v={v} />
          {k === r.depth - 1 && r.hasKids && (
            <span className={`chev${r.expanded ? " open" : ""}`}>
              <TreeChevron />
            </span>
          )}
        </span>
      ))}
      <span className="cell">
        <span className="ficon">
          {n.identity ? (
            <IdentityIcon selected={selected} />
          ) : isObject ? (
            <ObjectIcon closed={r.hasKids && !r.expanded} plain={n.type === "Object"} selected={selected} />
          ) : (
            <ScalarIcon />
          )}
        </span>
        <span className="lock-slot">{locked && <LockIcon />}</span>
        <span className="name">{n.name}</span>
        <span className="pipe">|</span>
        <span className="type">{n.type}</span>
      </span>
      {pill > 0 && (
        <span className="pill s-pill" style={{ opacity: pill }}>
          {isObject && (
            <PillBtn k={`${n.name}-add`} t={t} tip="Add field">
              <AddCircleSolidIcon />
            </PillBtn>
          )}
          <PillBtn t={t}>
            <BracesIcon />
          </PillBtn>
          <PillBtn t={t}>
            <RemoveCircleIcon />
          </PillBtn>
        </span>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- panel */
function Label({ text, required, count }: { text: string; required?: boolean; count?: number }) {
  return (
    <div className="fld-label">
      <span className="s-label">
        {text}
        {required && <AsteriskIcon />}
      </span>
      {count !== undefined && <span className="count">{200 - count}</span>}
    </div>
  );
}

function Input({ value, placeholder, focus, caret, k }: { value: string; placeholder?: string; focus?: boolean; caret?: boolean; k?: string }) {
  return (
    <div className={`s-input${focus ? " focus" : ""}`} data-k={k}>
      {value ? <span>{value}</span> : <span className="ph">{placeholder}</span>}
      {caret && <span className="caret" />}
    </div>
  );
}

function Combo({ value, open, options, hover, focus, k, t }: { value: string; open?: boolean; options?: string[]; hover?: string | null; focus?: boolean; k?: string; t: number }) {
  return (
    <div className="combo s-combo">
      <div className={`s-input${focus || open ? " focus" : ""}${k && hot(t, k) ? " hot" : ""}`} data-k={k}>
        {value ? <span>{value}</span> : <span className="ph">Type or select option…</span>}
      </div>
      <span className="combo-btn">
        <ComboChevron />
      </span>
      {open && options && (
        <ul className="combo-list s-list">
          {options.map((o) => (
            <li key={o} data-k={`opt-${o}`} className={hover === o ? "active" : undefined}>
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Reveal({ show, height, children }: { show: number; height: number; children: ReactNode }) {
  const s = ease(show);
  return (
    <div className="s-reveal" style={{ height: height * s, marginTop: -14 * (1 - s), opacity: s }}>
      {children}
    </div>
  );
}

function Fact({ label, children, preview }: { label: string; children: ReactNode; preview?: boolean }) {
  return (
    <dl className="fact">
      <dt>{label}</dt>
      <dd className={preview ? "preview" : undefined}>{children}</dd>
    </dl>
  );
}

function PathFact({ path, preview }: { path: string; preview?: boolean }) {
  return (
    <dl className="fact path">
      <dt>
        <span>Path</span>
        <span className="copy-btn">
          <CopyIcon />
        </span>
      </dt>
      <dd className={preview ? "preview" : undefined}>{path}</dd>
    </dl>
  );
}

function Check({ on, label, k, t }: { on: boolean; label: string; k?: string; t: number }) {
  return (
    <span className={`s-check${k && hot(t, k) ? " hot" : ""}`}>
      <span className={`s-cb${on ? " on" : ""}`} data-k={k} />
      {label}
    </span>
  );
}

const TYPES = ["Object", "String", "Integer", "Number", "Boolean", "Date", "DateTime"];

function Panel({ t }: { t: number }) {
  // Which panel is showing, and since when (for the fade-in).
  const phase = t < T.click1 + 0.05 ? "schema" : t < T.add1 ? "add1" : t < T.click2 + 0.05 ? "field1" : t < T.add2 ? "add2" : "field2";
  const since = { schema: 0, add1: T.click1 + 0.05, field1: T.add1, add2: T.click2 + 0.05, field2: T.add2 }[phase];
  const fadeIn = phase === "schema" ? 1 : ease(seg(t, since, since + 0.22));
  const bodyStyle: CSSProperties = { opacity: fadeIn, transform: `translateY(${(1 - fadeIn) * 6}px)` };
  const blink = Math.floor(t * 2.2) % 2 === 0;
  const adding = phase === "add1" || phase === "add2";
  const step = phase === "add1" || phase === "field1" ? 1 : 2;

  let body: ReactNode;
  if (phase === "schema") {
    body = (
      <div className="props">
        <div className="fld">
          <Label text="Schema name" required />
          <Input value="Guest Profile" />
        </div>
        <div className="fld">
          <Label text="Description" count={0} />
          <Input value="" placeholder="Type Description Here" />
        </div>
        <Fact label="Class">XDM Individual Profile</Fact>
        <Fact label="Owner">Seaside Hotels</Fact>
        <Fact label="Created">12/8/2024, 6:53 PM</Fact>
        <Fact label="Last modified">12/8/2024, 6:53 PM</Fact>
      </div>
    );
  } else if (adding) {
    const start = step === 1 ? T.type1 : T.type2;
    const text = step === 1 ? "Loyalty" : "Loyalty ID";
    const display = typed(text, t, start, step === 1 ? 11 : 13);
    const typingDone = start + text.length / (step === 1 ? 11 : 13);
    const openAt = step === 1 ? T.dt1Open : T.dt2Open;
    const pickAt = step === 1 ? T.dt1Pick : T.dt2Pick;
    const pick = step === 1 ? "Object" : "String";
    const listOpen = within(t, openAt + 0.04, pickAt + 0.02);
    const typeValue = t >= pickAt ? pick : "";
    const displayFocus = t < openAt;
    const caret = displayFocus && (t < typingDone + 0.25 || blink);
    const parent = step === 1 ? "" : "loyalty.";
    body = (
      <div className="props">
        <div className="fld">
          <Label text="Display name" required count={display.length} />
          <Input value={display} placeholder="Type display name here" focus={displayFocus} caret={caret} />
        </div>
        <div className="fld">
          <Label text="Field name" required count={toFieldName(display).length} />
          <Input value={toFieldName(display)} placeholder="Type field name here" />
        </div>
        <div className="fld">
          <Label text="Data type" required />
          <Combo t={t} k="dtype" value={typeValue} open={listOpen} options={TYPES} hover={hot(t, `opt-${pick}`) ? pick : null} focus={within(t, openAt, pickAt + 0.3)} />
        </div>
        {step === 1 ? (
          <>
            <Reveal show={seg(t, T.dt1Pick + 0.05, T.dt1Pick + 0.35)} height={32}>
              <span className={`s-switch${hot(t, "reuse") ? " hot" : ""}`}>
                <span data-k="reuse" className="s-switch-hit">
                  <SwitchGraphic on={t >= T.reuse} />
                </span>
                Reusable data type
              </span>
            </Reveal>
            <Reveal show={seg(t, T.reuse + 0.05, T.reuse + 0.35)} height={56}>
              <div className="fld">
                <Label text="Data type name" required />
                <Input value="Loyalty" />
              </div>
            </Reveal>
          </>
        ) : (
          <>
            <Reveal show={seg(t, T.dt2Pick + 0.05, T.dt2Pick + 0.35)} height={32}>
              <div className="s-checks">
                <Check t={t} k="identity" on={t >= T.ident} label="Identity" />
                <span style={{ opacity: ease(seg(t, T.ident + 0.05, T.ident + 0.3)) }}>
                  <Check t={t} on={t >= T.ident} label="Primary identity" />
                </span>
              </div>
            </Reveal>
            <Reveal show={seg(t, T.ident + 0.05, T.ident + 0.35)} height={56}>
              <div className="fld">
                <Label text="Identity namespace" required />
                <Combo t={t} value="Loyalty ID" />
              </div>
            </Reveal>
          </>
        )}
        <div className="fld">
          <Label text="Assign field group" required />
          <Combo t={t} value={GROUP} />
        </div>
        <PathFact preview path={`_seaside.${parent}${toFieldName(display) || "fieldName"}`} />
      </div>
    );
  } else if (phase === "field1") {
    body = (
      <div className="props">
        <div className="fld">
          <Label text="Display name" required count={7} />
          <Input value="Loyalty" />
        </div>
        <Fact label="Field name">loyalty</Fact>
        <Fact label="Data type">Loyalty</Fact>
        <span className="s-switch">
          <SwitchGraphic on />
          Reusable data type
        </span>
        <Fact label="Assigned field group">{GROUP}</Fact>
        <PathFact path="_seaside.loyalty" />
      </div>
    );
  } else {
    body = (
      <div className="props">
        <div className="fld">
          <Label text="Display name" required count={10} />
          <Input value="Loyalty ID" />
        </div>
        <Fact label="Field name">loyaltyId</Fact>
        <Fact label="Data type">String</Fact>
        <div className="s-checks">
          <Check t={t} on label="Identity" />
          <Check t={t} on label="Primary identity" />
        </div>
        <Fact label="Identity namespace">Loyalty ID</Fact>
        <Fact label="Assigned field group">{GROUP}</Fact>
        <PathFact path="_seaside.loyalty.loyaltyId" />
      </div>
    );
  }

  const complete = adding && t >= (step === 1 ? T.dt1Pick : T.dt2Pick);
  return (
    <aside className="right s-panel">
      <div className="panel-head">
        <h2>{phase === "schema" ? "Schema properties" : "Field properties"}</h2>
        {adding && (
          <span className={`add-btn s-add${hot(t, "add-btn") ? " hot" : ""}${pressed(t, "add-btn") ? " down" : ""}`} data-k="add-btn" aria-disabled={complete ? undefined : "true"}>
            Add field
          </span>
        )}
      </div>
      <div style={bodyStyle}>{body}</div>
    </aside>
  );
}

/* ----------------------------------------------------------------- frame */
function treeAt(t: number) {
  if (t < T.click1) {
    return { fields: BASE, open: new Set<string>(), selectedId: null, ghost: null, rootPill: 1, rowPill: null };
  }
  if (t < T.add1) {
    const name = toFieldName(typed("Loyalty", t, T.type1, 11));
    const picked = t >= T.dt1Pick;
    const reusable = t >= T.reuse + 0.1;
    const ghost: Ghost = {
      parentId: ROOT_ID,
      name: name || "untitledField",
      type: picked ? (reusable ? "Loyalty" : "Object") : "Type",
      shape: "square",
      link: reusable,
      grow: ease(seg(t, T.click1 + 0.05, T.click1 + 0.42)),
    };
    return { fields: BASE, open: new Set<string>(), selectedId: null, ghost, rootPill: 1 - seg(t, T.click1 + 0.05, T.click1 + 0.2), rowPill: null };
  }
  if (t < T.click2) {
    return {
      fields: [LOYALTY, ...BASE],
      open: new Set<string>(),
      selectedId: "loyalty",
      ghost: null,
      rootPill: 0,
      rowPill: { id: "loyalty", show: ease(seg(t, T.add1 + 0.3, T.add1 + 0.55)) },
    };
  }
  if (t < T.add2) {
    const name = toFieldName(typed("Loyalty ID", t, T.type2, 13));
    const picked = t >= T.dt2Pick;
    const identity = t >= T.ident + 0.1;
    const ghost: Ghost = {
      parentId: "loyalty",
      name: name || "untitledField",
      type: picked ? "String" : "Type",
      shape: picked ? "circle" : "square",
      identity,
      grow: ease(seg(t, T.click2 + 0.05, T.click2 + 0.42)),
    };
    return {
      fields: [LOYALTY, ...BASE],
      open: new Set<string>(["loyalty"]),
      selectedId: null,
      ghost,
      rootPill: 0,
      rowPill: { id: "loyalty", show: 1 - seg(t, T.click2 + 0.05, T.click2 + 0.2) },
    };
  }
  return {
    fields: [{ ...LOYALTY, children: [LOYALTY_ID] }, ...BASE],
    open: new Set<string>(["loyalty"]),
    selectedId: "loyalty/loyaltyId",
    ghost: null,
    rootPill: 0,
    rowPill: null,
  };
}


/* ------------------------------------------------- full-screen chrome */
function Header() {
  return (
    <header className="topbar">
      <nav className="crumbs">
        <ol>
          <li className="crumb-root">
            <span className="crumb">Schemas</span>
            <BreadcrumbChevron className="crumb-sep" />
          </li>
          <li>
            <span className="crumb current">Guest Profile</span>
          </li>
        </ol>
      </nav>
      <div className="top-actions">
        <span className="profile-switch">
          <SwitchGraphic on />
          <span>Enable for Profile</span>
        </span>
        <span className="top-divider" />
        <div className="top-btns">
          <span className="btn secondary s-btnlike">Cancel</span>
          <span className="btn primary s-btnlike">Save</span>
        </div>
      </div>
    </header>
  );
}

function Toolbar() {
  return (
    <div className="toolbar">
      <span className="tool filter on">
        <FilterSolidIcon />
      </span>
      <div className="search">
        <div className="search-field">
          <SearchIcon className="search-icon" />
          <div className="s-search">Search schema</div>
        </div>
      </div>
      <span className="tool on">
        <CollapseIcon />
      </span>
      <span className="tool">
        <ExpandIcon />
      </span>
      <div className="toolbar-end">
        <span className="action-btn">
          <AddCircleSolidIcon />
          <span>Field groups</span>
        </span>
        <span className="action-btn">
          <UnionSchemaIcon />
          <span>Union schema</span>
        </span>
      </div>
    </div>
  );
}

function Row6({ children, cls = "", check, lock }: { children: ReactNode; cls?: string; check?: boolean; lock?: boolean }) {
  return (
    <div className={`comp-row ${cls}`}>
      {check && <span className="s-cb cb-gap" />}
      {(check || cls.includes("plain")) && <span className="lock-slot">{lock && <Lock6 shackle="#8E8E8E" />}</span>}
      <span className="txt">{children}</span>
    </div>
  );
}

function Sec({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="comp-sec">
      <h3 className="sec-h">
        <span className="sec-toggle">
          <SectionChevron />
          {title}
        </span>
      </h3>
      <div className="sec-body">{children}</div>
    </section>
  );
}

function Composition({ t }: { t: number }) {
  const hl = t >= T.click1 + 0.05;
  const ident = ease(seg(t, T.add2 + 0.1, T.add2 + 0.45));
  return (
    <aside className="left">
      <div className="composition">
        <span className="clear-btn s-disabled">
          <RemoveCircleIcon />
          Clear all filter selections
        </span>
        <div className="comp-class">
          <Row6 check lock>Class:&nbsp; XDM Individual Profile</Row6>
        </div>
        <Sec title="Field groups (3)">
          <Row6 check cls={hl ? "hl" : ""}>Loyalty Details</Row6>
          <Reveal show={ident} height={32}>
            <div className="comp-row ident s-new">
              <span className="txt">Primary Identity: loyaltyId</span>
            </div>
          </Reveal>
          <Row6 check lock>Personal Contact Details</Row6>
          <div className="comp-row ident">
            <span className="txt">Identity: id</span>
          </div>
          <Row6 check lock>Demographic Details</Row6>
        </Sec>
        <Sec title="Relationships (0)">
          <div className="comp-row none">None</div>
        </Sec>
        <Sec title="Required fields (24)">
          {["personalEmail.address", "person.name.firstName", "person.name.lastName", "homeAddress.country"].map((f) => (
            <Row6 key={f} cls="plain" lock>
              {f}
            </Row6>
          ))}
          <div className="view-all">
            <span className="link-btn">View all</span>
          </div>
        </Sec>
      </div>
    </aside>
  );
}

function Frame({ t, pts, style }: { t: number; pts: Point[] | null; style?: CSSProperties }) {
  const tree = treeAt(t);
  const c = pts ? cursorAt(t, pts) : null;
  return (
    <div className={`s-frame${FULL ? " full" : ""}`} style={style}>
      {FULL && <Header />}
      {FULL && <Composition t={t} />}
      {FULL ? (
        <main className="center">
          <Toolbar />
          <div className="s-canvas">
            <Tree t={t} {...tree} />
          </div>
        </main>
      ) : (
        <div className="s-canvas">
          <Tree t={t} {...tree} />
        </div>
      )}
      <Panel t={t} />
      {c?.ripple && (
        <span
          className="s-ripple"
          style={{ left: c.ripple.x, top: c.ripple.y, width: 8 + 34 * c.ripple.p, height: 8 + 34 * c.ripple.p, opacity: 0.55 * (1 - c.ripple.p) }}
        />
      )}
      {c && (
        <svg className="s-cursor" width="17" height="24" viewBox="0 0 17 24" style={{ left: c.x - 1.5, top: c.y - 1.5, transform: `scale(${1 - 0.14 * c.press})` }}>
          <path d="M1.5 1.5V19.2L5.9 15.1L8.9 22.2L12 20.9L9 13.9H14.9L1.5 1.5Z" fill="#1B1B1B" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

/** One frame of the animation at time t, with the cursor measured from the real layout. */
export function SceneView({ t: tProp, onReady, className = "" }: { t: number; onReady?: () => void; className?: string }) {
  const [measureT, setMeasureT] = useState<number | null>(0);
  const [pts, setPts] = useState<Point[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      await document.fonts.ready;
      if (!live || !ref.current) return;
      // Measure each click target at the moment it's clicked, in unscaled scene pixels.
      const frame = ref.current.querySelector<HTMLElement>(".s-frame")!;
      const box = frame.getBoundingClientRect();
      const k = box.width / frame.offsetWidth || 1;
      const measured: Point[] = ACTIONS.map((a) => {
        if (a.x !== undefined && a.y !== undefined) return { x: a.x, y: a.y };
        flushSync(() => setMeasureT(a.at - 0.02));
        const el = ref.current!.querySelector<HTMLElement>(`.s-frame:not(.s-overlay) [data-k="${a.k}"]`);
        if (!el) throw new Error(`No target ${a.k} at ${a.at}`);
        const r = el.getBoundingClientRect();
        return { x: (r.left - box.left + r.width * (a.fx ?? 0.5)) / k, y: (r.top - box.top + r.height / 2) / k };
      });
      flushSync(() => {
        setPts(measured);
        setMeasureT(null);
      });
      onReady?.();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const t = measureT ?? tProp;
  // Loop: fade through the canvas color, then come back on the opening frame.
  const mid = (T.fade + T.end) / 2;
  const veil = t < mid ? ease(seg(t, T.fade, mid)) : 1 - ease(seg(t, mid, T.end));
  return (
    <div ref={ref} className={`s-stage${FULL ? " full" : ""} ${className}`}>
      <Frame t={t < mid ? t : 0} pts={pts} />
      {veil > 0 && <div className="s-veil" style={{ opacity: veil }} />}
    </div>
  );
}
