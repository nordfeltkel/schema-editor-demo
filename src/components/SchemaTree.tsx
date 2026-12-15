import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { FieldNode } from "../data/schema";
import { GHOST_ID, ROOT_ID, flattenTree, isLocked, parentOf, typeLabel, type FlatRow, type Treeline } from "../lib/tree";
import {
  AddCircleOutlineIcon,
  AddCircleSolidIcon,
  BracesIcon,
  GhostIcon,
  LockIcon,
  ObjectIcon,
  RemoveCircleIcon,
  RootIcon,
  ScalarIcon,
  ScalarSelectedIcon,
  TreeChevron,
} from "./icons";

export interface Ghost {
  parentId: string;
  name: string;
  type: string;
}

interface Props {
  nodes: FieldNode[];
  rootLabel: string;
  open: Set<string>;
  selectedId: string | null;
  focusedId: string;
  /** Bumped when focus should move into the tree (after a search pick or a removal). */
  focusSignal: number;
  ghost: Ghost | null;
  query: string;
  onFocusChange: (id: string) => void;
  onToggle: (id: string, open?: boolean) => void;
  onSelect: (id: string | null) => void;
  onAdd: (parentId: string) => void;
  onCopyJson: (id: string | null) => void;
  onRemove: (id: string) => void;
}

/* Treeline geometry from the spec's component set (40 x 56 per level). */
const GRAY = "#6E6E6E";
const BLUE = "#1473E6";
const TOP = "M20 29L20 0";
const BRANCH = "M40 28H28C23.5817 28 20 24.4183 20 20V0";
const BOTTOM = "M20 28L20 56";
const LINES: Record<Treeline, [path: string, selected: boolean][]> = {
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
    <svg className="tl" width="40" height="56" viewBox="0 0 40 56" fill="none" aria-hidden="true" focusable="false">
      {parts.map(([d, sel], i) => (
        <path
          key={i}
          // A dashed (draft) branch would let the gray line show through its gaps, so trim that line to the stub below the curve.
          d={dashed && !sel && d === TOP ? "M20 29L20 20" : d}
          stroke={sel ? BLUE : GRAY}
          strokeWidth={sel ? 3 : 2}
          strokeDasharray={dashed && sel ? "5 3" : undefined}
        />
      ))}
    </svg>
  );
}

function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function PillButton({ tip, label, up, onClick, children }: { tip: string; label: string; up?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`pill-btn${up ? " tip-up" : ""}`}
      data-tip={tip}
      tabIndex={-1}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

export function SchemaTree(props: Props) {
  const { nodes, rootLabel, open, selectedId, focusedId, focusSignal, ghost, onFocusChange, onToggle, onSelect, onAdd, onCopyJson, onRemove } = props;
  const treeRef = useRef<HTMLDivElement>(null);
  const rows = flattenTree(nodes, open, ghost?.parentId ?? null, ghost ? GHOST_ID : selectedId);
  const navIds = [ROOT_ID, ...rows.filter((r) => r.id !== GHOST_ID).map((r) => r.id)];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const rootSelected = selectedId === null && !ghost;

  const rowEl = (id: string) => treeRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);

  // Keep the selected field (or the one being added) in view.
  const target = ghost ? GHOST_ID : selectedId;
  useEffect(() => {
    if (target) rowEl(target)?.scrollIntoView({ block: "nearest" });
  }, [target, ghost?.parentId]);

  useEffect(() => {
    if (focusSignal) requestAnimationFrame(() => rowEl(focusedId)?.focus());
    // Only when asked to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSignal]);

  const focusRow = (id: string) => {
    onFocusChange(id);
    const el = rowEl(id);
    if (el) el.focus();
    else requestAnimationFrame(() => rowEl(id)?.focus());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let idx = navIds.indexOf(focusedId);
    if (idx < 0) idx = 0;
    const id = navIds[idx];
    const isRoot = id === ROOT_ID;
    const row = byId.get(id);
    const hasKids = isRoot ? nodes.length > 0 : !!row?.hasKids;
    const expanded = isRoot || !!row?.expanded;
    switch (e.key) {
      case "ArrowDown":
        focusRow(navIds[Math.min(idx + 1, navIds.length - 1)]);
        break;
      case "ArrowUp":
        focusRow(navIds[Math.max(idx - 1, 0)]);
        break;
      case "Home":
        focusRow(navIds[0]);
        break;
      case "End":
        focusRow(navIds[navIds.length - 1]);
        break;
      case "ArrowRight":
        if (!isRoot && hasKids && !expanded) onToggle(id, true);
        else if (hasKids && expanded && navIds[idx + 1]) focusRow(navIds[idx + 1]);
        break;
      case "ArrowLeft":
        if (!isRoot && hasKids && expanded) onToggle(id, false);
        else if (!isRoot) focusRow(parentOf(id));
        break;
      case "Enter":
      case " ":
        onSelect(isRoot ? null : id);
        break;
      case "n":
      case "N":
      case "+":
        if (isRoot || row?.node?.kind === "object") onAdd(id);
        else return;
        break;
      case "Delete":
        if (isRoot) return;
        onRemove(id);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div className="tree" ref={treeRef} role="tree" aria-label={`${rootLabel} fields`} aria-describedby="tree-help" onKeyDown={onKeyDown}>
      <p id="tree-help" className="sr-only">
        Use the arrow keys to move through fields and Enter to open a field's properties. Press N to add a field inside an object, or Delete to remove a field.
      </p>
      <div
        role="treeitem"
        data-id={ROOT_ID}
        aria-level={1}
        aria-expanded
        aria-selected={rootSelected}
        aria-label={`${rootLabel}, schema root`}
        tabIndex={focusedId === ROOT_ID ? 0 : -1}
        className={`ti root${rootSelected ? " selected" : ""}`}
        onClick={() => {
          onSelect(null);
          onFocusChange(ROOT_ID);
        }}
        onFocus={(e) => e.target === e.currentTarget && onFocusChange(ROOT_ID)}
      >
        <span className="cell">
          <span className="ficon">
            <RootIcon selected={rootSelected} />
          </span>
          <span className="root-name">{rootLabel}</span>
        </span>
        <span className="pill">
          <PillButton tip="Add field" label="Add field to the schema root" onClick={() => onAdd(ROOT_ID)}>
            <AddCircleSolidIcon />
          </PillButton>
          <PillButton tip="Copy JSON" label="Copy schema JSON" onClick={() => onCopyJson(null)}>
            <BracesIcon />
          </PillButton>
        </span>
      </div>
      {rows.map((r) =>
        r.id === GHOST_ID && ghost ? (
          <GhostRow key={GHOST_ID} row={r} ghost={ghost} />
        ) : (
          <Row key={r.id} row={r} selected={selectedId === r.id && !ghost} {...props} />
        ),
      )}
    </div>
  );
}

function GhostRow({ row, ghost }: { row: FlatRow; ghost: Ghost }) {
  return (
    <div className="ti ghost" data-id={GHOST_ID} aria-hidden="true">
      {row.lines.map((v, k) => (
        <span key={k} className="lv" data-line={v}>
          <Lines v={v} dashed={k === row.depth - 1} />
        </span>
      ))}
      <span className="cell">
        <span className="ficon">
          <GhostIcon />
        </span>
        <span className="lock-slot" />
        <span className="name">{ghost.name || "untitledField"}</span>
        <span className="pipe">|</span>
        <span className="type">{ghost.type || "Type"}</span>
      </span>
    </div>
  );
}

function Row(p: Props & { row: FlatRow; selected: boolean }) {
  const { row: r, selected, focusedId, query, onFocusChange, onToggle, onSelect, onAdd, onCopyJson, onRemove } = p;
  const n = r.node!;
  const isObject = n.kind === "object";
  const locked = isLocked(n);
  return (
    <div
      role="treeitem"
      data-id={n.id}
      aria-level={r.depth + 1}
      aria-setsize={r.setSize}
      aria-posinset={r.posInSet}
      aria-expanded={r.hasKids ? r.expanded : undefined}
      aria-selected={selected}
      aria-label={`${n.name}, ${typeLabel(n)}${locked ? ", locked" : ""}${n.isNew ? ", new" : ""}`}
      tabIndex={focusedId === n.id ? 0 : -1}
      className={`ti${selected ? " selected" : ""}`}
      onClick={() => {
        onSelect(n.id);
        onFocusChange(n.id);
      }}
      onFocus={(e) => e.target === e.currentTarget && onFocusChange(n.id)}
    >
      {r.lines.map((v, k) => (
        <span key={k} className="lv" data-line={v} aria-hidden="true">
          <Lines v={v} />
          {k === r.depth - 1 && r.hasKids && (
            <span
              className={`chev${r.expanded ? " open" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggle(n.id);
              }}
            >
              <TreeChevron />
            </span>
          )}
        </span>
      ))}
      <span className="cell">
        <span className="ficon">
          {isObject ? (
            <ObjectIcon closed={r.hasKids && !r.expanded} plain={n.type === "Object"} selected={selected} />
          ) : selected ? (
            <ScalarSelectedIcon />
          ) : (
            <ScalarIcon />
          )}
        </span>
        <span className="lock-slot">{locked && <LockIcon />}</span>
        <span className="name">{highlight(n.name, query)}</span>
        <span className="pipe" aria-hidden="true">|</span>
        <span className="type">{typeLabel(n)}</span>
      </span>
      {selected ? (
        <span className="pill">
          {isObject && (
            <PillButton tip="Add field" label={`Add field to ${n.name}`} up onClick={() => onAdd(n.id)}>
              <AddCircleSolidIcon />
            </PillButton>
          )}
          <PillButton tip="Copy JSON" label={`Copy JSON for ${n.name}`} up onClick={() => onCopyJson(n.id)}>
            <BracesIcon />
          </PillButton>
          <PillButton tip="Remove field" label={`Remove ${n.name}`} up onClick={() => onRemove(n.id)}>
            <RemoveCircleIcon />
          </PillButton>
        </span>
      ) : isObject ? (
        <button
          type="button"
          className="row-add"
          tabIndex={-1}
          aria-label={`Add field to ${n.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onAdd(n.id);
          }}
        >
          <AddCircleOutlineIcon />
        </button>
      ) : null}
    </div>
  );
}
