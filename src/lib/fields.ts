// Shared (client + server) definitions for form fields and answers.

export const FIELD_TYPE_KEYS = [
  "short_text",
  "long_text",
  "email",
  "number",
  "phone",
  "url",
  "date",
  "multiple_choice",
  "checkboxes",
  "dropdown",
  "rating",
  "linear_scale",
] as const;

export type FieldType = (typeof FIELD_TYPE_KEYS)[number];

export type Field = {
  id: string;
  type: FieldType;
  label: string;
  description?: string;
  placeholder?: string;
  required: boolean;
  options?: string[];
};

export type FormSettings = {
  submitLabel: string;
  thankYouTitle: string;
  thankYouMessage: string;
  /** Respondents must sign in, and each account can submit only once. */
  oneResponsePerUser: boolean;
};

export type FormContent = {
  title: string;
  description: string;
  fields: Field[];
  settings: FormSettings;
};

export type Answer = string | string[] | number | null;
export type Answers = Record<string, Answer>;

export const DEFAULT_SETTINGS: FormSettings = {
  submitLabel: "Submit",
  thankYouTitle: "Thanks for your response!",
  thankYouMessage: "Your answers have been recorded.",
  oneResponsePerUser: false,
};

type FieldMeta = {
  label: string;
  group: "Text" | "Choice" | "Rating";
  icon: string;
  keywords: string;
  defaultPlaceholder?: string;
};

export const FIELD_META: Record<FieldType, FieldMeta> = {
  short_text: { label: "Short answer", group: "Text", icon: "Aa", keywords: "text input short", defaultPlaceholder: "Type your answer" },
  long_text: { label: "Long answer", group: "Text", icon: "¶", keywords: "paragraph textarea long", defaultPlaceholder: "Type your answer" },
  email: { label: "Email", group: "Text", icon: "@", keywords: "mail", defaultPlaceholder: "name@example.com" },
  number: { label: "Number", group: "Text", icon: "#", keywords: "numeric amount", defaultPlaceholder: "0" },
  phone: { label: "Phone number", group: "Text", icon: "☎", keywords: "tel telephone mobile", defaultPlaceholder: "+1 555 000 0000" },
  url: { label: "Link", group: "Text", icon: "🔗", keywords: "url website", defaultPlaceholder: "https://" },
  date: { label: "Date", group: "Text", icon: "📅", keywords: "day calendar" },
  multiple_choice: { label: "Multiple choice", group: "Choice", icon: "◉", keywords: "radio single select" },
  checkboxes: { label: "Checkboxes", group: "Choice", icon: "☑", keywords: "multi select checkbox" },
  dropdown: { label: "Dropdown", group: "Choice", icon: "▾", keywords: "select list" },
  rating: { label: "Rating", group: "Rating", icon: "★", keywords: "stars score" },
  linear_scale: { label: "Linear scale", group: "Rating", icon: "⋯", keywords: "nps scale 0-10 opinion" },
};

export const CHOICE_TYPES: FieldType[] = ["multiple_choice", "checkboxes", "dropdown"];
export const isChoiceType = (t: FieldType) => CHOICE_TYPES.includes(t);

export const RATING_MAX = 5;
export const SCALE_MIN = 0;
export const SCALE_MAX = 10;

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}

export function newField(type: FieldType): Field {
  return {
    id: randomId(),
    type,
    label: "",
    required: false,
    ...(isChoiceType(type) ? { options: ["Option 1", "Option 2"] } : {}),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s().-]{5,25}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TEXT_MAX = { short: 500, long: 5000 };

/**
 * Validates and normalises raw answers against a form's fields.
 * Used on the client for instant feedback and on the server as the source of truth.
 */
export function validateAnswers(
  fields: Field[],
  raw: Record<string, unknown>,
): { answers: Answers; errors: Record<string, string> } {
  const answers: Answers = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const value = raw[field.id];
    const fail = (msg: string) => (errors[field.id] = msg);

    switch (field.type) {
      case "checkboxes": {
        const list = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
        const valid = [...new Set(list)].filter((v) => field.options?.includes(v));
        if (valid.length !== list.length) fail("Please choose from the listed options");
        else if (field.required && valid.length === 0) fail("Please select at least one option");
        answers[field.id] = valid.length ? valid : null;
        break;
      }
      case "rating":
      case "linear_scale": {
        const [min, max] = field.type === "rating" ? [1, RATING_MAX] : [SCALE_MIN, SCALE_MAX];
        if (value === null || value === undefined || value === "") {
          if (field.required) fail("Please pick a value");
          answers[field.id] = null;
          break;
        }
        const n = Number(value);
        if (!Number.isInteger(n) || n < min || n > max) fail(`Pick a value from ${min} to ${max}`);
        answers[field.id] = n;
        break;
      }
      default: {
        const s = typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
        if (!s) {
          if (field.required) fail("This field is required");
          answers[field.id] = null;
          break;
        }
        const max = field.type === "long_text" ? TEXT_MAX.long : TEXT_MAX.short;
        if (s.length > max) {
          fail(`Keep it under ${max} characters`);
          break;
        }
        if (field.type === "email" && !EMAIL_RE.test(s)) fail("Enter a valid email address");
        if (field.type === "phone" && !PHONE_RE.test(s)) fail("Enter a valid phone number");
        if (field.type === "url" && !isHttpUrl(s)) fail("Enter a valid link, e.g. https://example.com");
        if (field.type === "date" && !(DATE_RE.test(s) && !Number.isNaN(Date.parse(s)))) fail("Enter a valid date");
        if ((field.type === "multiple_choice" || field.type === "dropdown") && !field.options?.includes(s))
          fail("Please choose one of the options");
        if (field.type === "number") {
          const n = Number(s);
          if (!Number.isFinite(n)) fail("Enter a number");
          else {
            answers[field.id] = n;
            break;
          }
        }
        answers[field.id] = s;
      }
    }
  }

  return { answers, errors };
}

function isHttpUrl(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatAnswer(answer: Answer | undefined): string {
  if (answer === null || answer === undefined) return "";
  if (Array.isArray(answer)) return answer.join(", ");
  return String(answer);
}
