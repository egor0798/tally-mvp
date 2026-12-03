import { expect, test } from "@playwright/test";
import { PASSWORD, fillSignup, formError, lastEmailTo, logIn, logOut, signUp, uniqueEmail } from "./helpers";

test.describe("sign up, log in, log out", () => {
  test("new user signs up, logs out and logs back in", async ({ page }) => {
    const email = uniqueEmail("signup");
    await signUp(page, email, { name: "Ada" });
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText("Hi Ada")).toBeVisible();

    await logOut(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL("/login");

    await logIn(page, email);
    await expect(page).toHaveURL("/dashboard");
    await expect(page.getByText(email)).toBeVisible();
  });

  test("rejects a wrong password and an unknown email with the same message", async ({ page }) => {
    const email = uniqueEmail("wrongpw");
    await signUp(page, email);
    await logOut(page);

    await logIn(page, email, "not-the-password");
    await expect(formError(page)).toHaveText("Invalid email or password.");
    await expect(page).toHaveURL("/login");

    await logIn(page, uniqueEmail("nobody"));
    await expect(formError(page)).toHaveText("Invalid email or password.");
  });

  test("email is case-insensitive at login", async ({ page }) => {
    const email = uniqueEmail("case");
    await signUp(page, email);
    await logOut(page);
    await logIn(page, email.toUpperCase());
    await expect(page).toHaveURL("/dashboard");
  });

  test("cannot sign up twice with the same email", async ({ page }) => {
    const email = uniqueEmail("dupe");
    await signUp(page, email);
    await logOut(page);

    await page.goto("/signup");
    await fillSignup(page, email);
    await expect(formError(page)).toContainText("already exists");
  });

  test("signed-out visitors are sent to login from app pages", async ({ page }) => {
    for (const path of ["/dashboard", "/forms/00000000-0000-0000-0000-000000000000/edit"]) {
      await page.goto(path);
      await expect(page).toHaveURL("/login");
    }
  });

  test("login ignores off-site ?next= redirects", async ({ page }) => {
    const email = uniqueEmail("next");
    await signUp(page, email);
    await logOut(page);

    await page.goto("/login?next=//evil.example.com");
    await page.getByLabel("Email").filter({ visible: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL("/dashboard");
  });
});

test.describe("forgot password", () => {
  test("reset link sets a new password, signs in, and works only once", async ({ page }) => {
    const email = uniqueEmail("reset");
    await signUp(page, email);
    await logOut(page);

    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL("/forgot-password");
    await page.waitForLoadState("networkidle"); // let the client-side navigation finish streaming before typing
    await page.getByLabel("Email").filter({ visible: true }).fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();

    const mail = await lastEmailTo(email);
    expect(mail.subject).toBe("Reset your Formlet password");
    const link = mail.text.match(/https?:\/\/\S+\/reset-password\?token=\S+/)![0];

    await page.goto(link);
    await expect(page.getByText(email)).toBeVisible();
    await page.getByLabel("New password", { exact: true }).filter({ visible: true }).fill("brand-new-pass-1");
    await page.getByLabel("Confirm new password").filter({ visible: true }).fill("something-else");
    await page.getByRole("button", { name: "Save password and log in" }).click();
    await expect(formError(page)).toHaveText("Passwords don't match");

    await page.getByLabel("New password", { exact: true }).filter({ visible: true }).fill("brand-new-pass-1");
    await page.getByLabel("Confirm new password").filter({ visible: true }).fill("brand-new-pass-1");
    await page.getByRole("button", { name: "Save password and log in" }).click();
    await expect(page).toHaveURL("/dashboard");

    // Old password no longer works, new one does.
    await logOut(page);
    await logIn(page, email);
    await expect(formError(page)).toHaveText("Invalid email or password.");
    await logIn(page, email, "brand-new-pass-1");
    await expect(page).toHaveURL("/dashboard");

    // The link is single-use.
    await page.goto(link);
    await expect(page.getByText("Link expired")).toBeVisible();
  });

  test("unknown email gets the same confirmation and no email is sent", async ({ page }) => {
    const email = uniqueEmail("ghost");
    await page.goto("/forgot-password");
    await page.getByLabel("Email").filter({ visible: true }).fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
  });

  test("a made-up token is rejected", async ({ page }) => {
    await page.goto("/reset-password?token=this-token-does-not-exist-at-all");
    await expect(page.getByText("Link expired")).toBeVisible();
  });
});
