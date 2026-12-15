import { DATA_TYPES, FIELD_GROUPS, TENANT, type DataType, type FieldGroup, type FieldNode, type SchemaMeta } from "../data/schema";

export const ROOT_ID = "__root";
/** The row that previews a field while it's being added. */
export const GHOST_ID = "__ghost";

// Standard groups are locked. Groups made in the demo are always custom, so the locked set never changes.
const lockedGroups = new Set(FIELD_GROUPS.filter((g) => g.locked).map((g) => g.id));
export const isLockedGroup = (group: string) => lockedGroups.has(group);
export const isLocked = (node: FieldNode) => isLockedGroup(node.fieldGroup);
export const unlockedGroups = (groups: FieldGroup[]) => groups.filter((g) => !g.locked && !g.isClass);
export const matchGroup = (groups: FieldGroup[], input: string) =>
  groups.find((g) => !g.isClass && g.label.toLowerCase() === input.trim().toLowerCase());

/** Segments of a field id ("person/name" -> ["person", "name"]); the root has none. */
export const segments = (id: string) => (id === ROOT_ID || id === "" ? [] : id.split("/"));
export const parentOf = (id: string) => {
  const s = segments(id);
  return s.length <= 1 ? ROOT_ID : s.slice(0, -1).join("/");
};
/** Ancestors from the top down, not including the node itself. */
export const ancestorsOf = (id: string) => {
  const s = segments(id);
  return s.slice(0, -1).map((_, i) => s.slice(0, i + 1).join("/"));
};

/** XDM-style dot path. Custom fields sit under the organization's namespace. */
export function fieldPath(id: string, group: string) {
  const dotted = segments(id).join(".");
  return isLockedGroup(group) ? dotted : `${TENANT}.${dotted}`;
}

export const typeLabel = (n: FieldNode) => `${n.type}${n.isArray ? "[]" : ""}`;

export function findNode(nodes: FieldNode[], id: string): FieldNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children && id.startsWith(n.id + "/")) {
      const hit = findNode(n.children, id);
      if (hit) return hit;
    }
  }
  return undefined;
}

export function childrenOf(nodes: FieldNode[], parentId: string): FieldNode[] {
  if (parentId === ROOT_ID) return nodes;
  return findNode(nodes, parentId)?.children ?? [];
}

/** Ids of objects; with `withKids`, only the ones that have something to expand. */
export function objectIds(nodes: FieldNode[], withKids = false, out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.kind === "object") {
      if (!withKids || (n.children?.length ?? 0) > 0) out.push(n.id);
      if (n.children) objectIds(n.children, withKids, out);
    }
  }
  return out;
}

/** Immutable update of one node. */
export function updateNode(nodes: FieldNode[], id: string, patch: Partial<FieldNode>): FieldNode[] {
  return nodes.map((n) => {
    if (n.id === id) return { ...n, ...patch };
    if (n.children && id.startsWith(n.id + "/")) return { ...n, children: updateNode(n.children, id, patch) };
    return n;
  });
}

/** Immutable insert into parentId's children at `index` (default: first, where a new field is easy to see). */
export function insertNode(nodes: FieldNode[], parentId: string, node: FieldNode, index = 0): FieldNode[] {
  const place = (list: FieldNode[]) => [...list.slice(0, index), node, ...list.slice(index)];
  if (parentId === ROOT_ID) return place(nodes);
  return nodes.map((n) => {
    if (n.id === parentId) return { ...n, children: place(n.children ?? []) };
    if (n.children && parentId.startsWith(n.id + "/")) return { ...n, children: insertNode(n.children, parentId, node, index) };
    return n;
  });
}

/** Immutable removal of a node and everything inside it. */
export function removeNode(nodes: FieldNode[], id: string): FieldNode[] {
  return nodes
    .filter((n) => n.id !== id)
    .map((n) => (n.children && id.startsWith(n.id + "/") ? { ...n, children: removeNode(n.children, id) } : n));
}

export interface FilterResult {
  nodes: FieldNode[];
  /** Ids whose name matched the search. */
  matches: Set<string>;
  /** Objects that must be open so every match is visible. */
  reveal: Set<string>;
}

/**
 * Keeps fields from the visible field groups, then applies the search.
 * A parent stays visible when any descendant does. When an object itself matches
 * the search, its whole contents stay visible (still limited to the visible groups).
 */
export function filterTree(nodes: FieldNode[], groups: Set<string>, query: string): FilterResult {
  const q = query.trim().toLowerCase();
  const matches = new Set<string>();
  const reveal = new Set<string>();

  const walk = (list: FieldNode[], searching: boolean): FieldNode[] => {
    const out: FieldNode[] = [];
    for (const n of list) {
      const inGroup = groups.has(n.fieldGroup);
      const label = `${n.name} ${n.displayName ?? ""}`.toLowerCase();
      const hit = searching && label.includes(q);
      if (hit) matches.add(n.id);
      const kids = n.children ? walk(n.children, searching && !hit) : undefined;
      const keep = searching ? (hit && inGroup) || (kids?.length ?? 0) > 0 : inGroup || (kids?.length ?? 0) > 0;
      if (!keep) continue;
      if (searching && !hit && kids && kids.length > 0) reveal.add(n.id);
      out.push(kids ? { ...n, children: kids } : n);
    }
    return out;
  };

  return { nodes: walk(nodes, q.length > 0), matches, reveal };
}

export interface SearchResult {
  id: string;
  /** Dot path as shown in the structure (without the namespace). */
  path: string;
  type: string;
  group: string;
  locked: boolean;
}

/** Fields whose name or display name contains the query, for the search popover. Name-prefix hits rank first. */
export function searchFields(nodes: FieldNode[], query: string, groups: Set<string>, limit = 12): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: (SearchResult & { rank: number })[] = [];
  const walk = (list: FieldNode[]) => {
    for (const n of list) {
      const name = n.name.toLowerCase();
      if (groups.has(n.fieldGroup) && (name.includes(q) || (n.displayName ?? "").toLowerCase().includes(q))) {
        hits.push({ id: n.id, path: segments(n.id).join("."), type: typeLabel(n), group: n.fieldGroup, locked: isLocked(n), rank: name.startsWith(q) ? 0 : 1 });
      }
      if (n.children) walk(n.children);
    }
  };
  walk(nodes);
  return hits
    .sort((a, b) => a.rank - b.rank || a.path.length - b.path.length)
    .slice(0, limit)
    .map(({ rank: _rank, ...r }) => r);
}

/* ------------------------------------------------------------ tree rows */

/** The treeline variants in Kelli's spec (Treeline component set). */
export type Treeline = "hidden" | "default" | "end" | "vert" | "vertSel" | "lineSel" | "lSel" | "lEndSel";

export interface FlatRow {
  id: string;
  node?: FieldNode;
  /** 1 for the root's children. */
  depth: number;
  /** One treeline per level, outermost first; the last one is the row's own junction. */
  lines: Treeline[];
  posInSet: number;
  setSize: number;
  hasKids: boolean;
  expanded: boolean;
}

/**
 * Flattens the visible tree into rows, the way the spec draws it: each row carries one
 * treeline per level, and the lines on the way to the selected field (or the field being
 * added) are blue.
 */
export function flattenTree(nodes: FieldNode[], open: Set<string>, ghostParent: string | null, target: string | null): FlatRow[] {
  const path =
    target === null
      ? []
      : target === GHOST_ID
        ? [...(ghostParent && ghostParent !== ROOT_ID ? [...ancestorsOf(ghostParent), ghostParent] : []), GHOST_ID]
        : [...ancestorsOf(target), target];
  const rows: FlatRow[] = [];

  const walk = (list: FieldNode[], parentId: string, depth: number, cols: Treeline[], parentOnPath: boolean) => {
    const items: (FieldNode | null)[] = [...(ghostParent === parentId ? [null] : []), ...list];
    const onPathId = parentOnPath ? path[depth - 1] : undefined;
    const pathIdx = onPathId === undefined ? -1 : items.findIndex((it) => (it === null ? GHOST_ID : it.id) === onPathId);
    let pos = 0;
    items.forEach((it, idx) => {
      const last = idx === items.length - 1;
      const own: Treeline = idx === pathIdx ? (last ? "lEndSel" : "lSel") : pathIdx > idx ? "lineSel" : last ? "end" : "default";
      if (it === null) {
        rows.push({ id: GHOST_ID, depth, lines: [...cols, own], posInSet: 0, setSize: list.length, hasKids: false, expanded: false });
        return;
      }
      pos += 1;
      const kids = it.children ?? [];
      const hasKids = kids.length > 0 || ghostParent === it.id;
      const expanded = hasKids && (open.has(it.id) || ghostParent === it.id);
      rows.push({ id: it.id, node: it, depth, lines: [...cols, own], posInSet: pos, setSize: list.length, hasKids, expanded });
      if (expanded) {
        // The column this row hands down to its descendants: blue while the path continues past it.
        const cont: Treeline = pathIdx > idx ? "vertSel" : last ? "hidden" : "vert";
        walk(kids, it.id, depth + 1, [...cols, cont], idx === pathIdx);
      }
    });
  };

  walk(nodes, ROOT_ID, 1, [], path.length > 0);
  return rows;
}

/* ------------------------------------------------------------------ JSON */

const JSON_TYPES: Record<string, Record<string, string>> = {
  String: { type: "string" },
  Integer: { type: "integer" },
  Number: { type: "number" },
  Boolean: { type: "boolean" },
  Date: { type: "string", format: "date" },
  DateTime: { type: "string", format: "date-time" },
};

/** A JSON Schema snippet for one field (and everything inside it). */
export function fieldJson(n: FieldNode): Record<string, unknown> {
  const body: Record<string, unknown> =
    n.kind === "object"
      ? { type: "object", properties: Object.fromEntries((n.children ?? []).map((c) => [c.name, fieldJson(c)])) }
      : { ...(JSON_TYPES[n.type] ?? { type: "string" }) };
  const shaped = n.isArray || n.type === "Array" ? { type: "array", items: body } : body;
  return { title: n.displayName || n.name, ...(n.description ? { description: n.description } : {}), ...shaped };
}

type JsonObject = { type: "object"; properties: Record<string, unknown> };

/** The whole schema as JSON Schema. Custom fields sit under the organization's namespace, as in XDM. */
export function schemaJson(meta: SchemaMeta, fields: FieldNode[]) {
  const tenant: JsonObject = { type: "object", properties: {} };
  const placeCustom = (trail: string[], n: FieldNode) => {
    let at = tenant;
    for (const name of trail) {
      at.properties[name] ??= { type: "object", properties: {} };
      at = at.properties[name] as JsonObject;
    }
    at.properties[n.name] = fieldJson(n);
  };
  const standard = (list: FieldNode[], trail: string[]): Record<string, unknown> => {
    const props: Record<string, unknown> = {};
    for (const n of list) {
      if (!isLocked(n)) {
        placeCustom(trail, n);
        continue;
      }
      const json = fieldJson(n);
      if (n.kind === "object") {
        const inner = { type: "object", properties: standard(n.children ?? [], [...trail, n.name]) };
        props[n.name] = { ...json, ...(n.type === "Array" || n.isArray ? { items: inner } : inner) };
      } else props[n.name] = json;
    }
    return props;
  };
  const properties = standard(fields, []);
  if (Object.keys(tenant.properties).length) properties[TENANT] = tenant;
  return {
    title: meta.name,
    ...(meta.description ? { description: meta.description } : {}),
    "meta:class": meta.className,
    type: "object",
    properties,
  };
}

/* ------------------------------------------------------------- utilities */

/** Letters of the query in order, anywhere in the text ("dtm" finds "DateTime"). Prefix hits rank first. */
export function fuzzyFilter<T extends string>(options: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...options];
  const inOrder = (text: string) => {
    let i = 0;
    for (const ch of text.toLowerCase()) if (ch === q[i]) i++;
    return i === q.length;
  };
  return options
    .filter((o) => inOrder(o))
    .sort((a, b) => Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)));
}

/** "Loyalty tier" -> "loyaltyTier" */
export function toFieldName(displayName: string) {
  const words = displayName
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  // Acronyms become words ("ID" -> "Id"), so "Loyalty ID" -> "loyaltyId".
  const norm = words.map((w) => (w.length > 1 && w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w));
  const name = norm.map((w, i) => (i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w.charAt(0).toUpperCase() + w.slice(1))).join("");
  return /^[0-9]/.test(name) ? `_${name}` : name;
}

export interface Draft {
  displayName: string;
  fieldName: string;
  fieldNameEdited: boolean;
  description: string;
  typeInput: string;
  groupInput: string;
  isArray: boolean;
}

export const emptyDraft = (group: string): Draft => ({
  displayName: "",
  fieldName: "",
  fieldNameEdited: false,
  description: "",
  typeInput: "",
  groupInput: group,
  isArray: false,
});

export const MAX_TEXT = 200;

export const matchType = (input: string): DataType | undefined =>
  DATA_TYPES.find((t) => t.toLowerCase() === input.trim().toLowerCase());

export type DraftErrors = Partial<Record<"displayName" | "fieldName" | "type" | "group", string>>;

export function validateDraft(d: Draft, siblings: FieldNode[], groups: FieldGroup[]): DraftErrors {
  const e: DraftErrors = {};
  if (!d.displayName.trim()) e.displayName = "Enter a display name.";
  if (!d.fieldName.trim()) e.fieldName = "Enter a field name.";
  else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(d.fieldName))
    e.fieldName = "Use letters, numbers and underscores, starting with a letter or underscore.";
  else if (siblings.some((s) => s.name === d.fieldName)) e.fieldName = `There's already a "${d.fieldName}" field here.`;
  if (!matchType(d.typeInput)) e.type = d.typeInput.trim() ? "Choose a type from the list." : "Choose a data type.";
  const group = d.groupInput.trim();
  const g = matchGroup(groups, group);
  if (!group) e.group = "Choose a field group.";
  else if (g?.locked) e.group = `${g.label} is a standard field group, so it's locked. Choose a custom group or type a new name.`;
  else if (!g && !/^[A-Za-z][A-Za-z0-9 _-]{0,59}$/.test(group)) e.group = "Start with a letter. Use letters, numbers, spaces, hyphens or underscores.";
  return e;
}

export function formatDate(iso?: string) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
