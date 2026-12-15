import { X } from "lucide-react";
import { Fragment, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import type { SearchResult } from "../lib/tree";
import { SearchIcon } from "./icons";

interface Props {
  value: string;
  onChange: (value: string) => void;
  results: SearchResult[];
  /** Jump to a field: the tree reveals and selects it. */
  onPick: (id: string) => void;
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

/**
 * Search from the walkthrough: the tree filters as you type, and a popover lists the
 * matching fields with their full path, type and field group. Picking one jumps to it.
 */
export function SearchBox({ value, onChange, results, onPick }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const sections = [
    { title: "Standard fields", items: results.filter((r) => r.locked) },
    { title: "Custom fields", items: results.filter((r) => !r.locked) },
  ].filter((s) => s.items.length);
  const ordered = sections.flatMap((s) => s.items);
  const showList = open && value.trim().length > 0;

  const pick = (r: SearchResult) => {
    setOpen(false);
    setActive(-1);
    onPick(r.id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, ordered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Enter") {
      if (showList && ordered[active]) {
        e.preventDefault();
        pick(ordered[active]);
      } else setOpen(false);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (showList) setOpen(false);
      else if (value) onChange("");
    }
  };

  let index = -1;
  return (
    <div className="search">
      <div className="search-field">
        <SearchIcon className="search-icon" />
        <input
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search schema"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          placeholder="Search schema"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {value && (
          <button type="button" className="search-clear" aria-label="Clear search" onMouseDown={(e) => e.preventDefault()} onClick={() => onChange("")}>
            <X size={14} />
          </button>
        )}
      </div>
      {showList && (
        <div className="search-pop" role="listbox" id={listId} aria-label="Matching fields">
          {ordered.length === 0 ? (
            <div className="sp-empty" role="presentation">
              No fields match “{value.trim()}”
            </div>
          ) : (
            sections.map((s) => (
              <div key={s.title} role="group" aria-label={s.title}>
                <div className="sp-head" role="presentation">
                  {s.title}
                </div>
                {s.items.map((r) => {
                  index += 1;
                  const i = index;
                  return (
                    <Fragment key={r.id}>
                      <div
                        role="option"
                        id={`${listId}-${i}`}
                        aria-selected={i === active}
                        className={`sp-opt${i === active ? " active" : ""}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pick(r);
                        }}
                        onMouseEnter={() => setActive(i)}
                      >
                        <span className="sp-main">
                          <span className="sp-path">{highlight(r.path, value)}</span>
                          <span className="sp-pipe" aria-hidden="true">|</span>
                          <span className="sp-type">{r.type}</span>
                        </span>
                        <span className="sp-meta">Field group: {r.group}</span>
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
