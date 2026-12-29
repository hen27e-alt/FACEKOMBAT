import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const baseURL = 'http://127.0.0.1:4173';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173'], {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

async function assertHidden(page, selector, label) {
  const visible = await page.locator(selector).isVisible().catch(() => false);
  if (visible) throw new Error(`${label} (${selector}) should be hidden but is visible`);
}

async function assertVisible(page, selector, label) {
  const visible = await page.locator(selector).isVisible().catch(() => false);
  if (!visible) throw new Error(`${label} (${selector}) should be visible but is hidden`);
}

async function runUpgradesFlow(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.locator('#upgrades-button').click();
  await page.waitForSelector('#upgrades-menu:not(.hidden)');
  await page.waitForSelector('#upgrades-list .upgrade-row');
  const rowCount = await page.locator('#upgrades-list .upgrade-row').count();
  if (rowCount < 10) throw new Error(`Expected many upgrade rows (one per pilot fighter), got ${rowCount}`);
  // With 0 currency the buy buttons must all be disabled (no free upgrades).
  const firstBuyDisabled = await page.locator('.upgrade-buy').first().isDisabled();
  if (!firstBuyDisabled) throw new Error('Upgrade buy button should be disabled at 0 currency');
  await page.locator('#upgrades-back').click();
  await page.waitForSelector('#main-menu:not(.hidden)');
}

async function run3DFlow(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  await page.getByRole('button', { name: /התחל קרב ניסיון/ }).click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  await page.getByRole('button', { name: /לזירה/ }).click();
  await page.waitForSelector('#game-canvas');
  await page.waitForTimeout(1800);

  // Inspector check: 3D mode must show the 2v2-only HUD elements as hidden.
  await assertHidden(page, '#tag-button', '3D mode tag-button');
  await assertHidden(page, '#bench-row', '3D mode bench-row');

  const stick = await page.locator('#joystick').boundingBox();
  if (!stick) throw new Error('Joystick is not visible');
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
  await page.mouse.down();
  await page.mouse.move(stick.x + stick.width / 2 + 34, stick.y + stick.height / 2 - 22, { steps: 12 });
  await page.waitForTimeout(1700);
  await page.mouse.up();

  for (let i = 0; i < 3; i++) {
    await page.locator('#attack-button').click();
    await page.waitForTimeout(650);
  }
  await page.locator('#jump-button').click();
  await page.waitForTimeout(1400);
  await page.locator('#attack-button').click();
  await page.waitForTimeout(1800);

  await page.locator('#exit-game').click();
  await page.waitForSelector('#fighter-menu:not(.hidden)');
}

async function run2DFlow(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  await page.waitForSelector('.mode-card[data-mode="2d"]');
  await page.locator('.mode-card[data-mode="2d"]').click();
  await page.locator('#launch-button').click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  const cards = page.locator('#fighters-grid .fighter-card');
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.locator('#fighter-confirm').click();
  await page.waitForSelector('#game-canvas');
  await page.waitForTimeout(1800);

  // Inspector check: 2D mode must show the 2v2-only HUD elements, and hide the
  // 3D-only hospital-prop interact button.
  await assertHidden(page, '#interact-button', '2D mode interact-button');
  await assertVisible(page, '#tag-button', '2D mode tag-button');
  await assertVisible(page, '#bench-row', '2D mode bench-row');

  for (let i = 0; i < 3; i++) {
    await page.locator('#attack-button').click();
    await page.waitForTimeout(650);
  }
  await page.locator('#jump-button').click();
  await page.waitForTimeout(900);
  await page.locator('#tag-button').click();
  await page.waitForTimeout(900);
  await assertVisible(page, '#assist-button', '2D mode assist-button');
  await page.locator('#assist-button').click();
  await page.waitForTimeout(900);
  await page.locator('#attack-button').click();
  await page.waitForTimeout(1200);

  await page.locator('#exit-game').click();
  await page.waitForSelector('#fighter-menu:not(.hidden)');
}

let browser;
try {
  await mkdir('artifacts/gameplay-video', { recursive: true });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(baseURL);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error('Vite preview server did not become ready');

  browser = await chromium.launch({ headless: true, args: ['--use-gl=swiftshader'] });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: 'artifacts/gameplay-video', size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await runUpgradesFlow(page);
  await run3DFlow(page);
  await run2DFlow(page);

  if (errors.length) throw new Error('Browser runtime/console errors: ' + errors.join(' | '));
  await context.close();
  console.log('Gameplay video captured successfully (upgrades + 3D + 2D flows, no console errors).');
} finally {
  if (browser) await browser.close();
  server.kill();
}
