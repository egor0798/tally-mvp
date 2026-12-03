import { expect, test } from "@playwright/test";
import { addQuestion, createForm, publish, signUp, uniqueEmail, waitForSaved } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signUp(page, uniqueEmail("forms"));
});

test("creates a form with several question types and autosaves it", async ({ page }) => {
  await createForm(page, "Event signup", "Tell us you're coming");
  await addQuestion(page, "short", "Your name", { required: true });
  await addQuestion(page, "email", "Work email");
  await addQuestion(page, "multiple", "Which day?", { options: ["Monday", "Tuesday", "Friday"] });
  await waitForSaved(page);

  await page.reload();
  await expect(page.getByLabel("Form title").filter({ visible: true })).toHaveValue("Event signup");
  await expect(page.getByLabel("Form description").filter({ visible: true })).toHaveValue("Tell us you're coming");
  const blocks = page.getByTestId("field-block");
  await expect(blocks).toHaveCount(3);
  await expect(blocks.nth(0).getByLabel("Question", { exact: true }).filter({ visible: true })).toHaveValue("Your name");
  await expect(blocks.nth(0).getByTitle("Required", { exact: true })).toBeVisible();
  await expect(blocks.nth(1).getByLabel("Question type").filter({ visible: true })).toHaveValue("email");
  await expect(blocks.nth(1).getByTitle("Required", { exact: true })).toHaveCount(0);
  await expect(blocks.nth(2).getByLabel("Option 3").filter({ visible: true })).toHaveValue("Friday");

  await page.goto("/dashboard");
  const card = page.locator("a, div").filter({ hasText: "Event signup" }).filter({ hasText: "3 questions" }).first();
  await expect(card).toBeVisible();
  await expect(card).toContainText("Draft");
});

test("edits questions: change type, reorder, duplicate, delete", async ({ page }) => {
  await createForm(page, "Editing");
  await addQuestion(page, "short", "First");
  await addQuestion(page, "short", "Second");
  const blocks = page.getByTestId("field-block");
  const label = (i: number) => blocks.nth(i).getByLabel("Question", { exact: true }).filter({ visible: true });

  // Change type of "First" to long answer, then move it below "Second".
  await blocks.nth(0).getByLabel("Question type").filter({ visible: true }).selectOption("long_text");
  await blocks.nth(0).getByRole("button", { name: "Move down" }).click();
  await expect(label(0)).toHaveValue("Second");
  await expect(label(1)).toHaveValue("First");

  // Duplicate "Second", rename the copy, then delete the original.
  await blocks.nth(0).getByRole("button", { name: "Duplicate" }).click();
  await expect(blocks).toHaveCount(3);
  await label(1).fill("Second (copy)");
  await blocks.nth(0).getByRole("button", { name: "Delete question" }).click();
  await expect(blocks).toHaveCount(2);
  await waitForSaved(page);

  await page.reload();
  await expect(blocks).toHaveCount(2);
  await expect(label(0)).toHaveValue("Second (copy)");
  await expect(label(1)).toHaveValue("First");
  await expect(blocks.nth(1).getByLabel("Question type").filter({ visible: true })).toHaveValue("long_text");
});

test("publish makes the form public; unpublish hides it again", async ({ page, browser }) => {
  await createForm(page, "Public poll");
  await addQuestion(page, "short", "What should we build next?");
  const slug = await publish(page);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/f/${slug}`);
  await expect(visitor.getByRole("heading", { name: "Public poll" })).toBeVisible();
  await expect(visitor.getByLabel("What should we build next?").filter({ visible: true })).toBeVisible();

  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByRole("button", { name: "Publish" })).toBeVisible();

  await visitor.reload();
  await expect(visitor.getByText("Page not found")).toBeVisible();

  // The owner can still preview the draft.
  await page.goto(`/f/${slug}`);
  await expect(page.getByText(/Draft preview/)).toBeVisible();
});

test("other users can't open, edit or export someone else's form", async ({ page, browser }) => {
  const formId = await createForm(page, "Private stuff");
  await addQuestion(page, "short", "Secret question");
  await waitForSaved(page);

  const intruder = await (await browser.newContext()).newPage();
  await signUp(intruder, uniqueEmail("intruder"));
  for (const path of [`/forms/${formId}/edit`, `/forms/${formId}/responses`]) {
    await intruder.goto(path);
    await expect(intruder.getByText("Page not found")).toBeVisible();
    await expect(intruder.getByText("Secret question")).toHaveCount(0);
  }
  const res = await intruder.request.get(`/forms/${formId}/responses/export`);
  expect(res.status()).toBe(404);

  // Drafts aren't visible to others on the public URL either.
  const slug = (await page.getByRole("link", { name: "Preview" }).getAttribute("href"))!;
  await intruder.goto(slug);
  await expect(intruder.getByText("Page not found")).toBeVisible();
});
