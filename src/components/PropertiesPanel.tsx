import { Fragment, useEffect, useLayoutEffect, useRef, type MutableRefObject, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";
import { CURRENT_USER, DATA_TYPES, type FieldGroup, type FieldNode, type SchemaMeta } from "../data/schema";
import {
  MAX_TEXT,
  fieldPath,
  formatDate,
  isLocked,
  matchGroup,
  segments,
  toFieldName,
  unlockedGroups,
  type Draft,
  type DraftErrors,
} from "../lib/tree";
import { Combobox } from "./Combobox";
import { AddCircleSolidIcon, AsteriskIcon, BracesIcon, CopyIcon, InfoIcon, RemoveCircleIcon, SearchSolidIcon, SwitchGraphic } from "./icons";

/* ------------------------------------------------------------- pieces */

export function ProfileSwitch({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="profile-switch" onClick={() => onChange(!checked)}>
      <SwitchGraphic on={checked} />
      <span>Enable for Profile</span>
    </button>
  );
}

function PanelHead({ title, hideTitle, children }: { title: string; hideTitle?: boolean; children?: ReactNode }) {
  if (hideTitle && !children) return null;
  return (
    <div className="panel-head">
      {!hideTitle && <h2>{title}</h2>}
      {children}
    </div>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="panel-actions">{children}</div>
      <hr className="panel-divider" />
    </>
  );
}

function Action({ icon, label, onClick, disabled }: { icon: ReactNode; label: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="quiet-action" onClick={onClick} disabled={disabled}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Fld({ id, label, required, count, error, children }: {
  id: string;
  label: string;
  required?: boolean;
  /** Current length; the label shows how many characters are left. */
  count?: number;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={`fld${error ? " has-error" : ""}`}>
      <div className="fld-label">
        <label htmlFor={id}>
          {label}
          {required && (
            <>
              <AsteriskIcon />
              <span className="sr-only"> (required)</span>
            </>
          )}
        </label>
        {count !== undefined && (
          <span className="count" aria-hidden="true">
            {MAX_TEXT - count}
          </span>
        )}
      </div>
      {children}
      {error && (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** One-line text that wraps and grows, like the spec's display name box. Enter doesn't add a line. */
function AutoGrow({ inputRef, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string; inputRef?: Ref<HTMLTextAreaElement> }) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = own.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return (
    <textarea
      rows={1}
      {...props}
      ref={(el) => {
        own.current = el;
        if (typeof inputRef === "function") inputRef(el);
        else if (inputRef) (inputRef as MutableRefObject<HTMLTextAreaElement | null>).current = el;
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
        props.onKeyDown?.(e);
      }}
    />
  );
}

function Fact({ label, children, valueClass }: { label: ReactNode; children: ReactNode; valueClass?: string }) {
  return (
    <dl className="fact">
      <dt>{label}</dt>
      <dd className={valueClass}>{children}</dd>
    </dl>
  );
}

function PathFact({ path, preview, onCopy }: { path: string; preview?: boolean; onCopy: (path: string) => void }) {
  return (
    <dl className="fact path">
      <dt>
        <span>Path</span>
        <button type="button" className="copy-btn" aria-label="Copy path" onClick={() => onCopy(path)}>
          <CopyIcon />
        </button>
      </dt>
      <dd className={preview ? "preview" : undefined}>
        {/* Let long paths wrap after a dot rather than mid-word. */}
        {path.split(".").map((part, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <>
                .<wbr />
              </>
            )}
            {part}
          </Fragment>
        ))}
      </dd>
    </dl>
  );
}

function ArrayCheck({ checked, onChange }: { checked: boolean; onChange?: (on: boolean) => void }) {
  return (
    <label className="array-check">
      <input type="checkbox" className="cb" checked={checked} disabled={!onChange} onChange={(e) => onChange?.(e.target.checked)} />
      Array
    </label>
  );
}

function AdvancedSearch({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="adv" onClick={onClick}>
      <SearchSolidIcon />
      Advanced search
    </button>
  );
}

/* ---------------------------------------------------------------- schema */

export function SchemaProperties({ meta, onChange, onAddField, onCopyJson, showProfileSwitch, hideTitle }: {
  meta: SchemaMeta;
  onChange: (patch: Partial<SchemaMeta>) => void;
  onAddField: () => void;
  onCopyJson: () => void;
  /** On phones the switch moves here from the header. */
  showProfileSwitch?: boolean;
  hideTitle?: boolean;
}) {
  const nameError = meta.name.trim() ? undefined : "Enter a schema name.";
  return (
    <>
      <PanelHead title="Schema properties" hideTitle={hideTitle} />
      <Actions>
        <Action icon={<AddCircleSolidIcon />} label="Add field" onClick={onAddField} />
        <Action icon={<BracesIcon />} label="Copy JSON" onClick={onCopyJson} />
      </Actions>
      <div className="props">
        <Fld id="schema-name" label="Schema name" required error={nameError}>
          <input
            id="schema-name"
            type="text"
            value={meta.name}
            maxLength={MAX_TEXT}
            placeholder="Type here..."
            aria-invalid={!!nameError || undefined}
            aria-describedby={nameError ? "schema-name-error" : undefined}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </Fld>
        <Fld id="schema-desc" label="Description" count={meta.description.length}>
          <input id="schema-desc" type="text" value={meta.description} maxLength={MAX_TEXT} placeholder="Type Description Here" onChange={(e) => onChange({ description: e.target.value })} />
        </Fld>
        {showProfileSwitch && <ProfileSwitch checked={meta.enabledForProfile} onChange={(enabledForProfile) => onChange({ enabledForProfile })} />}
        <Fact label="Class">{meta.className}</Fact>
        <Fact label="Owner">{meta.owner}</Fact>
        <Fact label="Created">{formatDate(meta.created)}</Fact>
        <Fact label="Last modified">{formatDate(meta.modified)}</Fact>
        <Fact
          label={
            <>
              Associated Dataset
              <span className="info" title="Datasets that use this schema">
                <InfoIcon />
              </span>
            </>
          }
        >
          {meta.datasets}
        </Fact>
      </div>
    </>
  );
}

/* ----------------------------------------------------------------- field */

export function FieldProperties({ node, onUpdate, onCopy, onAddField, onCopyJson, onRemove, hideTitle }: {
  node: FieldNode;
  onUpdate: (patch: Partial<FieldNode>) => void;
  onCopy: (path: string) => void;
  onAddField: () => void;
  onCopyJson: () => void;
  onRemove: () => void;
  hideTitle?: boolean;
}) {
  const locked = isLocked(node);
  const display = node.displayName ?? node.name;
  const description = node.description ?? "";
  return (
    <>
      <PanelHead title="Field properties" hideTitle={hideTitle} />
      <Actions>
        {node.kind === "object" && <Action icon={<AddCircleSolidIcon />} label="Add field" onClick={onAddField} />}
        <Action icon={<BracesIcon />} label="Copy JSON snippet" onClick={onCopyJson} />
        <Action icon={<RemoveCircleIcon />} label="Remove field" onClick={onRemove} />
      </Actions>
      <div className="props">
        {/* The display name can always be changed, even on a locked field: it's a label, not part of the data. */}
        <Fld id="field-display" label="Display name" required count={display.length}>
          <AutoGrow
            id="field-display"
            value={display}
            maxLength={MAX_TEXT}
            onChange={(e) => onUpdate({ displayName: e.target.value })}
            onBlur={() => !display.trim() && onUpdate({ displayName: undefined })}
          />
        </Fld>
        <Fact label="Field name">{node.name}</Fact>
        {locked ? (
          <Fact label="Description">{description || "-"}</Fact>
        ) : (
          <Fld id="field-desc" label="Description" count={description.length}>
            <input id="field-desc" type="text" value={description} maxLength={MAX_TEXT} placeholder="Type Description Here" onChange={(e) => onUpdate({ description: e.target.value })} />
          </Fld>
        )}
        <Fact label="Data type">{node.type}</Fact>
        <Fact label="Assigned field group">{node.fieldGroup}</Fact>
        <PathFact path={fieldPath(node.id, node.fieldGroup)} onCopy={onCopy} />
        <ArrayCheck checked={!!node.isArray || node.type === "Array"} />
        <Fact label="Owner">{node.owner ?? CURRENT_USER}</Fact>
        <Fact label="Created">{formatDate(node.created)}</Fact>
        <Fact label="Last modified">{formatDate(node.modified)}</Fact>
      </div>
    </>
  );
}

/* ------------------------------------------------------------- add field */

export function AddFieldForm({ draft, parentId, parentLabel, groups, errors, attempts, openedAt, onChange, onSubmit, onCancel, onCopy, onNotInDemo, hideTitle }: {
  draft: Draft;
  parentId: string;
  parentLabel: string;
  groups: FieldGroup[];
  errors: DraftErrors;
  /** Failed submits so far: errors show after the first, and focus moves to the first problem each time. */
  attempts: number;
  openedAt: string;
  onChange: (patch: Partial<Draft>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onCopy: (path: string) => void;
  onNotInDemo: (message: string) => void;
  hideTitle?: boolean;
}) {
  const firstRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    firstRef.current?.focus();
  }, [parentId]);
  useEffect(() => {
    if (attempts > 0) formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [attempts]);

  const err = (k: keyof DraftErrors) => (attempts > 0 ? errors[k] : undefined);
  const complete = Object.keys(errors).length === 0;
  const group = matchGroup(groups, draft.groupInput);
  const path = fieldPath([...segments(parentId), draft.fieldName || "fieldName"].join("/"), group?.id ?? "");
  const advanced = () => onNotInDemo("Advanced search isn't part of this demo.");
  const describe = (k: keyof DraftErrors) => (err(k) ? `new-${k === "displayName" ? "display" : k === "fieldName" ? "name" : k}-error` : undefined);

  return (
    <form
      ref={formRef}
      className="add-form"
      noValidate
      aria-label={`Add a field to ${parentLabel}`}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
      <PanelHead title="Field properties" hideTitle={hideTitle}>
        <button type="submit" className="add-btn" aria-disabled={!complete || undefined}>
          Add field
        </button>
      </PanelHead>
      <Actions>
        <Action icon={<BracesIcon />} label="Copy JSON snippet" disabled />
        <Action icon={<RemoveCircleIcon />} label="Remove field" onClick={onCancel} />
      </Actions>
      <div className="props">
        <Fld id="new-display" label="Display name" required count={draft.displayName.length} error={err("displayName")}>
          <AutoGrow
            inputRef={firstRef}
            data-autofocus
            id="new-display"
            maxLength={MAX_TEXT}
            placeholder="Type display name here"
            value={draft.displayName}
            aria-invalid={!!err("displayName") || undefined}
            aria-describedby={describe("displayName")}
            onChange={(e) => {
              const displayName = e.target.value;
              onChange(draft.fieldNameEdited ? { displayName } : { displayName, fieldName: toFieldName(displayName) });
            }}
          />
        </Fld>
        <Fld id="new-name" label="Field name" required count={draft.fieldName.length} error={err("fieldName")}>
          <input
            id="new-name"
            type="text"
            maxLength={MAX_TEXT}
            placeholder="Type field name here"
            spellCheck={false}
            value={draft.fieldName}
            aria-invalid={!!err("fieldName") || undefined}
            aria-describedby={describe("fieldName")}
            onChange={(e) => onChange({ fieldName: e.target.value, fieldNameEdited: true })}
          />
        </Fld>
        <Fld id="new-desc" label="Description" count={draft.description.length}>
          <input id="new-desc" type="text" maxLength={MAX_TEXT} placeholder="Type Description Here" value={draft.description} onChange={(e) => onChange({ description: e.target.value })} />
        </Fld>
        <Fld id="new-type" label="Data type" required error={err("type")}>
          <Combobox
            id="new-type"
            value={draft.typeInput}
            options={DATA_TYPES}
            listLabel="Data types"
            invalid={!!err("type")}
            describedBy={describe("type")}
            onChange={(typeInput) => onChange({ typeInput })}
          />
          <AdvancedSearch onClick={advanced} />
        </Fld>
        <Fld id="new-group" label="Assign field group" required error={err("group")}>
          <Combobox
            id="new-group"
            value={draft.groupInput}
            options={unlockedGroups(groups).map((g) => g.label)}
            listLabel="Field groups"
            placeholder="Select or create a field group…"
            invalid={!!err("group")}
            describedBy={describe("group")}
            createLabel={(v) => `Create field group “${v}”`}
            onChange={(groupInput) => onChange({ groupInput })}
          />
          <AdvancedSearch onClick={advanced} />
        </Fld>
        <PathFact path={path} preview onCopy={onCopy} />
        <ArrayCheck checked={draft.isArray} onChange={(isArray) => onChange({ isArray })} />
        <Fact label="Owner">{CURRENT_USER}</Fact>
        <Fact label="Created">{formatDate(openedAt)}</Fact>
        <Fact label="Last modified">{formatDate(openedAt)}</Fact>
      </div>
    </form>
  );
}
