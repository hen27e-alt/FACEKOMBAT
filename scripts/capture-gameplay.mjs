import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const baseURL = 'http://127.0.0.1:4173';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173'], {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});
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
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  await page.getByRole('button', { name: /התחל קרב ניסיון/ }).click();
  await page.waitForSelector('#fighters-grid .fighter-card');
  await page.getByRole('button', { name: /לזירה/ }).click();
  await page.waitForSelector('#game-canvas');
  await page.waitForTimeout(1800);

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

  if (errors.length) throw new Error('Browser runtime errors: ' + errors.join(' | '));
  await context.close();
  console.log('Gameplay video captured successfully.');
} finally {
  if (browser) await browser.close();
  server.kill();
}
