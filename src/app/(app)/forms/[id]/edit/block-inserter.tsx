"use client";

import { useEffect, useRef, useState } from "react";
import { FIELD_META, FIELD_TYPE_KEYS, type FieldType } from "@/lib/fields";

export function filterTypes(query: string): FieldType[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...FIELD_TYPE_KEYS];
  return FIELD_TYPE_KEYS.filter((t) => {
    const m = FIELD_META[t];
    return `${m.label} ${m.keywords} ${m.group}`.toLowerCase().includes(q);
  });
}

/** Keyboard handling shared by the "/" inserter and the per-block "+" picker. */
function useTypeMenu(query: string, onPick: (t: FieldType) => void, onClose: () => void) {
  const items = filterTypes(query);
  const [active, setActive] = useState(0);
  const safeActive = Math.min(active, Math.max(items.length - 1, 0));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((safeActive + 1) % Math.max(items.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((safeActive - 1 + items.length) % Math.max(items.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[safeActive]) onPick(items[safeActive]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };
  return { items, active: safeActive, setActive, onKeyDown };
}

function TypeList(props: {
  items: FieldType[];
  active: number;
  onHover: (i: number) => void;
  onPick: (t: FieldType) => void;
}) {
  if (props.items.length === 0) return <p className="px-3 py-2 text-sm text-neutral-500">No matching blocks</p>;
  return (
    <ul role="listbox" className="max-h-80 overflow-y-auto">
      {props.items.map((t, i) => {
        const m = FIELD_META[t];
        const prev = i > 0 ? FIELD_META[props.items[i - 1]].group : null;
        const header = m.group !== prev ? m.group : null;
        return (
          <li key={t}>
            {header && <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">{header}</div>}
            <button
              type="button"
              role="option"
              aria-selected={i === props.active}
              onMouseEnter={() => props.onHover(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => props.onPick(t)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm ${
                i === props.active ? "bg-neutral-100" : ""
              }`}
            >
              <span className="grid size-6 place-items-center rounded border border-neutral-200 bg-white text-xs">{m.icon}</span>
              {m.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const menuCls = "absolute left-0 z-30 mt-1 w-64 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl";

/** Bottom-of-form line: type "/" (like Tally / Notion) or click "+" to add a question. */
export function BlockInserter({ onInsert, emptyForm }: { onInsert: (t: FieldType) => void; emptyForm: boolean }) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const open = value.startsWith("/");
  const close = () => setValue("");
  const pick = (t: FieldType) => {
    onInsert(t);
    close();
  };
  const menu = useTypeMenu(value.slice(1), pick, close);

  return (
    <div className="relative">
      <div className="group flex items-center gap-2 rounded-lg px-1 py-1.5">
        <button
          type="button"
          aria-label="Add block"
          onClick={() => {
            setValue("/");
            inputRef.current?.focus();
          }}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
        >
          +
        </button>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (open) menu.onKeyDown(e);
          }}
          onBlur={close}
          placeholder={emptyForm ? "Type '/' to add your first question" : "Type '/' to insert a block"}
          className="flex-1 bg-transparent py-1 text-[15px] outline-none placeholder:text-neutral-400"
        />
      </div>
      {open && (
        <div className={menuCls}>
          <TypeList items={menu.items} active={menu.active} onHover={menu.setActive} onPick={pick} />
        </div>
      )}
    </div>
  );
}

/** Popover picker with its own search box, used by the "+" button on each block. */
export function TypePickerPopover({ onPick, onClose }: { onPick: (t: FieldType) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const menu = useTypeMenu(query, onPick, onClose);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  return (
    <div ref={ref} className={menuCls}>
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={menu.onKeyDown}
        placeholder="Search blocks…"
        className="mb-1 w-full rounded-md border border-neutral-200 px-2.5 py-1.5 text-sm outline-none focus:border-neutral-400"
      />
      <TypeList items={menu.items} active={menu.active} onHover={menu.setActive} onPick={onPick} />
    </div>
  );
}
