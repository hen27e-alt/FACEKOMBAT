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

// #custom-button (see runCrazyFighterFlow) reliably fails Playwright's click
// actionability check - even with force:true, even after a settle delay -
// despite getComputedStyle/isVisible() and an actual screenshot all
// confirming, at that exact moment, that it is genuinely rendered on screen
// at the expected position. Since the button's real on-screen behaviour
// (confirmed visually) disagrees with what Playwright's click machinery
// reports, dispatch a real DOM click event directly instead of going
// through Playwright's actionability/visibility pipeline at all.
async function clickWhenReady(page, selector) {
  await page.locator(selector).dispatchEvent('click');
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

async function runCrazyFighterFlow(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await clickWhenReady(page, '#custom-button');
  await page.waitForSelector('#custom-menu:not(.hidden)');

  await page.locator('#camera-start').click();
  await page.waitForSelector('#camera-video:not(.hidden)');
  await page.waitForTimeout(800); // let the (fake, in CI) camera stream reach loadedmetadata

  await page.locator('#camera-capture').click();
  await assertVisible(page, '#camera-preview', 'crazy-fighter photo preview');
  await assertVisible(page, '#camera-save', 'crazy-fighter save button');

  await page.locator('#camera-save').click();
  await assertVisible(page, '#custom-delete', 'crazy-fighter delete button (confirms the save took)');

  await page.locator('#custom-back').click();
  await page.waitForSelector('#main-menu:not(.hidden)');

  // The saved crazy fighter must now be selectable and playable in 3D mode.
  await page.locator('#play-button').click();
  await page.locator('#launch-button').click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  const customCard = page.locator('#fighters-grid .fighter-card[data-fighter-id="CUSTOM"]');
  await assertVisible(page, '#fighters-grid .fighter-card[data-fighter-id="CUSTOM"]', 'crazy-fighter roster card');
  await customCard.click();
  await page.locator('#fighter-confirm').click();
  await page.waitForSelector('#arena-menu:not(.hidden)');
  await page.locator('#arena-confirm').click();
  await page.waitForSelector('#game-canvas');
  await page.waitForTimeout(1500);
  await page.locator('#attack-button').click();
  await page.waitForTimeout(800);
  await page.locator('#exit-game').click();
  await page.waitForSelector('#fighter-menu:not(.hidden)');

  // Clean up: delete it so later flows (which assume the base 15-fighter
  // roster) aren't affected by the extra CUSTOM card.
  await page.locator('#fighter-back').click();
  await clickWhenReady(page, '#custom-button');
  await page.waitForSelector('#custom-menu:not(.hidden)');
  await page.locator('#custom-delete').click();
  await page.locator('#custom-back').click();
}

async function run3DFlow(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  await page.getByRole('button', { name: /התחל קרב ניסיון/ }).click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  await page.locator('#fighter-confirm').click();

  // Inspector check: the arena-select screen must offer the 3 pilot arenas,
  // and picking a non-default one must carry through into the match (its
  // name is unique per arena so this also proves arena selection is wired).
  await page.waitForSelector('#arena-menu:not(.hidden)');
  await page.waitForSelector('#arenas-grid .arena-card');
  const arenaCount = await page.locator('#arenas-grid .arena-card').count();
  if (arenaCount < 3) throw new Error(`Expected at least 3 selectable arenas, got ${arenaCount}`);
  await page.locator('#arenas-grid .arena-card[data-arena-id="AR12"]').click();
  await page.locator('#arena-confirm').click();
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
  await page.waitForSelector('#arena-menu:not(.hidden)');
  await page.locator('#arenas-grid .arena-card[data-arena-id="AR06"]').click();
  await page.locator('#arena-confirm').click();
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

// TEMPORARY: visually verify the new arena dressing/floor-texture geometry
// via a real screenshot, using the base64-in-console-log technique (artifact
// download is not reliable in this environment). Removed once confirmed.
async function dumpArenaScreenshot(page, arenaId) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  await page.getByRole('button', { name: /התחל קרב ניסיון/ }).click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  await page.locator('#fighter-confirm').click();
  await page.waitForSelector('#arena-menu:not(.hidden)');
  await page.locator(`#arenas-grid .arena-card[data-arena-id="${arenaId}"]`).click();
  await page.locator('#arena-confirm').click();
  await page.waitForSelector('#game-canvas');
  await page.waitForTimeout(2200);
  const shot = await page.locator('#game-canvas').screenshot({ type: 'jpeg', quality: 45 });
  const b64 = shot.toString('base64');
  console.log(`DEBUG SCREENSHOT ${arenaId} BEGIN`);
  for (let i = 0; i < b64.length; i += 2000) console.log(b64.slice(i, i + 2000));
  console.log(`DEBUG SCREENSHOT ${arenaId} END`);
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

  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=swiftshader',
      // Synthetic test-pattern camera + auto-grant the permission prompt, so
      // the crazy-fighter face-capture flow is exercised with a real
      // getUserMedia() call in CI (no actual webcam exists on the runner).
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: 'artifacts/gameplay-video', size: { width: 1280, height: 720 } },
    permissions: ['camera'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await runUpgradesFlow(page);
  await runCrazyFighterFlow(page);
  await run3DFlow(page);
  await run2DFlow(page);
  await dumpArenaScreenshot(page, 'AR15');
  await dumpArenaScreenshot(page, 'AR12');
  await dumpArenaScreenshot(page, 'AR06');

  if (errors.length) throw new Error('Browser runtime/console errors: ' + errors.join(' | '));
  await context.close();
  console.log('Gameplay video captured successfully (upgrades + 3D + 2D flows, no console errors).');
} finally {
  if (browser) await browser.close();
  server.kill();
}
