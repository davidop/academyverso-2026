import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const argument = process.argv[2];
const fixtureMode = argument === '--fixture';
const issueNumber = fixtureMode ? 90001 : Number(argument?.replace(/^--issue=/, ''));

if ((!fixtureMode && !Number.isSafeInteger(issueNumber)) || (!fixtureMode && issueNumber <= 0)) {
  throw new Error('Usage: node presentation/planet-factory-site-smoke.mjs --fixture | --issue=<positive issue number>');
}

const fixtureObjects = Array.from({ length: 16 }, (_, index) => {
  const number = 90001 + index;
  return {
    issue_number: number,
    type: 'planeta',
    name: `Factory QA ${number}`,
    alias: 'Planet Factory QA',
    description: `Deterministic browser fixture ${number}`,
    issue_url: `https://github.com/davidop/academyverso-2026/issues/${number}`
  };
});

let server;
let siteUrl = process.env.PLANET_FACTORY_SITE_URL || 'https://davidop.github.io/academyverso-2026/';
if (fixtureMode) {
  const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web');
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const file = path.resolve(webRoot, relative);
      if (file !== webRoot && !file.startsWith(webRoot + path.sep)) throw new Error('Invalid path');
      const content = await readFile(file);
      const contentType = file.endsWith('.html') ? 'text/html; charset=utf-8'
        : /\.(?:m?js)$/.test(file) ? 'text/javascript; charset=utf-8'
          : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/octet-stream';
      response.writeHead(200, { 'content-type': contentType });
      response.end(content);
    } catch {
      response.writeHead(404);
      response.end('Not found');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  siteUrl = `http://127.0.0.1:${server.address().port}/`;
}

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl']
});
try {
  const results = [];
  for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));

    if (fixtureMode) {
      await page.route('**/api/objects', route => route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
        json: { objects: fixtureObjects }
      }));
      await page.route('**/api/health', route => route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
        json: { ok: true, database_connected: true, create_enabled: false, worldgen_enabled: true }
      }));
    }

    await page.goto(siteUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const expectedCount = fixtureMode ? fixtureObjects.length : undefined;
    await page.waitForFunction(count => {
      const actual = Number(document.querySelector('#count')?.textContent);
      return Number.isFinite(actual) && actual > 0 && (count === undefined || actual === count);
    }, expectedCount, { timeout: 30000 });

    if (fixtureMode) {
      assert.equal(await page.locator('#cards .body-card').count(), fixtureObjects.length,
        'Every API object should have a community card');
    }

    const card = page.locator(`#cards .body-card[data-issue-number="${issueNumber}"]`);
    await card.waitFor({ state: 'visible', timeout: 10000 });
    assert.ok(await card.isVisible(), `Issue #${issueNumber} should have a visible community card`);
    await card.click();
    await page.waitForSelector('#detail-dialog[open]');
    const issueHref = await page.locator('#detail-issue').getAttribute('href');
    assert.ok(issueHref?.endsWith(`/issues/${issueNumber}`), `Expected issue link for #${issueNumber}, got ${issueHref}`);
    assert.deepEqual(errors, [], `Unexpected browser errors at ${viewport.name}: ${errors.join('; ')}`);
    results.push({ viewport: viewport.name, card_visible: true, issue_href: issueHref });
    await page.close();
  }

  process.stdout.write(`${JSON.stringify({ ok: true, mode: fixtureMode ? 'fixture' : 'live', issue_number: issueNumber, results })}\n`);
} finally {
  await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
}
