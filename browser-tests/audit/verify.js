// Exercise the generated file in an isolated context. Never read a reviewer's storage.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const report = JSON.parse(readFileSync('visual-audit/report.json'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL('visual-audit/index.html').href);
  let count = 0;
  for (const run of report.runs) {
    assert(!run.failure, run.failure);
    assert(run.steps.length);
    for (const s of run.steps) {
      for (const file of [s.image, s.full].filter(Boolean)) {
        const [w, h] = await page.evaluate(async (path) => {
          const image = new Image();
          image.src = path;
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        }, file);
        assert(
          file === s.full ? w >= run.width && h >= run.height : w === run.width && h === run.height,
          file,
        );
        count++;
      }
    }
  }
  assert.equal(
    await page.locator('#jump option').count(),
    new Set(report.runs.flatMap((r) => r.steps.map((s) => r.id + '.' + s.number))).size,
  );
  const phone = page.locator('main img').last();
  assert.match(await phone.getAttribute('src'), /\/max\//);
  await page.check('#regular');
  assert.match(await phone.getAttribute('src'), /\/iphone\//);
  await page.fill('[name=good]', 'Example');
  await page.selectOption('[name=priority]', 'High');
  await page.click('#next');
  assert.equal(await page.inputValue('[name=good]'), '');
  await page.click('#prev');
  await page.reload();
  assert.equal(await page.inputValue('[name=good]'), 'Example');
  assert.equal(await page.inputValue('[name=priority]'), 'High');
  for (const ext of ['json', 'md']) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#' + ext)]);
    const data = readFileSync(await file.path(), 'utf8');
    assert(data.includes('Example') && data.includes('High') && data.includes(report.sha));
    if (ext === 'json') assert.equal(JSON.parse(data).steps[0].good, 'Example');
  }
  const [popup] = await Promise.all([page.waitForEvent('popup'), phone.click()]);
  await popup.waitForLoadState();
  assert(popup.url().endsWith('.png'));
  assert.deepEqual(errors, []);
  console.log(count + ' PNGs decoded and gallery checks passed');
} finally {
  await browser.close();
}
