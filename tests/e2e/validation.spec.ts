import { expect, test, type Page } from "@playwright/test";
import { addQuestion, createForm, publish, signUp, uniqueEmail } from "./helpers";

/** The question container on the public form (label, input and its error message). */
const question = (page: Page, label: string) => page.locator("[id^=q-]").filter({ hasText: label });
const errorOf = (page: Page, label: string) => question(page, label).getByRole("alert");

let slug: string;
let formId: string;

test.beforeEach(async ({ page }) => {
  await signUp(page, uniqueEmail("validation"));
  formId = await createForm(page, "Validation form");
  await addQuestion(page, "short", "Full name", { required: true });
  await addQuestion(page, "email", "Email address", { required: true });
  await addQuestion(page, "link", "Website");
  await addQuestion(page, "phone", "Phone");
  await addQuestion(page, "multiple", "Plan", { required: true, options: ["Free", "Pro"] });
  await addQuestion(page, "rating", "Rate us", { required: true });
  await addQuestion(page, "long", "Comments");
  slug = await publish(page);
});

test("required fields block submission and show an error on each", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/f/${slug}`);
  await visitor.getByRole("button", { name: "Submit" }).click();

  await expect(errorOf(visitor, "Full name")).toHaveText("This field is required");
  await expect(errorOf(visitor, "Email address")).toHaveText("This field is required");
  await expect(errorOf(visitor, "Plan")).toHaveText("This field is required");
  await expect(errorOf(visitor, "Rate us")).toHaveText("Please pick a value");
  // Optional fields don't complain.
  for (const optional of ["Website", "Phone", "Comments"]) await expect(errorOf(visitor, optional)).toHaveCount(0);
  await expect(visitor.getByText("Thanks for your response!")).toHaveCount(0);

  // Fixing a field clears its error right away.
  await visitor.getByLabel("Full name").filter({ visible: true }).fill("Grace");
  await expect(errorOf(visitor, "Full name")).toHaveCount(0);
  await expect(errorOf(visitor, "Email address")).toBeVisible();
});

test("format checks for email, link and phone", async ({ page, browser }) => {
  // `page` is the form owner (used at the end to check what was stored).
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/f/${slug}`);
  await visitor.getByLabel("Full name").filter({ visible: true }).fill("Grace");
  await visitor.getByLabel("Pro", { exact: true }).filter({ visible: true }).check();
  await visitor.getByRole("radio", { name: "4 stars" }).click();

  await visitor.getByLabel("Email address").filter({ visible: true }).fill("grace@");
  await visitor.getByLabel("Website").filter({ visible: true }).fill("example.com");
  await visitor.getByLabel("Phone").filter({ visible: true }).fill("call me maybe");
  await visitor.getByRole("button", { name: "Submit" }).click();

  await expect(errorOf(visitor, "Email address")).toHaveText("Enter a valid email address");
  await expect(errorOf(visitor, "Website")).toHaveText("Enter a valid link, e.g. https://example.com");
  await expect(errorOf(visitor, "Phone")).toHaveText("Enter a valid phone number");
  await expect(errorOf(visitor, "Full name")).toHaveCount(0);

  await visitor.getByLabel("Email address").filter({ visible: true }).fill("grace@example.com");
  await visitor.getByLabel("Website").filter({ visible: true }).fill("https://grace.dev");
  await visitor.getByLabel("Phone").filter({ visible: true }).fill("+1 (555) 010-2030");
  await visitor.getByRole("button", { name: "Submit" }).click();
  await expect(visitor.getByText("Thanks for your response!")).toBeVisible();

  // Only the valid submission was stored, with normalised values.
  await page.goto(`/forms/${formId}/responses`);
  await expect(page.getByRole("heading", { name: "1 response" })).toBeVisible();
  const row = page.locator("tbody tr").first();
  for (const value of ["Grace", "grace@example.com", "https://grace.dev", "Pro", "4"]) await expect(row).toContainText(value);
});

test("a valid submission with only required fields is accepted", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/f/${slug}`);
  await visitor.getByLabel("Full name").filter({ visible: true }).fill("Linus");
  await visitor.getByLabel("Email address").filter({ visible: true }).fill("linus@example.com");
  await visitor.getByLabel("Free", { exact: true }).filter({ visible: true }).check();
  await visitor.getByRole("radio", { name: "5 stars" }).click();
  await visitor.getByRole("button", { name: "Submit" }).click();
  await expect(visitor.getByText("Thanks for your response!")).toBeVisible();

  // Regular forms allow more than one response from the same browser.
  await visitor.getByRole("button", { name: "Submit another response" }).click();
  await expect(visitor.getByLabel("Full name").filter({ visible: true })).toHaveValue("");
});
