/* The caption under the shelf, and the Gallery / Index switch. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), desk = $('#desk'), now = $('#now'), hint = now.innerHTML;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  desk.addEventListener('choose', e => {
    const li = e.detail && document.querySelector(`.item[data-k="${e.detail}"]`); if (!li) { now.innerHTML = hint; return; }
    const a = li.querySelector('h3 a'), name = el('p', 'title'), what = el('p', 'line'), links = el('p', 'go'), out = el('a', '', new URL(a.href).host), more = el('a', '', 'See it below');
    name.append(el('b', '', a.textContent), el('span', '', li.dataset.thing)); what.textContent = li.dataset.short; out.href = a.href; out.setAttribute('aria-label', `Open ${a.textContent} at ${out.textContent}`); more.href = '#' + li.id;
    links.append(out, more); now.replaceChildren(name, what, links);
  });

  const list = $('#items'), buttons = [...document.querySelectorAll('.view button')], reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const parts = () => [...list.querySelectorAll('.pic, .obj, h3, .what, .state')], after = () => [$('#about'), $('#contact')];
  const where = e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height]; };
  function show(view) {
    if (list.classList.contains(view)) return;
    const move = !reduce.matches || document.documentElement.classList.contains('motion'), P = parts(), A = after(), from = move && P.map(where), fromA = move && A.map(where), top = $('.work-top').getBoundingClientRect().top;
    [...P, ...A].forEach(e => e.getAnimations().forEach(a => a.cancel()));
    list.classList.remove('gallery', 'index'); list.classList.add(view); buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    const y = $('.work-top').getBoundingClientRect().top; if (Math.abs(y - top) > 1) scrollBy(0, y - top);
    if (!move) { list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); return; }
    const to = P.map(where), toA = A.map(where), ease = 'cubic-bezier(.3,.75,.2,1)', seen = r => r[1] + r[3] > scrollY - 300 && r[1] < scrollY + innerHeight + 300;
    P.forEach((e, i) => {
      const a = from[i], b = to[i]; if (!seen(a) && !seen(b)) return; const k = e.matches('.pic, .obj') ? a[2] / b[2] : e.matches('h3') ? a[3] / b[3] : 1, n = i / 5 | 0;
      const f = { transform: `translate(${a[0] - b[0]}px,${a[1] - b[1]}px) scale(${k})`, transformOrigin: '0 0' }, t = { transform: 'none', transformOrigin: '0 0' };
      if (e.matches('.what, .state')) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 280, fill: 'backwards' }); return; }
      e.animate([f, t], { duration: 520, delay: n * 14, easing: ease, fill: 'backwards' });
    });
    A.forEach((e, i) => { const d = fromA[i][1] - toA[i][1]; if (seen(toA[i])) e.animate([{ transform: `translateY(${Math.max(-900, Math.min(900, d))}px)` }, { transform: 'none' }], { duration: 520, easing: ease }); });
  }
  buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
})();
