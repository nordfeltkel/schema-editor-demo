import { useEffect, useMemo, useRef, useState } from "react";
import { createGuide, type Guide } from "./guide/guide";
import "./guide/guide.css";
import { ITEMS, TOPICS } from "./guide-data";
import { CompositionPanel } from "./components/CompositionPanel";
import { CollapseIcon, ExpandIcon, FilterIcon, FilterSolidIcon, AddCircleSolidIcon, BreadcrumbChevron, UnionSchemaIcon } from "./components/icons";
import { AddFieldForm, FieldProperties, ProfileSwitch, SchemaProperties } from "./components/PropertiesPanel";
import { SchemaTree } from "./components/SchemaTree";
import { SearchBox } from "./components/SearchBox";
import { Sheet } from "./components/Sheet";
import { CURRENT_USER, FIELD_GROUPS, INITIAL_FIELDS, INITIAL_META, type FieldGroup, type FieldNode, type SchemaMeta } from "./data/schema";
import { useMediaQuery } from "./lib/hooks";
import {
  ROOT_ID,
  ancestorsOf,
  childrenOf,
  emptyDraft,
  fieldJson,
  filterTree,
  findNode,
  insertNode,
  isLocked,
  matchGroup,
  matchType,
  objectIds,
  parentOf,
  removeNode,
  schemaJson,
  searchFields,
  unlockedGroups,
  updateNode,
  validateDraft,
  type Draft,
} from "./lib/tree";

const now = () => new Date().toISOString();

/** Clipboard with a fallback for pages where the async API is blocked (some embeds). */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

interface Adding {
  parentId: string;
  draft: Draft;
  attempts: number;
  openedAt: string;
}

export default function App() {
  const mobile = useMediaQuery("(max-width: 899px)");
  const phone = useMediaQuery("(max-width: 599px)");

  // Saved snapshot (what Save keeps and Cancel goes back to) and the working copy.
  const [saved, setSaved] = useState({ fields: INITIAL_FIELDS, meta: INITIAL_META, groups: FIELD_GROUPS });
  const [fields, setFields] = useState<FieldNode[]>(INITIAL_FIELDS);
  const [meta, setMeta] = useState<SchemaMeta>(INITIAL_META);
  const [groups, setGroups] = useState<FieldGroup[]>(FIELD_GROUPS);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState(ROOT_ID);
  const [focusSignal, setFocusSignal] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<Adding | null>(null);

  const [showLeft, setShowLeft] = useState(true);
  const [sheet, setSheet] = useState<null | "composition" | "properties">(null);
  const [toast, setToast] = useState<{ id: number; text: string; undo?: () => void } | null>(null);

  const say = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 3200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!mobile) setSheet(null);
  }, [mobile]);

  // "Ask about this" guide: suggestions follow what the person is doing.
  const guide = useRef<Guide | null>(null);
  useEffect(() => {
    const g = createGuide({ page: "schema-editor-demo", title: "Schema Editor", items: ITEMS, topics: TOPICS, topic: "app", email: "nordfeltkel@gmail.com" });
    guide.current = g;
    return () => g.destroy();
  }, []);
  useEffect(() => guide.current?.setTopic(adding ? "add" : selectedId ? "field" : "app"), [adding, selectedId]);

  const dirty = fields !== saved.fields || meta !== saved.meta || groups !== saved.groups;
  const allGroupIds = useMemo(() => new Set(groups.map((g) => g.id)), [groups]);
  const visibleGroups = filters.size ? filters : allGroupIds;
  const filtered = useMemo(() => filterTree(fields, visibleGroups, query), [fields, visibleGroups, query]);
  const results = useMemo(() => searchFields(fields, query, visibleGroups), [fields, query, visibleGroups]);
  const open = useMemo(() => (query.trim() ? new Set([...expanded, ...filtered.reveal]) : expanded), [expanded, filtered.reveal, query]);
  const selected = selectedId ? findNode(fields, selectedId) : undefined;
  const expandable = useMemo(() => objectIds(fields, true), [fields]);
  const allCollapsed = expanded.size === 0;
  const allExpanded = expandable.length > 0 && expandable.every((id) => expanded.has(id));
  const defaultGroup = unlockedGroups(groups)[0]?.label ?? "";

  /* ------------------------------------------------------------ actions */
  const select = (id: string | null) => {
    setAdding(null);
    setSelectedId(id);
    if (id) setExpanded((s) => new Set([...s, ...ancestorsOf(id)]));
    if (mobile) setSheet("properties");
  };

  const toggle = (id: string, to?: boolean) =>
    setExpanded((s) => {
      const n = new Set(s);
      const shouldOpen = to ?? !n.has(id);
      if (shouldOpen) n.add(id);
      else n.delete(id);
      return n;
    });

  const startAdd = (parentId: string) => {
    // New fields go in a custom group: the parent's, when it has one, otherwise the schema's first custom group.
    const parent = parentId === ROOT_ID ? undefined : findNode(fields, parentId);
    const group = parent && !isLocked(parent) ? parent.fieldGroup : defaultGroup;
    setAdding({ parentId, draft: emptyDraft(group), attempts: 0, openedAt: now() });
    setSelectedId(null);
    if (parentId !== ROOT_ID) setExpanded((s) => new Set([...s, ...ancestorsOf(parentId), parentId]));
    if (mobile) setSheet("properties");
  };

  const cancelAdd = () => {
    if (!adding) return;
    const parent = adding.parentId;
    setAdding(null);
    setSelectedId(parent === ROOT_ID ? null : parent);
    if (mobile) setSheet(null);
  };

  const submitAdd = () => {
    if (!adding) return;
    const { parentId, draft } = adding;
    const errors = validateDraft(draft, childrenOf(fields, parentId), groups);
    if (Object.keys(errors).length) {
      setAdding({ ...adding, attempts: adding.attempts + 1 });
      say("Check the highlighted fields.");
      return;
    }
    const type = matchType(draft.typeInput)!;
    const existing = matchGroup(groups, draft.groupInput);
    const group: FieldGroup = existing ?? { id: draft.groupInput.trim(), label: draft.groupInput.trim(), locked: false };
    if (!existing) setGroups((g) => [...g, group]);
    const id = parentId === ROOT_ID ? draft.fieldName : `${parentId}/${draft.fieldName}`;
    const stamp = now();
    const node: FieldNode = {
      id,
      name: draft.fieldName,
      displayName: draft.displayName.trim(),
      description: draft.description.trim() || undefined,
      type,
      kind: type === "Object" ? "object" : "scalar",
      fieldGroup: group.id,
      isArray: draft.isArray,
      owner: CURRENT_USER,
      created: stamp,
      modified: stamp,
      isNew: true,
      ...(type === "Object" ? { children: [] } : {}),
    };
    setFields((f) => insertNode(f, parentId, node));
    setMeta((m) => ({ ...m, modified: stamp }));
    // Keep the new field visible if the tree is filtered to other groups.
    if (filters.size && !filters.has(group.id)) setFilters((f) => new Set([...f, group.id]));
    setAdding(null);
    setSelectedId(id);
    setFocusedId(id);
    if (mobile) setSheet(null);
    say(`Added ${draft.fieldName}${existing ? "" : ` and created the ${group.label} field group`}.`);
  };

  const removeField = (id: string) => {
    const node = findNode(fields, id);
    if (!node) return;
    const parentId = parentOf(id);
    const index = childrenOf(fields, parentId).findIndex((n) => n.id === id);
    setFields((f) => removeNode(f, id));
    setMeta((m) => ({ ...m, modified: now() }));
    setAdding(null);
    setSelectedId(parentId === ROOT_ID ? null : parentId);
    setFocusedId(parentId);
    setFocusSignal((s) => s + 1);
    if (mobile) setSheet(null);
    say(`Removed ${node.name}.`, () => {
      setFields((f) => insertNode(f, parentId, node, index));
      setSelectedId(id);
      setFocusedId(id);
      setToast(null);
    });
  };

  const updateField = (id: string, patch: Partial<FieldNode>) => {
    const stamp = now();
    setFields((f) => updateNode(f, id, { ...patch, modified: stamp }));
    setMeta((m) => ({ ...m, modified: stamp }));
  };

  const updateMeta = (patch: Partial<SchemaMeta>) => setMeta((m) => ({ ...m, ...patch, modified: now() }));

  const save = () => {
    if (!meta.name.trim()) {
      select(null);
      say("Add a schema name before saving.");
      return;
    }
    if (!dirty) return say("Everything's already saved.");
    setSaved({ fields, meta, groups });
    say("Saved. This demo keeps changes until you reload the page.");
  };

  const discard = () => {
    if (!dirty && !adding) return say("Nothing to discard.");
    setFields(saved.fields);
    setMeta(saved.meta);
    setGroups(saved.groups);
    setFilters((f) => new Set([...f].filter((g) => saved.groups.some((s) => s.id === g))));
    setAdding(null);
    setSelectedId(null);
    setFocusedId(ROOT_ID);
    say("Changes discarded.");
  };

  const copyPath = async (path: string) => say((await copyText(path)) ? "Path copied." : `Path: ${path}`);

  const copyJson = async (id: string | null) => {
    const node = id ? findNode(fields, id) : undefined;
    const json = node ? { [node.name]: fieldJson(node) } : schemaJson(meta, fields);
    const ok = await copyText(JSON.stringify(json, null, 2));
    say(ok ? (node ? `JSON for ${node.name} copied.` : "Schema JSON copied.") : "Your browser blocked copying. Try again from a regular tab.");
  };

  const pickResult = (id: string) => {
    setQuery("");
    select(id);
    setFocusedId(id);
    if (!mobile) setFocusSignal((s) => s + 1);
  };

  const toggleFilter = (id: string, on: boolean) =>
    setFilters((f) => {
      const n = new Set(f);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const notInDemo = (text: string) => say(text);

  /* -------------------------------------------------------------- panels */
  const highlightGroup = adding ? matchGroup(groups, adding.draft.groupInput)?.id : selected?.fieldGroup;
  const composition = (
    <CompositionPanel
      groups={groups}
      filters={filters}
      highlightGroup={highlightGroup}
      onToggleFilter={toggleFilter}
      onClearFilters={() => setFilters(new Set())}
      onNotInDemo={notInDemo}
    />
  );

  const parentLabel = adding ? (adding.parentId === ROOT_ID ? meta.name : adding.parentId.split("/").pop()!) : "";
  const propertiesTitle = adding || selected ? "Field properties" : "Schema properties";
  const properties = adding ? (
    <AddFieldForm
      draft={adding.draft}
      parentId={adding.parentId}
      parentLabel={parentLabel}
      groups={groups}
      errors={validateDraft(adding.draft, childrenOf(fields, adding.parentId), groups)}
      attempts={adding.attempts}
      openedAt={adding.openedAt}
      onChange={(patch) => setAdding((a) => (a ? { ...a, draft: { ...a.draft, ...patch } } : a))}
      onSubmit={submitAdd}
      onCancel={cancelAdd}
      onCopy={copyPath}
      onNotInDemo={notInDemo}
      hideTitle={mobile}
    />
  ) : selected ? (
    <FieldProperties
      key={selected.id}
      node={selected}
      onUpdate={(p) => updateField(selected.id, p)}
      onCopy={copyPath}
      onAddField={() => startAdd(selected.id)}
      onCopyJson={() => copyJson(selected.id)}
      onRemove={() => removeField(selected.id)}
      hideTitle={mobile}
    />
  ) : (
    <SchemaProperties
      meta={meta}
      onChange={updateMeta}
      onAddField={() => startAdd(ROOT_ID)}
      onCopyJson={() => copyJson(null)}
      showProfileSwitch={phone}
      hideTitle={mobile}
    />
  );

  const ghost = adding
    ? { parentId: adding.parentId, name: adding.draft.fieldName, type: matchType(adding.draft.typeInput) ?? adding.draft.typeInput }
    : null;

  const filterActive = mobile ? filters.size > 0 : showLeft;

  return (
    <div className={`app${showLeft && !mobile ? "" : " no-left"}`}>
      <header className="topbar">
        <nav aria-label="Breadcrumb" className="crumbs">
          <ol>
            <li className="crumb-root">
              <span className="crumb">Schemas</span>
              <BreadcrumbChevron className="crumb-sep" />
            </li>
            <li className="crumb-cur">
              <span className="crumb current" aria-current="page">
                {meta.name || "Untitled schema"}
              </span>
            </li>
          </ol>
        </nav>
        <div className="top-actions">
          {!phone && (
            <>
              <ProfileSwitch checked={meta.enabledForProfile} onChange={(enabledForProfile) => updateMeta({ enabledForProfile })} />
              <span className="top-divider" aria-hidden="true" />
            </>
          )}
          <div className="top-btns">
            <button type="button" className="btn secondary" onClick={discard}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={save}>
              Save
            </button>
          </div>
        </div>
      </header>

      {!mobile && showLeft && (
        <aside className="left" aria-label="Composition">
          {composition}
        </aside>
      )}

      <main className="center">
        <div className="toolbar">
          <button
            type="button"
            className={`tool filter${filterActive ? " on" : ""}`}
            aria-label="Composition and filters"
            aria-pressed={mobile ? undefined : showLeft}
            aria-haspopup={mobile ? "dialog" : undefined}
            onClick={() => (mobile ? setSheet("composition") : setShowLeft((v) => !v))}
          >
            {mobile ? <FilterIcon /> : <FilterSolidIcon />}
          </button>
          <SearchBox value={query} onChange={setQuery} results={results} onPick={pickResult} />
          <button
            type="button"
            className={`tool${allCollapsed ? " on" : ""}`}
            aria-label="Collapse all"
            aria-pressed={allCollapsed}
            data-tip="Collapse all"
            onClick={() => setExpanded(new Set())}
          >
            <CollapseIcon />
          </button>
          <button
            type="button"
            className={`tool${allExpanded ? " on" : ""}`}
            aria-label="Expand all"
            aria-pressed={allExpanded}
            data-tip="Expand all"
            onClick={() => setExpanded(new Set(objectIds(fields)))}
          >
            <ExpandIcon />
          </button>
          {!mobile && (
            <div className="toolbar-end">
              <button type="button" className="action-btn" aria-label="Add field groups" onClick={() => notInDemo("Adding field groups isn't part of this demo. Type a new group name when you add a field to create one.")}>
                <AddCircleSolidIcon />
                <span className="ab-label">Field groups</span>
              </button>
              <button type="button" className="action-btn" aria-label="Union schema" onClick={() => notInDemo("The union schema view isn't part of this demo.")}>
                <UnionSchemaIcon />
                <span className="ab-label">Union schema</span>
              </button>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {query.trim() ? `${filtered.matches.size} field${filtered.matches.size === 1 ? "" : "s"} match ${query.trim()}` : ""}
          {filters.size ? ` Showing fields from ${filters.size} field group${filters.size === 1 ? "" : "s"}.` : ""}
        </p>
        <div className="tree-wrap">
          {filtered.nodes.length === 0 ? (
            <div className="empty">
              <p>No fields match{query.trim() ? ` “${query.trim()}”` : " the selected field groups"}.</p>
              <button
                type="button"
                className="btn secondary wide"
                onClick={() => {
                  setQuery("");
                  setFilters(new Set());
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <SchemaTree
              nodes={filtered.nodes}
              rootLabel={meta.name || "Untitled schema"}
              open={open}
              selectedId={selectedId}
              focusedId={focusedId}
              focusSignal={focusSignal}
              ghost={ghost}
              query={query}
              onFocusChange={setFocusedId}
              onToggle={toggle}
              onSelect={select}
              onAdd={startAdd}
              onCopyJson={copyJson}
              onRemove={removeField}
            />
          )}
        </div>
      </main>

      {!mobile && (
        <aside className="right" aria-label={propertiesTitle}>
          {properties}
        </aside>
      )}

      {mobile && (
        <>
          <Sheet open={sheet === "composition"} title="Composition" onClose={() => setSheet(null)}>
            {composition}
          </Sheet>
          <Sheet
            open={sheet === "properties"}
            title={propertiesTitle}
            onClose={() => {
              setSheet(null);
              if (adding) cancelAdd();
            }}
          >
            {properties}
          </Sheet>
        </>
      )}

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.undo && (
              <button type="button" className="toast-undo" onClick={toast.undo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
