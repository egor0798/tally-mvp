import { expect, test, type Browser } from "@playwright/test";
import { PASSWORD, addQuestion, createForm, enableOneResponsePerPerson, fillSignup, publish, signUp, uniqueEmail } from "./helpers";

/** Forms with "One response per person": respondents must sign in, and each account can answer once. */

async function newVisitor(browser: Browser) {
  return (await browser.newContext()).newPage();
}

let slug: string;
let formId: string;

test.beforeEach(async ({ page }) => {
  await signUp(page, uniqueEmail("owner"));
  formId = await createForm(page, "Team vote");
  await addQuestion(page, "short", "Best lunch spot?", { required: true });
  await enableOneResponsePerPerson(page);
  slug = await publish(page);
});

test("signed-out visitors see a sign-in gate instead of the questions", async ({ browser }) => {
  const visitor = await newVisitor(browser);
  await visitor.goto(`/f/${slug}`);
  await expect(visitor.getByText("Sign in to respond")).toBeVisible();
  await expect(visitor.getByLabel("Best lunch spot?").filter({ visible: true })).toHaveCount(0);
  await expect(visitor.getByRole("button", { name: "Submit" })).toHaveCount(0);
});

test("respondent signs up from the gate, returns to the form, and can answer only once", async ({ page, browser }) => {
  const visitor = await newVisitor(browser);
  const email = uniqueEmail("voter");
  await visitor.goto(`/f/${slug}`);

  await visitor.getByRole("link", { name: "Log in with email" }).click();
  await expect(visitor).toHaveURL(new RegExp(`/login\\?next=%2Ff%2F${slug}`));
  await visitor.getByRole("link", { name: "Create an account" }).click();
  await fillSignup(visitor, email);

  // Back on the form, signed in.
  await expect(visitor).toHaveURL(`/f/${slug}`);
  await expect(visitor.getByText(`Responding as ${email}`)).toBeVisible();
  await visitor.getByLabel("Best lunch spot?").filter({ visible: true }).fill("Ramen place");
  await visitor.getByRole("button", { name: "Submit" }).click();
  await expect(visitor.getByText("Thanks for your response!")).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Submit another response" })).toHaveCount(0);

  // Coming back: no second response.
  await visitor.reload();
  await expect(visitor.getByText("You've already responded")).toBeVisible();
  await expect(visitor.getByLabel("Best lunch spot?").filter({ visible: true })).toHaveCount(0);

  // Owner sees who answered.
  await page.goto(`/forms/${formId}/responses`);
  await expect(page.getByRole("heading", { name: "1 response" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Respondent" })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toContainText(email);
  await expect(page.locator("tbody tr").first()).toContainText("Ramen place");
});

test("an existing user logging in from the gate is sent back to the form", async ({ browser }) => {
  const email = uniqueEmail("returning");
  const visitor = await newVisitor(browser);
  await signUp(visitor, email);
  await visitor.getByRole("button", { name: "Log out" }).click();

  await visitor.goto(`/f/${slug}`);
  await visitor.getByRole("link", { name: "Log in with email" }).click();
  await visitor.getByLabel("Email").filter({ visible: true }).fill(email);
  await visitor.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(PASSWORD);
  await visitor.getByRole("button", { name: "Log in" }).click();
  await expect(visitor).toHaveURL(`/f/${slug}`);
  await expect(visitor.getByLabel("Best lunch spot?").filter({ visible: true })).toBeVisible();
});

test("a second tab can't submit twice for the same account", async ({ page, browser }) => {
  const context = await browser.newContext();
  const tab1 = await context.newPage();
  await signUp(tab1, uniqueEmail("twotabs"));
  const tab2 = await context.newPage();

  for (const tab of [tab1, tab2]) {
    await tab.goto(`/f/${slug}`);
    await tab.getByLabel("Best lunch spot?").filter({ visible: true }).fill("Tacos");
  }
  await tab1.getByRole("button", { name: "Submit" }).click();
  await expect(tab1.getByText("Thanks for your response!")).toBeVisible();

  // tab2 still shows the form (loaded before tab1 submitted); the server must refuse it.
  await tab2.getByRole("button", { name: "Submit" }).click();
  await expect(tab2.getByText("You've already responded to this form.")).toBeVisible();

  await page.goto(`/forms/${formId}/responses`);
  await expect(page.getByRole("heading", { name: "1 response" })).toBeVisible();
});

test("different accounts can each respond once", async ({ page, browser }) => {
  for (const name of ["alice", "bob"]) {
    const visitor = await newVisitor(browser);
    await signUp(visitor, uniqueEmail(name), { next: `/f/${slug}` });
    await visitor.getByLabel("Best lunch spot?").filter({ visible: true }).fill(`${name}'s pick`);
    await visitor.getByRole("button", { name: "Submit" }).click();
    await expect(visitor.getByText("Thanks for your response!")).toBeVisible();
  }
  await page.goto(`/forms/${formId}/responses`);
  await expect(page.getByRole("heading", { name: "2 responses" })).toBeVisible();
});

test("turning the setting off opens the form to anonymous visitors again", async ({ page, browser }) => {
  await page.goto(`/forms/${formId}/edit`);
  await page.getByText("Form settings").click();
  await page.getByLabel(/One response per person/).filter({ visible: true }).uncheck();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });

  const visitor = await newVisitor(browser);
  await visitor.goto(`/f/${slug}`);
  await expect(visitor.getByLabel("Best lunch spot?").filter({ visible: true })).toBeVisible();
  await expect(visitor.getByText("Sign in to respond")).toHaveCount(0);
});
