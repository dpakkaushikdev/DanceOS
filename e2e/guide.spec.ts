import { test, expect, type Page } from "@playwright/test";

/**
 * The Guide (30 Nov 2026, the money · memberships · guide release): a `?` chip in
 * the top bar on every page opening "On this page", a Show me walkthrough over
 * the page's real controls, and a first-visit card that is shown once per page
 * and REMEMBERED ON THE ACCOUNT (profiles.guide), so a reload does not bring it
 * back. Plus the signed-out "Try the app" door on the welcome screen.
 *
 * The account is made with the admin API (`email_confirm: true`) and given a
 * profile row with the service role — the password-auth spec's technique — and
 * deleted in `finally`.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const adminHeaders = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  "Content-Type": "application/json",
};
const PASSWORD = "e2e-Passw0rd!";

async function createUserWithProfile(email: string): Promise<string> {
  const res = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`admin create failed: ${res.status} ${await res.text()}`);
  const { id } = (await res.json()) as { id: string };
  const p = await fetch(`${supabaseUrl}/rest/v1/profiles`, {
    method: "POST",
    headers: { ...adminHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({
      id,
      full_name: "Guide Tester",
      role: "user",
      city: "Pune",
      styles: ["Hip-Hop"],
      created_by: id,
      updated_by: id,
    }),
  });
  if (!p.ok) throw new Error(`profile insert failed: ${p.status} ${await p.text()}`);
  return id;
}

async function deleteUser(id: string) {
  await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...adminHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ deleted_at: new Date().toISOString() }),
  });
  await fetch(`${supabaseUrl}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: adminHeaders });
}

async function signIn(page: Page, email: string) {
  await page.goto("/login/email");
  const btn = page.getByRole("button", { name: "Sign in" });
  /* a fill before hydration is reset by React — fill until the button wakes */
  for (let i = 0; i < 20; i++) {
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    if (await btn.isEnabled()) break;
    await page.waitForTimeout(500);
  }
  await btn.click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

test.describe("the guide", () => {
  test("the chip opens On this page, Show me walks the page, and the first-visit card is remembered", async ({ page }) => {
    const email = `e2e-guide-${Date.now()}@example.com`;
    const id = await createUserWithProfile(email);
    try {
      await signIn(page, email);
      await page.goto("/pulse");

      /* the first visit to a registered page draws the card, once */
      const card = page.getByTestId("guide-first-visit");
      await expect(card).toBeVisible({ timeout: 15_000 });
      await page.getByTestId("guide-first-visit-dismiss").click();
      await expect(card).toHaveCount(0);

      /* ... and it is remembered on the account, not in this tab */
      await expect
        .poll(async () => {
          const r = await fetch(`${supabaseUrl}/rest/v1/profiles?select=guide&id=eq.${id}`, { headers: adminHeaders });
          const rows = (await r.json()) as { guide: Record<string, unknown> | null }[];
          return JSON.stringify(rows[0]?.guide ?? {});
        }, { timeout: 15_000 })
        .toContain("seen:pulse");
      await page.reload();
      await expect(page.getByTestId("guide-chip")).toBeVisible({ timeout: 15_000 });
      await expect(card).toHaveCount(0);

      /* the chip opens On this page with the page's own name and its actions */
      await page.getByTestId("guide-chip").click();
      const sheet = page.getByTestId("guide-sheet");
      await expect(sheet).toBeVisible();
      await expect(page.getByTestId("guide-sheet-title")).toHaveText("Pulse");
      await expect(page.getByTestId("guide-action").first()).toBeVisible();

      /* Show me walks the real controls, a step at a time, and closes */
      await page.getByTestId("guide-show-me").click();
      const tour = page.getByTestId("guide-tour");
      await expect(tour).toBeVisible();
      await expect(page.getByTestId("guide-tour-count")).toContainText("1");
      await expect(page.getByTestId("guide-tour-text")).not.toBeEmpty();
      const next = page.getByTestId("guide-tour-next");
      if (await next.count()) {
        await next.click();
        await expect(page.getByTestId("guide-tour-count")).toContainText("2");
      }
      await page.getByRole("button", { name: "Close the tour" }).click();
      await expect(tour).toHaveCount(0);
    } finally {
      await deleteUser(id);
    }
  });

  test("a stranger can try the app from the welcome screen", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("try-the-app")).toBeVisible();
  });
});
