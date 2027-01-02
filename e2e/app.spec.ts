import { readFile } from 'node:fs/promises';
import { devices, expect, test, type Page } from '@playwright/test';

const plan = (page: Page) =>
  page.getByRole('img', { name: 'Floor plan' }).or(page.getByLabel('Floor plan'));
const items = (page: Page) => page.locator('.plan-canvas [data-kind="item"]');
const view = (page: Page, name: string) =>
  page.getByRole('group', { name: 'View' }).getByRole('button', { name, exact: true }).click();

/** Starts from a template, on the plan alone as that is quicker to draw. */
async function start(page: Page, template: RegExp) {
  await page.goto('/');
  await page.getByRole('button', { name: template }).click();
  await view(page, 'Plan');
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('draw a room, furnish it, and find it again after a reload', async ({ page }) => {
  await start(page, /Empty plan/);
  await page.keyboard.press('r');
  const box = (await plan(page).first().boundingBox())!;
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;
  await page.mouse.click(...at(0.35, 0.3));
  await page.mouse.move(...at(0.6, 0.6));
  await page.mouse.click(...at(0.65, 0.7));
  await page.keyboard.press('v');
  await page.mouse.click(...at(0.45, 0.4));

  const inspector = page.locator('.inspector');
  await inspector.getByLabel('Name').fill('Bedroom');
  await page.keyboard.press('Enter');
  await inspector.getByRole('button', { name: 'Furnish' }).click();
  await expect(items(page).first()).toBeVisible();
  const count = await items(page).count();
  expect(count).toBeGreaterThan(3);

  await page.keyboard.press('Control+z');
  await expect(items(page)).toHaveCount(0);
  await page.keyboard.press('Control+Shift+z');
  await expect(items(page)).toHaveCount(count);

  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(items(page)).toHaveCount(count);
  await expect(page.locator('.plan-canvas')).toContainText('Bedroom');
});

test('place and move furniture with the pointer', async ({ page }) => {
  await start(page, /Studio/);
  const before = await items(page).count();
  await page.keyboard.press('f');
  await page.getByRole('button', { name: /^Plants/ }).click();
  await expect(page.getByRole('button', { name: 'Cactus' })).toBeVisible();
  await page.getByRole('button', { name: 'All categories' }).click();
  await expect(page.getByRole('button', { name: /^Plants/ })).toBeFocused();
  await page.getByLabel('Search the catalogue').fill('armchair');
  await page.getByRole('button', { name: 'Armchair' }).click();
  const box = (await plan(page).first().boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(middle.x - 10, middle.y);
  await page.mouse.click(middle.x, middle.y);
  await expect(items(page)).toHaveCount(before + 1);

  const chair = page.locator('.plan-canvas [data-kind="item"].selected');
  const from = (await chair.boundingBox())!;
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 60, middle.y - 30, { steps: 5 });
  await page.mouse.up();
  const to = (await chair.boundingBox())!;
  expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(20);
  expect(to.width).toBeCloseTo(from.width, 0);
});

test('furnish with the keyboard alone', async ({ page }) => {
  await start(page, /Studio/);
  const before = await items(page).count();
  await page.keyboard.press('f');
  await page.getByLabel('Search the catalogue').fill('armchair');
  await page.getByRole('button', { name: 'Armchair' }).press('Enter');
  await expect(items(page)).toHaveCount(before + 1);
  const chair = page.locator('.plan-canvas [data-kind="item"].selected');
  const from = (await chair.boundingBox())!;
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  expect((await chair.boundingBox())!.x).toBeLessThan(from.x - 5);
  await page.keyboard.press('Delete');
  await expect(items(page)).toHaveCount(before);
  await page.keyboard.press('n');
  await expect(page.locator('.inspector')).toBeVisible();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('see the home in 3D and walk through it', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, '3D');
  const scene = page.getByRole('region', { name: '3D view' });
  await expect(scene.locator('canvas')).toBeVisible();
  await scene.getByRole('button', { name: 'Walk' }).click();
  await expect(page.locator('.walk-pad')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.walk-pad')).toHaveCount(0);
});

test('step into a room and see things up close', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, 'Plan');
  await page.getByRole('button', { name: 'Inside', exact: true }).click();
  const scene = page.getByRole('region', { name: '3D view' });
  await expect(scene.getByRole('img', { name: 'Map of this floor' })).toBeVisible();
  // The canvas starts small, so its surroundings are measured instead.
  const box = (await scene.boundingBox())!;
  const back = scene.getByRole('button', { name: 'Step back' });
  const spots = [0.72, 0.6, 0.5].flatMap((y) => [0.3, 0.5, 0.7].map((x) => [x, y] as const));
  for (const [x, y] of spots) {
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    const shown = await back.waitFor({ timeout: 1500 }).then(
      () => true,
      () => false,
    );
    if (shown) break;
  }
  await expect(back).toBeVisible();
  await scene.getByRole('button', { name: 'Change' }).click();
  await expect(page.getByLabel('Width')).toBeVisible();
  await back.click();
  await expect(back).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.walk-pad')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a real product has its own price, link and budget', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Studio/ }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const box = (await page.locator('.plan-item[data-id]').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole('button', { name: 'Real product' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Malm');
  await page.getByLabel('Link').fill('example.com/malm');
  await page.getByLabel(/^Price/).fill('1,299.50');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Open the shop page' })).toHaveAttribute(
    'href',
    'https://example.com/malm',
  );

  await page.getByRole('button', { name: 'List' }).click();
  await expect(page.getByRole('link', { name: /Malm/ })).toBeVisible();
  await page.getByLabel('Budget', { exact: true }).fill('1000');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/299\.50 over budget/)).toBeVisible();
  await page.getByLabel('I already have Malm').check();
  await expect(page.getByText(/1,000\.00 left/)).toBeVisible();
});

test('try another version and compare the two', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Studio/ }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Homes' }).click();
  await page.getByRole('button', { name: 'Try another version' }).click();
  await expect(page.getByLabel('Name of this home')).toHaveValue('Studio – version 2');
  const box = (await page.locator('.plan-item[data-id]').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press('Delete');

  await page.getByRole('button', { name: 'Homes' }).click();
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('img', { name: 'Plan of Studio', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Building work' }).click();
  await expect(page.getByText(/walls, doors and windows of these two are the same/)).toBeVisible();
  await page.getByRole('button', { name: 'Side by side' }).click();
  const original = page.getByRole('region', { name: 'Second home' });
  await expect(original.getByText('Nothing', { exact: true })).toBeHidden();
  await original.getByRole('button', { name: 'Open this one' }).click();
  await expect(page.getByLabel('Name of this home')).toHaveValue('Studio');
});

test('see what has to be built for another version', async ({ page }) => {
  await start(page, /Studio/);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Homes' }).click();
  await page.getByRole('button', { name: 'Try another version' }).click();
  await expect(page.getByLabel('Name of this home')).toHaveValue('Studio – version 2');
  const home = (await page.locator('.plan-room').first().boundingBox())!;
  await page.keyboard.press('w');
  await page.mouse.click(home.x + home.width * 0.45, home.y);
  await page.mouse.click(home.x + home.width * 0.45, home.y + home.height * 0.4);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Homes' }).click();
  await page.getByRole('button', { name: 'Compare' }).click();
  await page.getByRole('button', { name: 'Building work' }).click();
  await expect(page.getByRole('cell', { name: /^Build wall/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Building work/ })).toBeVisible();
  await page.getByRole('button', { name: 'Swap' }).click();
  await expect(page.getByRole('cell', { name: /^Take down wall/ })).toBeVisible();
});

test('export a drawing for CAD programs', async ({ page }) => {
  await start(page, /Family house/);
  await page.getByRole('button', { name: 'Export' }).click();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: /^CAD drawing/ }).click();
  const download = await file;
  expect(download.suggestedFilename()).toBe('Family house.dxf');
  const text = await readFile(await download.path(), 'latin1');
  expect(text).toMatch(/\$ACADVER\r\n1\r\nAC1009/);
  expect(text).toMatch(/EOF\r\n$/);
  await expect(page.getByText('One unit in the drawing is a millimetre.')).toBeVisible();
});

test('hang a picture of your own', async ({ page }) => {
  await start(page, /Studio/);
  await page.getByRole('button', { name: 'Furnish', exact: true }).click();
  await page.getByRole('searchbox').fill('your picture');
  await page.getByRole('button', { name: /^Your picture, framed/ }).click();
  const room = (await page.locator('.plan-room').first().boundingBox())!;
  await page.mouse.click(room.x + room.width * 0.4, room.y + 12);
  await expect(page.getByLabel('Width')).toHaveValue('0.50 m');
  // A tall picture, so the frame has to turn upright.
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [300, 600];
    canvas.getContext('2d')!.fillRect(0, 0, 300, 300);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.getByLabel('Picture for this frame').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: Buffer.from(picture, 'base64'),
  });
  await expect(page.getByRole('img', { name: 'Your picture' })).toBeVisible();
  await expect(page.getByLabel('Height')).toHaveValue('0.50 m');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await view(page, 'Plan');
  await page.locator('.plan-item', { hasText: 'Your picture' }).click({ force: true });
  await expect(page.getByRole('img', { name: 'Your picture' })).toBeVisible();

  await page.getByLabel('Picture for this frame').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('no picture'),
  });
  await expect(page.getByText(/cannot be read/)).toBeVisible();
  await page.getByRole('button', { name: 'Take out' }).click();
  await expect(page.getByRole('button', { name: 'Choose a picture' })).toBeVisible();
});

test('plan a kitchen that fits the room', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Family house/ }).click();
  await page.getByRole('button', { name: 'Furnish', exact: true }).click();
  await page.getByRole('button', { name: /^Kitchen/ }).click();
  await page.getByRole('button', { name: 'Plan a kitchen' }).click();
  await page.getByRole('button', { name: 'L-shape' }).click();
  const panel = page.getByRole('complementary', { name: 'Plan a kitchen' });
  await expect(panel.getByText('Corner cabinet, 95 cm')).toBeVisible();
  await panel.getByLabel('Dishwasher').uncheck();
  await expect(panel.getByText('Dishwasher, 60 cm')).toBeHidden();
  await panel.getByRole('button', { name: 'Navy' }).click();
  await expect(panel.getByRole('button', { name: 'Navy' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.getByText('Corner cabinet, 95 cm')).toHaveCount(2);
});

test('plan sockets and switches for a floor', async ({ page }) => {
  await start(page, /Family house/);
  await view(page, 'Plan');
  await page.getByRole('button', { name: 'Electrical', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Electrical' });
  await expect(panel.getByText(/No light switch/).first()).toBeVisible();
  await panel.getByRole('button', { name: 'Plan this floor' }).click();
  await expect(panel.getByText(/No light switch/)).toHaveCount(0);
  await expect(panel.getByLabel('Nothing missing')).toHaveCount(3);
  expect(await page.locator('.plan-symbol').count()).toBeGreaterThan(12);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.plan-symbol')).toHaveCount(0);
});

test('see when the sun shines into a room', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, 'Plan');
  await page.getByRole('button', { name: 'Sun', exact: true }).click();
  await page.getByLabel('Near').selectOption('London');
  await expect(page.getByLabel('Latitude')).toHaveValue('51.5°');
  await page.getByLabel('Month').selectOption('December');
  const panel = page.getByRole('complementary', { name: 'Sunlight' });
  await expect(panel.getByText(/^\d+ h/)).toBeVisible();
  await expect(panel.getByText('No windows')).toBeVisible();
  await page.getByLabel('Time of the sun').fill('12');
  await expect(page.locator('.plan-sun path').first()).toBeAttached();
  await page.getByLabel('Time of the sun').fill('2');
  await expect(page.locator('.plan-sun path')).toHaveCount(0);

  const compass = (await page.locator('.compass').boundingBox())!;
  await page.mouse.click(compass.x + compass.width - 8, compass.y + compass.height / 2);
  await expect(page.getByLabel('North')).toHaveValue('90°');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('North')).toHaveValue('0°');
});

test('curve a wall and put a window in it', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, 'Plan');
  const walls = await page.locator('.plan-wall').count();
  // The wall behind the kitchen, above its middle.
  const boxes = await page.locator('.plan-wall').evaluateAll((all) =>
    all
      .map((w) => w.getBoundingClientRect())
      .filter((b) => b.height > b.width)
      .map((b) => ({ x: b.x + b.width / 2, y: b.y + b.height * 0.2 })),
  );
  const right = boxes.reduce((p, q) => (q.x > p.x ? q : p));
  await page.mouse.click(right.x, right.y);
  const handle = (await page.locator('[data-bend] circle').first().boundingBox())!;
  const [x, y] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText('Along the curve')).toBeVisible();
  await expect(page.locator('.plan-wall')).toHaveCount(walls);

  await page.getByLabel('Curve depth').fill('0.8');
  await page.getByLabel('Curve depth').press('Enter');
  const openings = await page.locator('.plan-opening').count();
  const id = await page.locator('.plan-wall.selected').getAttribute('data-id');
  await page.getByRole('button', { name: 'Windows', exact: true }).click();
  await page.getByRole('button', { name: /Casement window/ }).click();
  // The panel moves the plan, so this waits until the wall stands still.
  const curve = page.locator(`.plan-wall[data-id="${id}"]`);
  const box = (await curve.boundingBox())!;
  await curve.click({ position: { x: box.width - 4, y: box.height / 2 } });
  await expect(page.locator('.plan-opening')).toHaveCount(openings + 1);
  await expect(page.locator('.plan-wall')).toHaveCount(walls);
});

test('let the roof come down into a room', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, 'Plan');
  // A free spot on the floor, between the bed and the bathroom.
  const room = (await page.locator('.plan-room').first().boundingBox())!;
  await page.mouse.click(room.x + room.width * 0.5, room.y + room.height * 0.38);
  await page.getByText('Ceiling', { exact: true }).click({ timeout: 8000 });
  await page.getByLabel('Sloped ceilings under the roof').check();
  await expect(page.getByText(/At least 2.00 m high/)).toBeVisible();
  await page.getByLabel('Pitch').fill('50');
  await page.getByLabel('Pitch').press('Enter');
  await page.getByRole('button', { name: 'One', exact: true }).click();
  await view(page, '3D');
  await page.getByRole('button', { name: 'Roof', exact: true }).click();
  await page.getByRole('button', { name: 'Close properties' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('draw a garden around a home', async ({ page }) => {
  await start(page, /Studio/);
  await view(page, 'Plan');
  await page.getByRole('button', { name: 'Garden', exact: true }).click();
  const home = (await page.locator('.plan-wall').first().boundingBox())!;
  const [x, y] = [home.x, home.y];
  const areas = page.locator('.plan-area');

  // A rectangle, in one stroke.
  await page.getByRole('button', { name: 'Terrace' }).click();
  await page.mouse.move(x + 40, y - 20);
  await page.mouse.down();
  await page.mouse.move(x + 200, y - 90, { steps: 4 });
  await page.mouse.up();
  await expect(areas).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Terrace' })).toBeVisible();

  // Corner by corner, back to the first one.
  await page.getByRole('button', { name: 'Flower bed' }).click();
  for (const [dx, dy] of [
    [-20, 20],
    [-90, 20],
    [-90, 120],
    [-20, 20],
  ] as const) {
    await page.mouse.click(x + dx, y + dy);
  }
  await expect(areas).toHaveCount(2);
  await expect(page.locator('[data-corner]')).toHaveCount(3);

  // A path ends where it is clicked twice.
  await page.getByRole('button', { name: 'Path' }).click();
  await page.mouse.click(x + 20, y - 100);
  await page.mouse.dblclick(x - 100, y - 100);
  await expect(areas).toHaveCount(3);
  await expect(page.getByLabel('Width')).toHaveValue('1.20 m');

  // A new corner comes from the middle of a side.
  const middle = (await page.locator('[data-between]').first().boundingBox())!;
  await page.mouse.move(middle.x + 4, middle.y + 4);
  await page.mouse.down();
  await page.mouse.move(middle.x, middle.y - 30, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('[data-corner]')).toHaveCount(3);

  await page.keyboard.press('Delete');
  await expect(areas).toHaveCount(2);
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Undo' }).click();
  await expect(areas).toHaveCount(0);

  await page.getByRole('button', { name: 'Make a garden' }).click();
  await expect(areas).toHaveCount(4);
  await page.locator('.areas button', { hasText: 'Lawn' }).click();
  await page.getByText('Edge', { exact: true }).click();
  await page.getByRole('button', { name: 'Fence', exact: true }).click();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.getByText('Fence, 110 cm')).toBeVisible();
});

test('a dormer gives an attic more headroom', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Attic flat/ }).click();
  await view(page, 'Plan');
  await expect(page.locator('.plan-item title', { hasText: /ormer$/ })).toHaveCount(2);
  const room = page.locator('[data-kind="room"]').first();
  /** Clicks in the living room, in metres from its corner. */
  const clickAt = async (x: number, y: number) => {
    const box = (await room.boundingBox())!;
    await page.mouse.click(box.x + (box.width * x) / 5.8, box.y + (box.height * y) / 6.6);
  };
  await clickAt(4.6, 3.3);
  const high = page.locator('dt', { hasText: 'At least 2.00 m high' }).locator('+ dd');
  await expect(high).toBeVisible();
  const before = parseFloat((await high.textContent())!);
  await page.getByText('Ceiling', { exact: true }).click();
  await page.getByRole('button', { name: 'Dormer', exact: true }).click();
  await clickAt(4.7, 1.2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.plan-item title', { hasText: /ormer$/ })).toHaveCount(3);
  await clickAt(4.6, 3.3);
  await expect(high).toBeVisible();
  expect(parseFloat((await high.textContent())!)).toBeGreaterThan(before);
  await view(page, '3D');
  await page.getByRole('button', { name: 'Roof', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Roof' })).toBeVisible();
});

test('a presentation has pictures, plans and the list', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    window.print = () => document.body.classList.add('printed');
  });
  await page.getByRole('button', { name: /Studio/ }).click();
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('button', { name: /^Presentation/ }).click();
  await page.getByRole('button', { name: 'Make presentation' }).click();
  await expect(page.locator('body.printed')).toBeVisible({ timeout: 20_000 });
  const pages = page.locator('.print-pages');
  await expect(pages.locator('.cover img')).toHaveCount(1);
  expect(await pages.locator('figure img').count()).toBeGreaterThan(0);
  await expect(pages.getByText('Sizes and finishes')).toHaveCount(1);
  await expect(pages.getByText('Shopping list')).toHaveCount(1);
  // The app is as it was, and the pages go when printing is over.
  await expect(page.getByRole('button', { name: 'Roof' })).toHaveAttribute('aria-pressed', 'false');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(pages).toHaveCount(0);
});

test('the layout check finds a blocked door and solves it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Empty plan/ }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const plan = page.locator('.plan-canvas');
  const box = (await plan.boundingBox())!;
  const at = (x: number, y: number) =>
    [box.x + box.width / 2 + x, box.y + box.height / 2 + y] as const;
  await page.keyboard.press('r');
  await page.mouse.click(...at(-150, -120));
  await page.mouse.click(...at(150, 120));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText(/^No way into/)).toBeVisible();

  await page.getByRole('button', { name: 'Doors', exact: true }).click();
  await page.getByRole('button', { name: /Panel door/ }).click();
  await page.mouse.click(...at(0, 112));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText('No problems found')).toBeVisible();

  // A chest where the door swings.
  await page.getByRole('button', { name: 'Furnish', exact: true }).click();
  await page.getByPlaceholder(/search/i).fill('chest of drawers');
  await page.getByRole('button', { name: /^Chest of drawers/ }).click();
  await page.mouse.click(...at(0, 70));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await page.getByText('A door hits the chest of drawers').click();
  await expect(page.locator('.plan-issues .chosen')).toHaveCount(1);
  await page.getByRole('button', { name: 'Open it the other way' }).click();
  await expect(page.getByText('A door hits the chest of drawers')).toBeHidden();
});

test('export a design, open it again and share it', async ({ page, browser }) => {
  await start(page, /Studio/);
  const count = await items(page).count();
  await page.getByRole('button', { name: 'Export' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Design file/ }).click(),
  ]);
  const path = (await file.path())!;
  expect(JSON.parse(await readFile(path, 'utf8')).version).toBe(1);
  const [drawing] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Plan as a drawing/ }).click(),
  ]);
  expect(await readFile((await drawing.path())!, 'utf8')).toContain('<svg');

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: /Link to share/ }).click();
  await expect(page.getByText('The link was copied.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const other = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const friend = await other.newPage();
  await friend.goto(link);
  await expect(items(friend)).toHaveCount(count);
  await friend.getByRole('button', { name: 'Homes' }).click();
  await friend.locator('input[type=file]').setInputFiles(path);
  await expect(items(friend)).toHaveCount(count);
  await other.close();
});

test.describe('on a phone', () => {
  const { viewport, userAgent, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test('furniture can be placed with a finger', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Studio/ }).tap();
    const fits = () => document.documentElement.scrollWidth <= window.innerWidth;
    expect(await page.evaluate(fits)).toBe(true);
    const before = await items(page).count();
    await page.getByRole('navigation').getByRole('button', { name: 'Furnish' }).tap();
    await page.getByRole('button', { name: /^Living/ }).tap();
    await page.locator('.tile').first().tap();
    const box = (await plan(page).first().boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(items(page)).toHaveCount(before + 1);
  });
});
