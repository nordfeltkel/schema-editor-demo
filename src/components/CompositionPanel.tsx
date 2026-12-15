import { Fragment, useId, useState, type ReactNode } from "react";
import { IDENTITIES, RELATIONSHIPS, REQUIRED_FIELDS, type FieldGroup } from "../data/schema";
import { LockIcon, RemoveCircleIcon, SectionChevron } from "./icons";

interface Props {
  groups: FieldGroup[];
  /** Checked groups. None checked means every field shows. */
  filters: Set<string>;
  /** The group of the selected field (or the field being added), highlighted in the list. */
  highlightGroup?: string;
  onToggleFilter: (id: string, on: boolean) => void;
  onClearFilters: () => void;
  onNotInDemo: (message: string) => void;
}

const Lock = () => <LockIcon shackle="#8E8E8E" />;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <section className="comp-sec">
      <h3 className="sec-h">
        <button type="button" className="sec-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <SectionChevron />
          {title}
        </button>
      </h3>
      <div id={id} className="sec-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

export function CompositionPanel({ groups, filters, highlightGroup, onToggleFilter, onClearFilters, onNotInDemo }: Props) {
  const helpId = useId();
  const cls = groups.find((g) => g.isClass)!;
  const fieldGroups = groups.filter((g) => !g.isClass);

  const filterRow = (g: FieldGroup, label: ReactNode) => (
    <label className={`comp-row${highlightGroup === g.id ? " hl" : ""}`}>
      <input type="checkbox" className="cb" checked={filters.has(g.id)} aria-describedby={helpId} onChange={(e) => onToggleFilter(g.id, e.target.checked)} />
      <span className="lock-slot">{g.locked && <Lock />}</span>
      <span className="txt">
        {label}
        {g.locked && <span className="sr-only"> (locked)</span>}
      </span>
    </label>
  );

  return (
    <div className="composition">
      <p id={helpId} className="sr-only">
        Check field groups to show only their fields in the schema.
      </p>
      <button type="button" className="clear-btn" disabled={filters.size === 0} onClick={onClearFilters}>
        <RemoveCircleIcon />
        Clear all filter selections
      </button>
      <div className="comp-class">{filterRow(cls, <>Class:&nbsp; {cls.label}</>)}</div>
      <Section title={`Field groups (${fieldGroups.length})`}>
        {fieldGroups.map((g) => (
          <Fragment key={g.id}>
            {filterRow(g, g.label)}
            {IDENTITIES.filter((i) => i.group === g.id).map((i) => (
              <div key={i.label} className="comp-row ident">
                <span className="txt">
                  {i.label}: {i.value}
                </span>
              </div>
            ))}
          </Fragment>
        ))}
      </Section>
      <Section title={`Relationships (${RELATIONSHIPS.length})`}>
        {RELATIONSHIPS.map((r) => (
          <div key={r} className="comp-row plain">
            <span className="lock-slot">
              <Lock />
            </span>
            <span className="txt">{r}</span>
          </div>
        ))}
      </Section>
      <Section title={`Required fields (${REQUIRED_FIELDS.total})`}>
        {REQUIRED_FIELDS.sample.map((f) => (
          <div key={f} className="comp-row plain" title={f}>
            <span className="lock-slot">
              <Lock />
            </span>
            <span className="txt">{f}</span>
          </div>
        ))}
        <div className="view-all">
          <button type="button" className="link-btn" onClick={() => onNotInDemo("The full list of required fields isn't part of this demo.")}>
            View all
          </button>
        </div>
      </Section>
      <Section title="Archived fields (0)">
        <div className="comp-row none">None</div>
      </Section>
    </div>
  );
}
