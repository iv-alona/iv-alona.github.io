// ── Language: translate the page from the dictionary loaded in <head> (i18n/uk.js, i18n/pl.js)
const LANG = document.documentElement.lang || 'en';
const DICT = (LANG !== 'en' && window.I18N) || {};
const dec = s => { const x = document.createElement('textarea'); x.innerHTML = s; return x.value; };
const t = s => DICT[s] ? dec(DICT[s]) : s;
(() => {
  if (LANG === 'en' || !window.I18N) { document.documentElement.classList.remove('i18n-wait'); return; }
  const INLINE = new Set(['A', 'B', 'STRONG', 'EM', 'I', 'SPAN', 'CODE', 'SMALL', 'BR', 'SUP', 'SUB', 'ABBR', 'KBD']);
  const SKIP = 'script,style,svg,textarea,.lang,code';
  const hasText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim());
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const units = new Set();
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest(SKIP) || !hasText(el)) continue;
    let u = el;
    while (INLINE.has(u.tagName) && u.parentElement && hasText(u.parentElement)) u = u.parentElement;
    units.add(u);
  }
  for (const u of units) { const v = DICT[norm(u.innerHTML)]; if (v) u.innerHTML = v; }
  for (const a of ['alt', 'aria-label', 'title', 'placeholder'])
    for (const el of document.querySelectorAll(`[${a}]`)) {
      if (el.closest('.lang')) continue;
      const v = DICT[norm(el.getAttribute(a))]; if (v) el.setAttribute(a, dec(v));
    }
  const md = document.querySelector('meta[name="description"]');
  if (md && DICT[md.content]) md.content = dec(DICT[md.content]);
  if (DICT[document.title]) document.title = dec(DICT[document.title]);
  document.documentElement.classList.remove('i18n-wait');
})();

// No hanging words: keep the last two words of every line (before a <br> and at the end) together,
// and never split hyphenated words like "B2B-продуктів". Runs after translation, for every language.
(() => {
  const BLOCKS = 'p,li,dd,dt,figcaption,td,th,h1,h2,h3,h4,blockquote,label,.avail,.avail-t > span';
  const SKIP = 'script,style,svg,textarea,code,pre,.lang,input,select,button';
  const HY = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+/gu;
  for (const el of document.querySelectorAll(BLOCKS)) {
    if (el.closest(SKIP)) continue;
    // 1. collect text nodes, split into segments at <br> and nested blocks
    const segs = [[]];
    const walk = n => {
      for (const c of [...n.childNodes]) {
        if (c.nodeType === 3) segs[segs.length - 1].push(c);
        else if (c.nodeType === 1) {
          if (c.tagName === 'BR' || c.matches(BLOCKS)) { segs.push([]); continue; }
          if (c.matches(SKIP) || c.classList.contains('nowrap')) continue;
          walk(c);
        }
      }
    };
    walk(el);
    for (const seg of segs) {
      // last text node with a space between two words gets a no-break space
      for (let i = seg.length - 1; i >= 0; i--) {
        const d = seg[i].data;
        if (!d.trim()) continue;
        const m = d.match(/(\S)[ \t\n]+(\S+)\s*$/);
        if (m) { seg[i].data = d.replace(/[ \t\n]+(\S+)(\s*)$/, '\u00a0$1$2'); break; }
        if (/^\s/.test(d) || i === 0) { if (/^\s/.test(d) && i > 0) seg[i].data = d.replace(/^\s+/, '\u00a0'); break; }
      }
      // hyphenated words stay on one line
      for (const tn of seg) {
        if (!HY.test(tn.data)) continue; HY.lastIndex = 0;
        // a new <span> inside a flex or grid box would become its own column: skip there
        const pd = tn.parentElement && getComputedStyle(tn.parentElement).display;
        if (/flex|grid/.test(pd || '')) continue;
        const frag = document.createDocumentFragment(); let last = 0, m;
        while ((m = HY.exec(tn.data))) {
          frag.append(tn.data.slice(last, m.index));
          const sp = document.createElement('span'); sp.className = 'nowrap'; sp.textContent = m[0]; frag.append(sp);
          last = m.index + m[0].length;
        }
        frag.append(tn.data.slice(last)); tn.replaceWith(frag);
      }
    }
  }
})();

// Language buttons: remember the choice and reload in the new language, at the same scroll position
for (const b of document.querySelectorAll('.lang [data-lang]')) {
  b.setAttribute('aria-pressed', b.dataset.lang === LANG);
  b.addEventListener('click', () => {
    if (b.dataset.lang === LANG) return;
    try { localStorage.setItem('lang', b.dataset.lang); sessionStorage.setItem('keepY', scrollY); } catch {}
    const u = new URL(location.href); u.searchParams.delete('lang');
    location.replace(u.href);
  });
}
(() => {
  let y = null; try { y = sessionStorage.getItem('keepY'); sessionStorage.removeItem('keepY'); } catch {}
  if (y !== null) { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; addEventListener('load', () => scrollTo(0, +y)); window.__keepY = true; }
})();

// Theme: system by default, the toggle stores an explicit light/dark choice
(() => {
  const root = document.documentElement, btn = document.querySelector('.theme');
  if (!btn) return;
  const sys = matchMedia('(prefers-color-scheme: dark)');
  const cur = () => root.dataset.theme || (sys.matches ? 'dark' : 'light');
  const label = () => { const l = t(cur() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); btn.setAttribute('aria-label', l); btn.title = l; };
  label(); sys.addEventListener('change', label);
  const apply = next => { root.dataset.theme = next; try { localStorage.setItem('theme', next); } catch {} label(); };
  btn.addEventListener('click', () => {
    const next = cur() === 'dark' ? 'light' : 'dark';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(next);
    // smooth switch: the whole page cross-fades between the themes; older browsers fade each colour instead
    if (document.startViewTransition) { root.classList.add('theme-fade'); document.startViewTransition(() => apply(next)).finished.finally(() => root.classList.remove('theme-fade')); return; }
    root.classList.add('theme-anim'); apply(next);
    clearTimeout(btn._t); btn._t = setTimeout(() => root.classList.remove('theme-anim'), 900);
  });
})();

{
  // Missing image -> tidy labelled placeholder
  const swap = img => {
    const d = document.createElement('div');
    d.className = 'ph';
    d.textContent = img.alt || 'Image';
    img.replaceWith(d);
  };
  for (const img of document.querySelectorAll('img')) {
    if (img.complete && img.naturalWidth === 0) swap(img);
    else img.addEventListener('error', () => swap(img), { once: true });
  }

  // Pop-art grid: repaint cycles colourways; hover shows the original photo
  const pop = document.querySelector('.pop');
  if (pop) {
    const tiles = [...pop.querySelectorAll('.tile')];
    const srcs = tiles.map(t => t.querySelector('img:not(.orig)').getAttribute('src'));
    let shift = 0;
    const flip = (tile, src) => { const img = tile.querySelector('img:not(.orig)'); img.src = src; tile.classList.remove('flip'); void tile.offsetWidth; tile.classList.add('flip'); };
    tiles.forEach(tile => tile.addEventListener('click', () => {
      const cur = srcs.indexOf(tile.querySelector('img:not(.orig)').getAttribute('src'));
      flip(tile, srcs[(cur + 1) % srcs.length]);
    }));
    const btn = pop.querySelector('[data-repaint]');
    if (btn) btn.addEventListener('click', () => { shift = (shift + 1) % srcs.length; tiles.forEach((tile, i) => flip(tile, srcs[(i + shift) % srcs.length])); });
  }

  // Contact form (Web3Forms)
  for (const f of document.querySelectorAll('.cform')) {
    const st = f.querySelector('.cf-status'), btn = f.querySelector('[type=submit]');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      let bad = null;
      for (const el of f.querySelectorAll('[required]')) {
        const ok = el.checkValidity(); el.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !bad) bad = el;
      }
      if (bad) { st.className = 'cf-status err'; st.textContent = t('Please fill in your name, a valid email and a message.'); bad.focus(); return; }
      btn.disabled = true; st.className = 'cf-status'; st.textContent = t('Sending…');
      try {
        const r = await fetch(f.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) });
        const j = await r.json();
        if (!r.ok || !j.success) throw new Error(j.message);
        f.reset(); st.className = 'cf-status ok'; st.textContent = t('Thank you! Your message is on its way. I’ll reply soon.');
      } catch {
        st.className = 'cf-status err'; st.textContent = t('Something went wrong. Please try again or message me on LinkedIn.');
      } finally { btn.disabled = false; }
    });
  }

  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  // Back to top
  for (const a of document.querySelectorAll('.totop')) a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: smooth() }); });

  // Floating back-to-top button
  const fab = document.querySelector('.fab-top');
  if (fab) {
    fab.hidden = false;
    const upd = () => fab.classList.toggle('show', scrollY > innerHeight * 0.8);
    addEventListener('scroll', upd, { passive: true }); upd();
    fab.addEventListener('click', () => { scrollTo({ top: 0, behavior: smooth() }); document.querySelector('.logo')?.focus({ preventScroll: true }); });
  }

  // Reading progress bar
  const bar = document.querySelector('.progress');
  if (bar) {
    const upd = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', h > 0 ? (scrollY / h).toFixed(3) : 0);
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
}

// Keep the last two words of body text together (no single-word last lines)
(() => {
  for (const el of document.querySelectorAll('main p, main li, main td, main dd, main figcaption, footer p')) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let last = null, n;
    while ((n = w.nextNode())) if (n.data.trim()) last = n;
    if (!last) continue;
    const m = last.data.match(/^([\s\S]*\S)[ ]+(\S{1,16}\s*)$/);
    if (m && el.textContent.trim().split(/\s+/).length >= 4) last.data = m[1] + ' ' + m[2];
  }
})();

// Sideways strips (oil paintings, laptop mockups): prev/next buttons, looping
document.querySelectorAll('.strip').forEach(strip => {
  const box = strip.closest('.gallery, .lap-gallery') || document;
  const step = () => (strip.firstElementChild?.offsetWidth || 300) + 24;
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const count = box.querySelector('.lap-count');
  if (count) {
    const items = strip.children.length;
    const upd = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      const n = strip.scrollLeft >= max - 4 ? items : Math.round(strip.scrollLeft / step()) + 1;
      count.textContent = `${Math.min(n, items)} / ${items}`;
    };
    strip.addEventListener('scroll', upd, { passive: true }); upd();
  }
  box.querySelectorAll('[data-gal]').forEach(b => b.addEventListener('click', () => {
    const dir = Number(b.dataset.gal), max = strip.scrollWidth - strip.clientWidth;
    // loop: past the last item go back to the first, before the first jump to the last
    if (dir > 0 && strip.scrollLeft >= max - 4) strip.scrollTo({ left: 0, behavior: smooth });
    else if (dir < 0 && strip.scrollLeft <= 4) strip.scrollTo({ left: max, behavior: smooth });
    else strip.scrollBy({ left: step() * dir, behavior: smooth });
  }));
});

// Home always opens at the top
(() => {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash && !window.__keepY) addEventListener('load', () => scrollTo(0, 0));
  const onHome = !!document.querySelector('.hero');
  if (!onHome) return;
  document.querySelectorAll('a[href="index.html"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    history.replaceState(null, '', location.pathname + location.search);
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
})();

// Mobile hamburger menu
(() => {
  const top = document.querySelector('.top'), btn = top && top.querySelector('.burger');
  if (!btn) return;
  const set = (open) => {
    top.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
  };
  btn.addEventListener('click', () => set(!top.classList.contains('open')));
  top.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { set(false); btn.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', e => { if (e.matches) set(false); });
})();


// Side dots: section navigation on case study pages
(() => {
  if (!document.body.classList.contains('case')) return;
  const heads = [...document.querySelectorAll('main h2')];
  if (heads.length < 3) return;
  const items = [];
  const h1 = document.querySelector('main h1');
  if (h1) items.push({ el: h1, label: t('Overview') });
  heads.forEach(h => items.push({ el: h, label: h.textContent.trim() }));
  const contact = document.getElementById('contact');
  if (contact) items.push({ el: contact, label: t('Contact') });
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const nav = document.createElement('nav');
  nav.className = 'toc'; nav.setAttribute('aria-label', t('On this page'));
  const ol = document.createElement('ol');
  items.forEach((it, i) => {
    const target = it.el.closest('section') && it.el.tagName === 'H2' ? it.el : it.el;
    if (!target.id) target.id = 's-' + (slug(it.label) || i);
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '#' + target.id;
    a.innerHTML = '<span class="tl"></span><i aria-hidden="true"></i>';
    a.querySelector('.tl').textContent = it.label;
    a.addEventListener('click', e => {
      e.preventDefault();
      const go = b => scrollTo({ top: target.getBoundingClientRect().top + scrollY - 90, behavior: b });
      go(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
      // images above may finish loading during the scroll: correct the position once it stops
      let n = 0; const fix = () => { if (Math.abs(target.getBoundingClientRect().top - 90) > 4 && n++ < 3) { go('auto'); setTimeout(fix, 250); } };
      addEventListener('scrollend', fix, { once: true }); setTimeout(fix, 1200);
      history.replaceState(null, '', a.hash);
      if (e.detail) a.blur();
    });
    li.appendChild(a); ol.appendChild(li); it.a = a; it.t = target;
  });
  nav.appendChild(ol); document.body.appendChild(nav);
  const upd = () => {
    const line = innerHeight * 0.45;
    let cur = items[0];
    for (const it of items) if (it.t.getBoundingClientRect().top <= line) cur = it;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = items[items.length - 1];
    items.forEach(it => it.a.toggleAttribute('aria-current', it === cur));
    nav.classList.toggle('on', scrollY > 200);
  };
  addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
})();

// Lightbox: links to images open full size on the page
(() => {
  const isImg = a => /\.(webp|png|jpe?g|gif|avif)(\?|#|$)/i.test(a.getAttribute('href') || '');
  let box, img, last;
  const close = () => { if (!box) return; box.hidden = true; document.documentElement.classList.remove('lb-open'); last?.focus(); };
  const open = (src, alt) => {
    if (!box) {
      box = document.createElement('div');
      box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<button class="lb-close" type="button" aria-label="' + t('Close') + '">×</button><div class="lb-scroll"><img alt=""></div>';
      img = box.querySelector('img');
      box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lb-close') || e.target.classList.contains('lb-scroll')) close(); });
      document.body.appendChild(box);
    }
    img.src = src; img.alt = alt || '';
    box.setAttribute('aria-label', alt || t('Image'));
    box.hidden = false; document.documentElement.classList.add('lb-open');
    box.querySelector('.lb-scroll').scrollTop = 0;
    box.querySelector('.lb-close').focus();
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || !isImg(a) || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); last = a;
    const alt = a.querySelector('img')?.alt || a.closest('li, figure')?.querySelector('img')?.alt;
    open(a.getAttribute('href'), alt);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && box && !box.hidden) close(); });
})();


// Home hero: name appears letter by letter (after translation), soft glow follows the cursor
(() => {
  const hero = document.querySelector('.hero'); if (!hero) return;
  const h1 = hero.querySelector('h1');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (h1 && !still && !window.__keepY) {
    const text = h1.textContent.trim(); let i = 0;
    h1.setAttribute('aria-label', text);
    h1.innerHTML = text.split(/\s+/).map(w => '<span class="w" aria-hidden="true">' +
      [...w].map(c => `<span class="ch" style="--i:${i++}">${c.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x])}</span>`).join('') +
      '</span>').join(' ');
  }
  if (still || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const g = document.createElement('div'); g.className = 'glow'; g.setAttribute('aria-hidden', 'true');
  hero.prepend(g);
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const tick = () => {
    x += (tx - x) * .08; y += (ty - y) * .08;
    g.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(tick) : 0;
  };
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top;
    if (!g.classList.contains('on')) { x = tx; y = ty; g.classList.add('on'); }
    if (!raf) raf = requestAnimationFrame(tick);
  });
  hero.addEventListener('pointerleave', () => g.classList.remove('on'));
})();
