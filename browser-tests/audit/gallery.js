import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function generate(dir = 'visual-audit') {
  const report = readFileSync(dir + '/report.json', 'utf8');
  const template = readFileSync(new URL('review.html', import.meta.url), 'utf8');
  writeFileSync(
    dir + '/index.html',
    template.replace('REPORT_PLACEHOLDER', () => report.replaceAll('<', '\\u003c')),
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) generate(process.argv[2]);
