import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

export const PASSWORD = "e2e-password-123";

let counter = 0;
/** Unique per test run and per call, so parallel tests never share accounts. */
export const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${process.pid}-${counter++}@e2e.test`;

/** A form's own error message (not Next's hidden route announcer, which also has role="alert"). */
export const formError = (page: Page) => page.locator("form [role=alert]");

export async function signUp(page: Page, email: string, opts: { name?: string; password?: string; next?: string } = {}) {
  await page.goto(opts.next ? `/signup?next=${encodeURIComponent(opts.next)}` : "/signup");
  await fillSignup(page, email, opts);
  await expect(page).toHaveURL(opts.next ?? "/dashboard");
}

export async function fillSignup(page: Page, email: string, opts: { name?: string; password?: string } = {}) {
  await page.getByLabel("Name").filter({ visible: true }).fill(opts.name ?? "E2E User");
  await page.getByLabel("Email").filter({ visible: true }).fill(email);
  await page.getByLabel("Password").filter({ visible: true }).fill(opts.password ?? PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").filter({ visible: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function logOut(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/");
}

/** From the dashboard: creates a blank form and lands in the editor. Returns the form id. */
export async function createForm(page: Page, title: string, description?: string) {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /New form|Create your first form/ }).first().click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/edit$/);
  await page.getByLabel("Form title").filter({ visible: true }).fill(title);
  if (description) await page.getByLabel("Form description").filter({ visible: true }).fill(description);
  return page.url().match(/forms\/([0-9a-f-]+)\/edit/)![1];
}

type QuestionOpts = { required?: boolean; options?: string[] };

/** Adds a question with the "/" command menu: `query` filters block types (e.g. "email", "multiple"). */
export async function addQuestion(page: Page, query: string, label: string, opts: QuestionOpts = {}) {
  const inserter = page.getByPlaceholder(/Type '\/' to/);
  await inserter.fill(`/${query}`);
  await inserter.press("Enter");

  const block = page.getByTestId("field-block").last();
  await block.getByLabel("Question", { exact: true }).filter({ visible: true }).fill(label);
  if (opts.required) await block.getByRole("button", { name: "Make required" }).click();
  if (opts.options) {
    for (let i = 0; i < opts.options.length; i++) {
      if (i >= 2) await block.getByRole("button", { name: "+ Add option" }).click();
      await block.getByLabel(`Option ${i + 1}`).filter({ visible: true }).fill(opts.options[i]);
    }
  }
  return block;
}

/** Waits until autosave has persisted the latest edits. */
export async function waitForSaved(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
}

export async function enableOneResponsePerPerson(page: Page) {
  await page.getByText("Form settings").click();
  await page.getByLabel(/One response per person/).filter({ visible: true }).check();
}

/** Clicks Publish in the editor (it saves first) and returns the public slug. */
export async function publish(page: Page) {
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Your form is live")).toBeVisible();
  const href = await page.getByRole("link", { name: "Preview" }).getAttribute("href");
  return href!.replace("/f/", "");
}

/** Latest email sent to `to` (the test server writes mail to an outbox file instead of SMTP). */
export async function lastEmailTo(to: string) {
  let found: { to: string; subject: string; text: string } | undefined;
  await expect
    .poll(() => {
      const lines = readFileSync(".data/e2e/outbox.jsonl", { encoding: "utf8", flag: "a+" }).trim().split("\n");
      found = lines.filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.to === to).at(-1);
      return Boolean(found);
    })
    .toBe(true);
  return found!;
}
