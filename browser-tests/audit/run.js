import { chromium, webkit, devices } from '@playwright/test';
import { preview } from 'vite';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import objectives from './registry.js';
import inspect from './inspect.js';
import { generate } from './gallery.js';

const dir = process.argv[2] === 'checkers' ? 'visual-audit-03' : process.argv[2] === 'local' ? 'visual-audit-02' : 'visual-audit';
const report = {
  sha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  date: new Date().toISOString(),
  runs: [],
};
const server = await preview({ preview: { host: '127.0.0.1', port: 4197, strictPort: true } });
const url = 'http://127.0.0.1:4197' + server.config.base;
try {
  for (const objective of objectives.filter((o) => ['all', o.key].includes(process.argv[2]))) {
    for (const [device, width, height] of [
      ['iphone', 390, 844],
      ['max', 440, 956],
      ['desktop', 1920, 1080],
      ...(['local','checkers'].includes(objective.key) ? [['split', 960, 1080]] : []),
    ]) {
      const mobile = device === 'iphone' || device === 'max';
      const run = { ...objective, device, width, height, steps: [], errors: [] };
      report.runs.push(run);
      const folder = objective.id + '-' + objective.key + '/' + device;
      mkdirSync(dir + '/' + folder, { recursive: true });
      let browser,
        pending = 'Home';
      try {
        browser = await (mobile ? webkit : chromium).launch();
        const page = await browser.newPage({
          ...devices[mobile ? 'iPhone 13' : 'Desktop Chrome'],
          viewport: { width, height },
          screen: { width, height },
          locale: 'en-US',
          serviceWorkers: 'block',
        });
        page.setDefaultTimeout(12000);
        const error = (message) => run.errors.push({ step: run.steps.length + 1, message });
        page.on('console', (m) => {
          if (m.type() === 'error') error(m.text());
        });
        page.on('pageerror', (e) => error(e.message));
        page.on('requestfailed', (r) => error(r.failure()?.errorText + ' ' + r.url()));
        page.on('response', (r) => {
          if (r.status() >= 400) error(r.status() + ' ' + r.url());
        });
        await page.route('**/*', (route) =>
          new URL(route.request().url()).origin === new URL(url).origin
            ? route.continue()
            : route.abort(),
        );
        let clicks = 0;
        async function capture(action, dialog, essential = true) {
          pending = action;
          const number = run.steps.length + 1;
          const path =
            folder +
            '/' +
            String(number).padStart(2, '0') +
            '-' +
            action.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const metrics = await page.evaluate(inspect, mobile);
          const step = { number, action, dialog, essential, clicks, ...metrics, image: path + '.png' };
          const shot = (file, fullPage = false) =>
            page.screenshot({ path: dir + '/' + file, scale: 'css', fullPage });
          await shot(step.image);
          if (metrics.scroll > 1) {
            step.full = path + '-full.png';
            await shot(step.full, true);
          }
          run.steps.push(step);
          console.log(device, number, action);
        }
        async function press(action, target, wait, position, essential = true) {
          pending = action;
          await target[mobile ? 'tap' : 'click']({ position });
          clicks++;
          await capture(action, await wait?.(), essential);
        }
        async function interact(action, fn, wait, essential = true) {
          pending = action;
          await fn();
          clicks++;
          await capture(action, await wait?.(), essential);
        }
        await page.goto(url);
        await objective.run({
          page,
          capture,
          press,
          interact,
          ready() {
            run.toPlay = clicks;
          },
        });
      } catch (e) {
        run.failure = pending + ' — ' + e.message;
        console.error(run.failure);
        process.exitCode = 1;
      } finally {
        await browser?.close();
        writeFileSync(dir + '/report.json', JSON.stringify(report, null, 2));
      }
    }
  }
  generate(dir);
} finally {
  await server.close();
}
