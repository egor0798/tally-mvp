"use client";

import { useState } from "react";
import {
  FIELD_META,
  FIELD_TYPE_KEYS,
  RATING_MAX,
  SCALE_MAX,
  SCALE_MIN,
  isChoiceType,
  type Field,
  type FieldType,
} from "@/lib/fields";
import { TypePickerPopover } from "./block-inserter";

type Props = {
  field: Field;
  index: number;
  total: number;
  autoFocus: boolean;
  onChange: (patch: Partial<Field>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onInsertBelow: (type: FieldType) => void;
};

export function FieldBlock({ field, index, total, autoFocus, onChange, onRemove, onMove, onDuplicate, onInsertBelow }: Props) {
  const [picker, setPicker] = useState(false);
  const meta = FIELD_META[field.type];

  const changeType = (type: FieldType) => {
    const patch: Partial<Field> = { type };
    if (isChoiceType(type) && !field.options?.length) patch.options = ["Option 1", "Option 2"];
    if (!isChoiceType(type)) patch.options = undefined;
    onChange(patch);
  };

  return (
    <div data-testid="field-block" className="group/block relative -mx-4 rounded-xl px-4 py-4 transition hover:bg-neutral-50 focus-within:bg-neutral-50">
      {/* Floating toolbar */}
      <div className="absolute -top-3 right-3 z-10 flex items-center gap-0.5 rounded-lg border border-neutral-200 bg-white p-0.5 opacity-0 shadow-sm transition group-hover/block:opacity-100 group-focus-within/block:opacity-100">
        <select
          aria-label="Question type"
          value={field.type}
          onChange={(e) => changeType(e.target.value as FieldType)}
          className="cursor-pointer rounded-md bg-transparent px-1.5 py-1 text-xs text-neutral-600 outline-none hover:bg-neutral-100"
        >
          {FIELD_TYPE_KEYS.map((t) => (
            <option key={t} value={t}>
              {FIELD_META[t].label}
            </option>
          ))}
        </select>
        <ToolbarButton
          label={field.required ? "Make optional" : "Make required"}
          active={field.required}
          onClick={() => onChange({ required: !field.required })}
        >
          <span className="text-[11px] font-medium">Required</span>
        </ToolbarButton>
        <ToolbarButton label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
          ↑
        </ToolbarButton>
        <ToolbarButton label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
          ↓
        </ToolbarButton>
        <ToolbarButton label="Duplicate" onClick={onDuplicate}>
          ⧉
        </ToolbarButton>
        <ToolbarButton label="Delete question" onClick={onRemove} danger>
          🗑
        </ToolbarButton>
      </div>

      {/* "+" to insert a block below, Notion-style gutter */}
      <div className="absolute top-4 -left-6 opacity-0 transition group-hover/block:opacity-100 group-focus-within/block:opacity-100 max-sm:hidden">
        <button
          type="button"
          aria-label="Insert block below"
          onClick={() => setPicker((p) => !p)}
          className="grid size-6 cursor-pointer place-items-center rounded text-neutral-400 hover:bg-neutral-200 hover:text-neutral-900"
        >
          +
        </button>
        {picker && (
          <TypePickerPopover
            onClose={() => setPicker(false)}
            onPick={(t) => {
              setPicker(false);
              onInsertBelow(t);
            }}
          />
        )}
      </div>

      <div className="flex items-start gap-1">
        <input
          aria-label="Question"
          autoFocus={autoFocus}
          value={field.label}
          maxLength={500}
          onChange={(e) => onChange({ label: e.target.value })}
          placeholder={`${meta.label} question`}
          className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:font-normal placeholder:text-neutral-400"
        />
        {field.required && <span className="text-lg font-semibold text-red-500" title="Required">*</span>}
      </div>
      <input
        aria-label="Question description"
        value={field.description ?? ""}
        maxLength={1000}
        onChange={(e) => onChange({ description: e.target.value || undefined })}
        placeholder="Description (optional)"
        className={`mt-0.5 w-full bg-transparent text-sm text-neutral-600 outline-none placeholder:text-neutral-300 ${
          field.description ? "" : "opacity-0 group-hover/block:opacity-100 focus:opacity-100 group-focus-within/block:opacity-100"
        }`}
      />

      <div className="mt-3">
        <FieldBody field={field} onChange={onChange} />
      </div>
    </div>
  );
}

function ToolbarButton(props: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={props.label}
      aria-label={props.label}
      aria-pressed={props.active}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`grid h-7 min-w-7 cursor-pointer place-items-center rounded-md px-1.5 text-sm transition disabled:cursor-default disabled:opacity-30 ${
        props.active ? "bg-neutral-900 text-white" : props.danger ? "hover:bg-red-50" : "text-neutral-600 hover:bg-neutral-100"
      }`}
    >
      {props.children}
    </button>
  );
}

/** Editable preview of the answer area. */
function FieldBody({ field, onChange }: { field: Field; onChange: (patch: Partial<Field>) => void }) {
  const meta = FIELD_META[field.type];

  if (isChoiceType(field.type)) {
    const options = field.options ?? [];
    const setOption = (i: number, v: string) => onChange({ options: options.map((o, j) => (j === i ? v : o)) });
    const marker =
      field.type === "checkboxes" ? "rounded" : field.type === "multiple_choice" ? "rounded-full" : null;
    return (
      <div className="space-y-1.5">
        {options.map((opt, i) => (
          <div key={i} className="group/opt flex max-w-md items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5">
            {marker ? (
              <span className={`size-4 shrink-0 border border-neutral-300 ${marker}`} />
            ) : (
              <span className="w-4 shrink-0 text-xs text-neutral-400">{i + 1}.</span>
            )}
            <input
              aria-label={`Option ${i + 1}`}
              value={opt}
              maxLength={200}
              onChange={(e) => setOption(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onChange({ options: [...options.slice(0, i + 1), `Option ${options.length + 1}`, ...options.slice(i + 1)] });
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
            />
            <button
              type="button"
              aria-label="Remove option"
              disabled={options.length <= 1}
              onClick={() => onChange({ options: options.filter((_, j) => j !== i) })}
              className="cursor-pointer text-neutral-400 opacity-0 group-hover/opt:opacity-100 hover:text-neutral-900 disabled:hidden"
            >
              ✕
            </button>
          </div>
        ))}
        {options.length < 50 && (
          <button
            type="button"
            onClick={() => onChange({ options: [...options, `Option ${options.length + 1}`] })}
            className="cursor-pointer px-1 py-1 text-sm text-neutral-500 hover:text-neutral-900"
          >
            + Add option
          </button>
        )}
      </div>
    );
  }

  if (field.type === "rating") {
    return (
      <div className="flex gap-1 text-2xl text-neutral-300">
        {Array.from({ length: RATING_MAX }, (_, i) => (
          <span key={i}>★</span>
        ))}
      </div>
    );
  }

  if (field.type === "linear_scale") {
    return (
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: SCALE_MAX - SCALE_MIN + 1 }, (_, i) => (
          <span key={i} className="grid size-9 place-items-center rounded-md border border-neutral-200 bg-white text-sm text-neutral-500">
            {SCALE_MIN + i}
          </span>
        ))}
      </div>
    );
  }

  if (field.type === "date") {
    return <div className="max-w-xs rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[15px] text-neutral-400">YYYY-MM-DD</div>;
  }

  // Text-like: the placeholder text is editable in place.
  return (
    <input
      aria-label="Placeholder text"
      value={field.placeholder ?? ""}
      maxLength={200}
      onChange={(e) => onChange({ placeholder: e.target.value || undefined })}
      placeholder={meta.defaultPlaceholder}
      title="Click to edit the placeholder"
      className={`w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[15px] text-neutral-400 outline-none placeholder:text-neutral-400 focus:border-neutral-400 ${
        field.type === "long_text" ? "pb-12" : "max-w-md"
      }`}
    />
  );
}
