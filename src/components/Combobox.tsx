import { useId, useRef, useState, type KeyboardEvent } from "react";
import { fuzzyFilter } from "../lib/tree";
import { ComboChevron } from "./icons";

interface Props {
  id: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  /** Accessible name of the list, e.g. "Data types". */
  listLabel: string;
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
  /** When set, a typed value that isn't in the list can be kept as a new entry ("Create field group …"). */
  createLabel?: (value: string) => string;
}

/** Type-ahead picker: letters can appear anywhere in order ("dtm" finds DateTime). */
export function Combobox({ id, value, options, onChange, listLabel, invalid, describedBy, placeholder = "Type or select option…", createLabel }: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = value.trim();
  const exact = options.some((o) => o.toLowerCase() === typed.toLowerCase());
  const matches = exact ? [...options] : fuzzyFilter(options, value);
  const offerCreate = !!createLabel && typed.length > 0 && !exact;
  const items = [...matches, ...(offerCreate ? [typed] : [])];

  const choose = (o: string) => {
    onChange(o);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open && items[active] !== undefined) {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="combo">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && items[active] !== undefined ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <button
        type="button"
        className="combo-btn"
        tabIndex={-1}
        aria-label={`Show ${listLabel.toLowerCase()}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpen((o) => !o);
          setActive(0);
          inputRef.current?.focus();
        }}
      >
        <ComboChevron />
      </button>
      {open && (
        <ul className="combo-list" role="listbox" id={listId} aria-label={listLabel}>
          {items.length ? (
            items.map((o, i) => {
              const isCreate = offerCreate && i === items.length - 1;
              return (
                <li
                  key={`${isCreate ? "create:" : ""}${o}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`${i === active ? "active" : ""}${isCreate ? " create" : ""}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(o);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  {isCreate ? createLabel!(o) : o}
                </li>
              );
            })
          ) : (
            <li className="combo-empty" role="option" aria-selected={false} aria-disabled="true">
              No matches
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
