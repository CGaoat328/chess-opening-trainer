// Exercise the generated file in an isolated context. Never read a reviewer's storage.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2] || 'visual-audit';
const report = JSON.parse(readFileSync(dir + '/report.json'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(dir + '/index.html').href);
  let count = 0;
  for (const run of report.runs) {
    assert(!run.failure, run.failure);
    assert(run.steps.length);
    for (const s of run.steps) {
      for (const file of [s.image, s.full].filter(Boolean)) {
        // Verify the actual PNG bytes separately from local-file URL loading.
        const bytes = readFileSync(dir + '/' + file);
        assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
        let dimensions;
        try {
          dimensions = await page.evaluate(async (base64) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + base64;
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          }, bytes.toString('base64'));
        } catch (error) {
          throw new Error('Cannot decode screenshot ' + file, { cause: error });
        }
        const [w, h] = dimensions;
        assert(
          file === s.full ? w >= run.width && h >= run.height : w === run.width && h === run.height,
          file,
        );
        count++;
      }
    }
  }
  const essentialCount = new Set(report.runs.flatMap(r => r.steps.filter(s => s.essential !== false).map(s => r.id + '.' + s.number))).size;
  assert.equal(await page.locator('#jump option').count(), essentialCount);
  await page.selectOption('#scope', 'all');
  assert.equal(
    await page.locator('#jump option').count(),
    new Set(report.runs.flatMap((r) => r.steps.map((s) => r.id + '.' + s.number))).size,
  );
  await page.selectOption('#scope', 'essential');
  if (report.runs.some(r => r.device === 'split' && r.id === report.runs[0].id)) {
    await page.check('#split');
    assert.match(await page.locator('main img').first().getAttribute('src'), /\/split\//);
    await page.uncheck('#split');
    assert.match(await page.locator('main img').first().getAttribute('src'), /\/desktop\//);
  }
  // Also verify real file-backed images in each gallery layout.
  const checkVisibleImages = async () => {
    for (const image of await page.locator('main img').all()) {
      const src = await image.getAttribute('src');
      await image.evaluate(async img => { await img.decode(); }).catch(error => {
        throw new Error('Gallery cannot load ' + src, { cause: error });
      });
    }
  };
  await checkVisibleImages();
  const phone = page.locator('main img').last();
  assert.match(await phone.getAttribute('src'), /\/max\//);
  await page.check('#regular');
  assert.match(await phone.getAttribute('src'), /\/iphone\//);
  await checkVisibleImages();
  if (report.runs.some(r => r.device === 'split' && r.id === report.runs[0].id)) {
    await page.check('#split');
    await checkVisibleImages();
    await page.uncheck('#split');
  }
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
