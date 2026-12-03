import { describe, expect, it } from "vitest";
import { validateAnswers, type Field } from "@/lib/fields";

const f = (type: Field["type"], extra: Partial<Field> = {}): Field => ({ id: "q", type, label: "Q", required: false, ...extra });
const check = (field: Field, value: unknown) => validateAnswers([field], { q: value });

describe("required fields", () => {
  it.each([
    ["short_text", ""],
    ["short_text", "   "],
    ["long_text", undefined],
    ["email", null],
    ["number", ""],
    ["date", ""],
  ] as const)("%s rejects empty value %j", (type, value) => {
    expect(check(f(type, { required: true }), value).errors.q).toBe("This field is required");
  });

  it("optional empty fields pass and store null", () => {
    const { errors, answers } = check(f("short_text"), "");
    expect(errors).toEqual({});
    expect(answers.q).toBeNull();
  });

  it("required checkboxes need at least one option", () => {
    const field = f("checkboxes", { required: true, options: ["A", "B"] });
    expect(check(field, []).errors.q).toBe("Please select at least one option");
    expect(check(field, ["A"]).errors).toEqual({});
  });

  it("required rating / scale need a value", () => {
    expect(check(f("rating", { required: true }), null).errors.q).toBe("Please pick a value");
    expect(check(f("linear_scale", { required: true }), undefined).errors.q).toBe("Please pick a value");
  });

  it("collects errors for every invalid field at once", () => {
    const fields: Field[] = [
      { id: "a", type: "short_text", label: "A", required: true },
      { id: "b", type: "email", label: "B", required: true },
      { id: "c", type: "short_text", label: "C", required: false },
    ];
    const { errors } = validateAnswers(fields, { b: "nope" });
    expect(Object.keys(errors).sort()).toEqual(["a", "b"]);
  });
});

describe("formats", () => {
  it.each([
    ["email", "user@example.com", true],
    ["email", "user@example", false],
    ["email", "not an email", false],
    ["phone", "+1 (555) 123-4567", true],
    ["phone", "call me", false],
    ["url", "https://example.com/path", true],
    ["url", "example.com", false],
    ["url", "javascript:alert(1)", false],
    ["date", "2026-12-03", true],
    ["date", "03/12/2026", false],
    ["date", "2026-13-45", false],
    ["number", "42.5", true],
    ["number", "forty", false],
  ] as const)("%s %j valid=%s", (type, value, valid) => {
    const { errors } = check(f(type), value);
    expect(Object.keys(errors).length === 0).toBe(valid);
  });

  it("normalises numbers and trims text", () => {
    expect(check(f("number"), "42").answers.q).toBe(42);
    expect(check(f("short_text"), "  hi  ").answers.q).toBe("hi");
  });

  it("enforces length limits", () => {
    expect(check(f("short_text"), "x".repeat(501)).errors.q).toMatch(/under 500/);
    expect(check(f("long_text"), "x".repeat(5000)).errors).toEqual({});
  });
});

describe("choices and ranges", () => {
  it("only accepts listed options", () => {
    const opts = { options: ["Red", "Blue"] };
    expect(check(f("multiple_choice", opts), "Green").errors.q).toBeDefined();
    expect(check(f("dropdown", opts), "Blue").errors).toEqual({});
    expect(check(f("checkboxes", opts), ["Red", "Hacked"]).errors.q).toBeDefined();
  });

  it("rating is 1–5 and scale is 0–10, integers only", () => {
    expect(check(f("rating"), 0).errors.q).toBeDefined();
    expect(check(f("rating"), 5).errors).toEqual({});
    expect(check(f("rating"), 3.5).errors.q).toBeDefined();
    expect(check(f("linear_scale"), 0).errors).toEqual({});
    expect(check(f("linear_scale"), 11).errors.q).toBeDefined();
  });

  it("ignores answers to questions that aren't on the form", () => {
    const { answers } = validateAnswers([f("short_text")], { q: "ok", injected: "x" });
    expect(answers).toEqual({ q: "ok" });
  });
});
