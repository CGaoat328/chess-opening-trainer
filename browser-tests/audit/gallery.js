import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function generate() {
  const report = readFileSync('visual-audit/report.json', 'utf8');
  const template = readFileSync(new URL('review.html', import.meta.url), 'utf8');
  writeFileSync(
    'visual-audit/index.html',
    template.replace('REPORT_PLACEHOLDER', () => report.replaceAll('<', '\\u003c')),
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) generate();
