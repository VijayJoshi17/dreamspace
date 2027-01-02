import { expect, test, type BrowserContext, type Page } from '@playwright/test';

interface Row {
  id: string;
  home: unknown;
  deleted: boolean;
  revision: number;
  updated_at: string;
}

/** Answers for Supabase, with one account that several browsers can share. */
async function serve(context: BrowserContext, rows: Map<string, Row>) {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  // A build with the settings of the real project must not reach it from here.
  await context.route(/supabase\.co/, (route) => route.abort());
  await context.route('http://localhost:54321/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (json: unknown, status = 200) => route.fulfill({ status, headers, json });
    const body = request.postDataJSON() as Partial<Row> | null;
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith('/otp')) return reply({});
    if (url.pathname.endsWith('/logout')) return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith('/token')) {
      return reply({
        access_token: 'token',
        refresh_token: 'refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'anna', email: 'anna@example.com', aud: 'authenticated' },
      });
    }
    const write = (row: Omit<Row, 'updated_at'>) => {
      const saved = { ...row, updated_at: new Date().toISOString() };
      rows.set(row.id, saved);
      return saved;
    };
    const one = request.headers().accept?.includes('vnd.pgrst.object');
    if (request.method() === 'POST') {
      return reply(write({ id: body!.id!, home: body!.home, deleted: false, revision: 1 }), 201);
    }
    const id = url.searchParams.get('id')?.slice(3);
    const revision = url.searchParams.get('revision')?.slice(3);
    let found = [...rows.values()].filter(
      (r) => (!id || r.id === id) && (!revision || r.revision === Number(revision)),
    );
    if (request.method() === 'PATCH') {
      found = found.map((r) =>
        write({
          id: r.id,
          home: body!.deleted ? null : body!.home,
          deleted: body!.deleted === true,
          revision: r.revision + 1,
        }),
      );
    }
    return reply(one ? found[0] : found);
  });
}

async function signIn(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill('anna@example.com');
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByText('We sent a link to')).toBeVisible();
  // Where the link in the email ends up.
  await page.goto('/?code=from-the-email');
}
const closeDialog = (page: Page) =>
  page.locator('dialog[open]').getByRole('button', { name: 'Close', exact: true }).click();

test('sign in by email and find a home on another device', async ({ browser }) => {
  const rows = new Map<string, Row>();
  const desk = await browser.newContext();
  await serve(desk, rows);
  const page = await desk.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: /Apartment/ }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await page.getByLabel('Name of this home').fill('Canal street');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await signIn(page);
  // The whole app starts again first, with its 3D view, which is slow without a graphics card.
  await expect(page.getByText('Saved online')).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/$/);

  const phone = await browser.newContext();
  await serve(phone, rows);
  const other = await phone.newPage();
  await other.goto('/');
  await closeDialog(other);
  await signIn(other);
  await other.getByRole('button', { name: /^Canal street/ }).click();
  await expect(other.locator('.plan-canvas')).toContainText('Kitchen');

  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await closeDialog(page);
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByLabel('Name of this home')).toHaveValue('Canal street');
  await desk.close();
  await phone.close();
});

test('a sign-in link opened in another browser says what to do', async ({ page, context }) => {
  await serve(context, new Map());
  await page.goto('/?code=from-the-email');
  await expect(page.getByRole('alert').getByText(/only works in the browser/)).toBeVisible();
});
