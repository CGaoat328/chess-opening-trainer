// Serialized by Playwright. Keep browser-side dependencies inside this function.
export default async function inspect(mobile) {
  await document.fonts.ready;
  const pieces = [...document.querySelectorAll('cg-board piece')];
  const backgrounds = new Set(pieces.map((p) => getComputedStyle(p).backgroundImage));
  await Promise.all(
    [...backgrounds].map(async (css) => {
      const src = css.match(/^url\("(.*)"\)$/)?.[1];
      if (src) {
        const img = new Image();
        img.src = src;
        await img.decode();
      }
    }),
  );
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const root = document.documentElement;
  const scroll = root.scrollHeight - innerHeight;
  const issues = [];
  if (root.scrollWidth > innerWidth + 1)
    issues.push('Horizontal overflow ' + (root.scrollWidth - innerWidth) + 'px');
  if (scroll > innerHeight)
    issues.push('Page spans ' + (root.scrollHeight / innerHeight).toFixed(1) + ' viewports');
  const size = (r) => Math.round(r.width) + ' × ' + Math.round(r.height);
  const visible = (r) =>
    r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const controls = new Set(
    [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button]')].map(
      (el) => el.closest('label.option-card') || el,
    ),
  );
  const seen = [];
  for (const el of controls) {
    if (
      el.closest('details:not([open]) > :not(summary), [hidden], [inert]') ||
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue;
    const r = el.getBoundingClientRect();
    if (!visible(r) || getComputedStyle(el).visibility === 'hidden') continue;
    const name = (el.getAttribute('aria-label') || el.innerText || el.title || el.tagName)
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 42);
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) continue;
    const hit = document.elementFromPoint(x, y);
    if (!el.contains(hit) && !el.matches(':disabled') && getComputedStyle(el).pointerEvents !== 'none')
      issues.push('Covered center: ' + name + ' by ' + hit?.tagName);
    if (
      r.left < -1 ||
      r.right > innerWidth + 1 ||
      (el.clientWidth &&
        el.scrollWidth > el.clientWidth + 2 &&
        getComputedStyle(el).overflowX === 'hidden')
    )
      issues.push('Possible clipping: ' + name);
    if (mobile && !el.matches(':disabled') && (r.width < 44 || r.height < 44))
      issues.push('Small target: ' + name + ' ' + size(r));
    for (const other of seen) {
      const b = other.r;
      if (
        !el.contains(other.el) &&
        !other.el.contains(el) &&
        Math.min(r.right, b.right) - Math.max(r.left, b.left) > 2 &&
        Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 2
      )
        issues.push('Overlap: ' + name + ' / ' + other.name);
    }
    seen.push({ el, r, name });
  }
  const chessBoard = document.querySelector('cg-board');
  const checkersBoard = document.querySelector('[aria-label="Checkers board"]');
  const board = (chessBoard || checkersBoard)?.getBoundingClientRect();
  if (board) {
    if (chessBoard && !pieces.length) throw Error('Missing chess pieces');
    if (
      board.top < -1 ||
      board.bottom > innerHeight + 1 ||
      board.left < -1 ||
      board.right > innerWidth + 1
    )
      issues.push('Board outside viewport in part or in full');
    if (Math.abs(board.width - board.height) > 1) issues.push('Board is not square');
    if (mobile && board.width / 8 < 44) issues.push('Board squares below 44px');
    if (chessBoard && !document.querySelector('.result-actions')) {
      const main = document.querySelector('main') || document.body;
      for (const line of main.innerText.split('\n')) {
        if (/\b(coach(ing)?|evaluation|best move|opening|hint|centipawns?)\b|[A-E]\d\d ·/i.test(line))
          issues.push('Check assistance: ' + line.slice(0, 100));
      }
    }
  }
  return { issues: [...new Set(issues)], scroll, offset: scrollY, board: board && size(board) };
}
