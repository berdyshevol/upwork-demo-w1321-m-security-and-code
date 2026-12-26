import { test, expect } from "@playwright/test";

// AC1 (FR1, FR4): summary shows severity counts, findings load with file:line evidence.
test("summary shows severity counts and findings load with file:line evidence", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("count-Critical")).toHaveText("2");
  await expect(page.getByTestId("count-High")).toHaveText("3");
  await expect(page.getByTestId("count-Medium")).toHaveText("2");
  await expect(page.getByTestId("top-priority").getByRole("listitem")).toHaveCount(3);

  const rows = page.getByTestId("finding-row");
  await expect(rows).toHaveCount(7);
  await expect(
    page.getByTestId("findings-list").getByText("supabase/migrations/20240312_tenant_rls.sql:14")
  ).toBeVisible();
  await expect(rows.first().getByTestId("finding-category")).toBeVisible();
});

// AC2 (FR2, FR6): filtering narrows the list, URL updates, pasting the URL reproduces the view.
test("filtering by severity + category narrows list, updates URL and is shareable", async ({ page, context }) => {
  await page.goto("/");
  await page.getByTestId("filter-severity-Critical").click();
  await page.getByTestId("filter-category-RLS").click();

  await expect(page).toHaveURL(/severity=Critical/);
  await expect(page).toHaveURL(/category=RLS/);
  const rows = page.getByTestId("finding-row");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Cross-tenant SELECT");

  const shared = page.url();
  const other = await context.newPage();
  await other.goto(shared);
  await expect(other.getByTestId("finding-row")).toHaveCount(1);
  await expect(other.getByTestId("finding-row").first()).toContainText("Cross-tenant SELECT");
  await expect(other.getByTestId("filter-severity-Critical")).toHaveAttribute("aria-pressed", "true");
  await expect(other.getByTestId("filter-category-RLS")).toHaveAttribute("aria-pressed", "true");

  // Edge: a combination with no matches shows an empty state, and clearing restores all.
  await other.getByTestId("filter-severity-Critical").click();
  await other.getByTestId("filter-severity-Medium").click();
  await other.getByTestId("filter-category-RLS").click();
  await other.getByTestId("filter-category-Auth").click();
  await expect(other.getByTestId("empty-state")).toBeVisible();
  await other.getByTestId("clear-filters").click();
  await expect(other.getByTestId("finding-row")).toHaveCount(7);
  await expect(other).not.toHaveURL(/severity=/);
});

// AC3 (FR3): opening a finding shows the vulnerable snippet and a fix diff.
test("opening a finding shows the vulnerable snippet, explanation and fix diff", async ({ page }) => {
  await page.goto("/?severity=Critical&category=RLS");
  await page.getByTestId("finding-row").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/finding\/f-01/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cross-tenant SELECT");
  await expect(page.getByTestId("snippet")).toContainText("using (true)");
  await expect(page.getByTestId("explanation")).toBeVisible();
  const diff = page.getByTestId("fix-diff");
  await expect(diff.locator("[data-kind=del]").first()).toBeVisible();
  await expect(diff.locator("[data-kind=add]").first()).toContainText("tenant_id");
  // Back link keeps the shared filter state
  await page.getByTestId("back-to-report").click();
  await expect(page).toHaveURL(/severity=Critical/);
  await expect(page.getByTestId("finding-row")).toHaveCount(1);
});

// AC4 (FR5, FR7): pasting a policy returns issues + rewrite; with no key a seeded analysis still returns.
test("policy checker returns flagged issues and a rewrite with no key configured", async ({ page }) => {
  await page.goto("/");
  const box = page.getByTestId("policy-input");
  await box.fill(
    `create policy "update own docs" on public.documents\n  for update\n  using (auth.uid() is not null);`
  );
  await page.getByTestId("check-policy").click();

  const issues = page.getByTestId("policy-issues");
  await expect(issues).toBeVisible();
  await expect(issues).toContainText("tenant_id");
  await expect(issues).toContainText("WITH CHECK");
  await expect(page.getByTestId("rewritten-policy")).toContainText("with check");
  await expect(page.getByTestId("rewritten-policy")).toContainText("tenant_id");
  await expect(page.getByTestId("analysis-source")).toContainText("server-side");
  await expect(
    page.getByText("Choose a provider and paste your API key in Settings to enable live AI.")
  ).toBeVisible();
});

test("policy checker edge cases: empty input and non-policy SQL", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("policy-input").fill("");
  await page.getByTestId("check-policy").click();
  await expect(page.getByTestId("policy-error")).toContainText("Paste a CREATE POLICY");

  await page.getByTestId("policy-input").fill("select * from projects;");
  await page.getByTestId("check-policy").click();
  await expect(page.getByTestId("policy-issues")).toContainText("No CREATE POLICY");
});

test("with a BYOK key set, the checker adds a live AI review (mock provider)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("byok", JSON.stringify({ provider: "mock", apiKey: "test", model: "mock" }));
  });
  await page.goto("/");
  await page.getByTestId("policy-input").fill(
    `create policy "read projects" on public.projects for select using (true);`
  );
  await page.getByTestId("check-policy").click();
  await expect(page.getByTestId("policy-issues")).toContainText("tenant_id");
  await expect(page.getByTestId("ai-review")).toContainText("Mock AI review");
  await expect(
    page.getByText("Choose a provider and paste your API key in Settings to enable live AI.")
  ).toHaveCount(0);
});

test("settings saves and clears the BYOK blob", async ({ page }) => {
  await page.goto("/settings");
  await page.getByTestId("provider-select").selectOption("openai");
  await expect(page.getByText("OpenAI API key")).toBeVisible();
  await expect(page.getByTestId("model-select")).toHaveValue("gpt-4o-mini");
  await page.getByTestId("api-key-input").fill("sk-test-123");
  await page.getByTestId("save-settings").click();
  const saved = await page.evaluate(() => localStorage.getItem("byok"));
  expect(JSON.parse(saved!)).toEqual({ provider: "openai", apiKey: "sk-test-123", model: "gpt-4o-mini" });
  await page.getByTestId("clear-settings").click();
  expect(await page.evaluate(() => localStorage.getItem("byok"))).toBeNull();
});
