// Both 3D games on a phone. While one is open, its picture reaches the edge of the screen, beside the camera too, and the
// stylesheets keep what you read and tap clear of it (env(safe-area-inset-...)).
// wholeScreen(): called when a game opens; gives back how to undo it. color: shown where a phone leaves a strip free after all.
export function wholeScreen(color) {
  const tag = document.querySelector('meta[name="viewport"]'), page = document.documentElement.style, was = tag && tag.content, back = page.background, field = a => !!(a && a.matches && a.matches('input, textarea'));
  if (tag && !was.includes('viewport-fit')) tag.content = was + ', viewport-fit=cover';
  page.background = color;
  // a keyboard that closes can leave the page pushed up
  const settle = e => { if (field(e.target)) setTimeout(() => { if (!field(document.activeElement) && (window.scrollX || window.scrollY)) window.scrollTo(0, 0); }, 120); };
  document.addEventListener('focusout', settle);
  return () => { document.removeEventListener('focusout', settle); if (tag) tag.content = was; page.background = back; };
}
