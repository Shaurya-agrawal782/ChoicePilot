import { expect, test } from "@playwright/test";
import { Pool } from "pg";

const uniqueEmail = `e2e-student-${Date.now()}-${Math.random()
  .toString(36)
  .slice(2)}@example.com`;
const password = "StrongE2ePassword!2026";

test.afterAll(async () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return;

  const pool = new Pool({ connectionString });
  try {
    await pool.query(
      `DELETE FROM "RateLimitBucket" WHERE "key" LIKE 'login:%' OR "key" LIKE 'signup:%'`
    );
    await pool.query(`DELETE FROM "EmailOtpToken" WHERE "email" = $1`, [
      uniqueEmail.toLowerCase(),
    ]);
    await pool.query(`DELETE FROM "User" WHERE "email" = $1`, [
      uniqueEmail.toLowerCase(),
    ]);
  } finally {
    await pool.end();
  }
});

test("critical counselling user journey end-to-end", async ({ page }) => {
  // 1. Landing -> Explorer
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /From JEE rank/i })
  ).toBeVisible();
  await expect(page.locator("#cp-preloader")).toHaveCount(0);

  await page.getByRole("link", { name: "Colleges", exact: true }).click();
  await expect(page).toHaveURL(/\/colleges$/);

  // 2. Explorer URL-synced filter -> detail -> Browser Back restores filters
  await page.getByLabel("City").selectOption("Indore");
  await page.getByRole("button", { name: "Apply Filters" }).click();

  await expect(page).toHaveURL(/city=Indore/);
  await expect(
    page.getByRole("heading", { name: "SGSITS Indore" })
  ).toBeVisible();
  await page.locator('a[href="/colleges/sgsits-indore"]').click();

  await expect(page).toHaveURL(/\/colleges\/sgsits-indore/);
  await expect(
    page.getByRole("heading", { name: /SGSITS/i })
  ).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/colleges\?.*city=Indore/);
  await expect(
    page.getByRole("heading", { name: "SGSITS Indore" })
  ).toBeVisible();

  // 3. Predictor submit -> Compare 2 routes
  await page.goto("/predictor");
  await page.locator("#pred-rank >> visible=true").fill("42000");
  await page.locator("#pred-pref1 >> visible=true").selectOption("CSE");
  await page.locator("#pred-submit >> visible=true").click();

  await expect(
    page.getByText(/MP Domicile · Open|MP-domicile, Open-pool/i).first()
  ).toBeVisible();

  const compareButtons = page.getByRole("button", { name: "Add to Compare" });
  await expect(compareButtons.first()).toBeVisible();
  expect(await compareButtons.count()).toBeGreaterThanOrEqual(2);

  await compareButtons.nth(0).click();
  await compareButtons.nth(0).click();

  await page.getByRole("link", { name: "Compare Selected Routes" }).click();
  await expect(page).toHaveURL(/\/compare\?/);
  await expect(
    page.getByRole("heading", { name: "Compare the trade-offs." })
  ).toBeVisible({ timeout: 10_000 });

  // 4. Sign up -> Login -> Empty Dashboard
  await page.goto("/signup");
  await page.locator("#signup-name").fill("E2E Student");
  await page.locator("#signup-email").fill(uniqueEmail);
  await page.locator("#signup-password").fill(password);
  await page.getByRole("button", { name: /Create account/i }).click();

  await expect(page).toHaveURL(/\/login$/);
  await page.locator("#login-email").fill(uniqueEmail);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: /Log in/i }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(/No routes saved yet\./i)).toBeVisible();

  // 5. Save 2 routes from Predictor -> Dashboard reorder & note persistence -> Compare shortlist
  await page.goto("/predictor");
  await page.locator("#pred-rank >> visible=true").fill("42000");
  await page.locator("#pred-pref1 >> visible=true").selectOption("CSE");
  await page.locator("#pred-submit >> visible=true").click();

  const saveButtons = page.getByRole("button", { name: "Save Route" });
  await expect(saveButtons.first()).toBeVisible();
  expect(await saveButtons.count()).toBeGreaterThanOrEqual(2);

  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/saved-routes") &&
        res.request().method() === "POST" &&
        res.status() === 200
    ),
    saveButtons.nth(0).click(),
  ]);
  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/saved-routes") &&
        res.request().method() === "POST" &&
        res.status() === 200
    ),
    saveButtons.nth(0).click(),
  ]);
  await page.mouse.move(0, 0);
  await expect(page.getByRole("button", { name: "Saved" })).toHaveCount(2);

  await page.goto("/dashboard");
  const choiceItems = page.locator("ol > li");
  await expect(choiceItems).toHaveCount(2);

  const firstTitleBefore =
    (await choiceItems.nth(0).locator("a").first().textContent())?.trim() ?? "";
  const secondTitleBefore =
    (await choiceItems.nth(1).locator("a").first().textContent())?.trim() ?? "";
  expect(firstTitleBefore.length).toBeGreaterThan(0);
  expect(firstTitleBefore).not.toBe(secondTitleBefore);

  // Move #1 down -> #2 becomes #1
  await choiceItems
    .nth(0)
    .getByRole("button", { name: /Move .* down/i })
    .click();
  await expect(page.getByText("Order saved")).toBeVisible();

  // Add note on new #1 item
  await choiceItems
    .nth(0)
    .getByRole("button", { name: "+ Add counselling note" })
    .click();
  await choiceItems.nth(0).locator("textarea").fill("E2E preferred choice note");
  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/saved-routes") &&
        res.request().method() === "PATCH" &&
        res.status() === 200
    ),
    choiceItems.nth(0).getByRole("button", { name: "Save Note" }).click(),
  ]);
  await expect(
    choiceItems.nth(0).getByText("E2E preferred choice note")
  ).toBeVisible();

  // Reload and assert persistence in PostgreSQL
  await page.reload();
  const reloadedItems = page.locator("ol > li");
  await expect(reloadedItems).toHaveCount(2);
  await expect(reloadedItems.nth(0).locator("a").first()).toHaveText(
    secondTitleBefore
  );
  await expect(reloadedItems.nth(1).locator("a").first()).toHaveText(
    firstTitleBefore
  );
  await expect(
    reloadedItems.nth(0).getByText("E2E preferred choice note")
  ).toBeVisible();

  // Compare shortlisted choices from Dashboard
  await reloadedItems.nth(0).getByRole("checkbox", { name: /Compare/i }).check();
  await reloadedItems.nth(1).getByRole("checkbox", { name: /Compare/i }).check();
  await page.getByRole("link", { name: /Compare Selected \(2\)/i }).click();

  await expect(page).toHaveURL(/\/compare\?.*source=dashboard/);
  await expect(page.getByText(/SHORTLIST COMPARISON/i)).toBeVisible();
});
