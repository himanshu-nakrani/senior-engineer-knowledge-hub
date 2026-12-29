{
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (t, c, x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
  const link = (id, c, x) => {
    const a = el('a', c, x);
    a.href = '#' + id;
    return a;
  };
  const root = document.documentElement,
    lessons = $$('.t'),
    parts = $$('section.part');
  const core = lessons.filter((d) => !d.classList.contains('ref')); // reference pages don't count towards progress
  const title = (d) => $('.tt', d).textContent,
    about = (d) => $('.ds', d).textContent,
    home = (d) => d.closest('section.part');
  const num = (p) => p.id.slice(1),
    names = new Map(parts.map((p) => [p.id, $('h2', p).textContent]));
  // Saved in this browser only. The page works without storage.
  const load = (k, v) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? v;
    } catch {
      return v;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
  const done = new Set(load('sefg-done', []));
  let route = load('sefg-route', 'a');
  if (!'sna'.includes(route)) route = 'a';
  const on = (d, r = route) => d.dataset.on.includes(r);
  let cur = null,
    here = null; // the lesson and the part being shown

  /* routes and progress */
  const upNext = () => core.filter((d) => on(d) && !done.has(d.id));
  function paint() {
    root.dataset.route = route;
    for (const b of $$('[data-r]')) b.setAttribute('aria-pressed', b.dataset.r === route);
    const todo = upNext(),
      mine = core.filter((d) => on(d)),
      k = mine.length - todo.length,
      first = todo[0];
    for (const d of lessons) {
      d.hidden = !on(d) && d !== cur;
      d.classList.toggle('ok', done.has(d.id));
      d.classList.toggle('up', d === first);
    }
    for (const p of parts) {
      let seen = [];
      const ends = () => {
        seen.forEach((d, i) => {
          d.classList.toggle('a1', !i);
          d.classList.toggle('z1', i === seen.length - 1);
        });
      };
      let head = null;
      for (const c of p.children) {
        if (c.matches('.gh')) {
          if (head) head.hidden = !seen.length;
          ends();
          seen = [];
          head = c;
        } else if (c.matches('.t') && on(c)) seen.push(c);
      }
      if (head) head.hidden = !seen.length;
      ends();
      const ls = core.filter((d) => home(d) === p && on(d)),
        n = ls.filter((d) => done.has(d.id)).length,
        desk = p.id === 'p18' || p.id === 'p1';
      for (const a of $$(`a[data-p="${p.id}"]`)) {
        const off = !desk && !ls.length;
        a.classList.toggle('off', off);
        a.classList.toggle('full', !!ls.length && n === ls.length);
        a.classList.toggle('now', !!first && home(first) === p);
        const e = $('.dn,.ct', a),
          nav = a.closest('#nav');
        if (e)
          e.textContent = desk
            ? ''
            : off
              ? a.closest('.list')
                ? 'off this route'
                : ''
              : n === ls.length
                ? nav || e.matches('.ct')
                  ? `${n}`
                  : 'done'
                : n
                  ? `${n}/${ls.length}`
                  : a.closest('.list')
                    ? ''
                    : ls.length;
      }
      $('.away', p)?.remove();
      if (!ls.length && !desk) {
        const a = el('p', 'away', 'Every lesson in this part is off the route you picked. '),
          b = el('button', '', `Show all ${core.length} lessons`);
        b.type = 'button';
        b.onclick = () => setRoute('a');
        a.append(b);
        $('header', p).after(a);
      }
    }
    $('#count').textContent = `${k} of ${mine.length} done`;
    $('#prog').setAttribute('aria-label', `${k} of ${mine.length} lessons done. Open the next one`);
    $('#prog').style.setProperty('--p', (100 * k) / mine.length);
    $('#prog').href = '#' + (first?.id || 'p17');
    const go = $('.go');
    if (first) {
      go.href = '#' + first.id;
      go.textContent = (k ? 'Continue with: ' : 'Start with: ') + title(first);
    } else {
      go.href = '#p17';
      go.textContent = 'You finished this route. Open the interview playbook';
    }
    drawBoard(todo);
    drive(first);
    for (const b of $$('.mark')) {
      const o = done.has(b.dataset.id);
      b.setAttribute('aria-pressed', o);
      b.textContent = o ? 'Done' : 'Mark as done';
    }
  }
  /* the departures board: the next lessons on this route. Rows flip only when they change. */
  let shown = '';
  function drawBoard(todo) {
    const next = todo.slice(0, 6),
      want = route + next.map((d) => d.id).join();
    if (want === shown) return;
    shown = want;
    $('.next').replaceChildren(
      ...next.map((d, i) => {
        const li = el('li'),
          a = link(d.id);
        a.style.setProperty('--i', i);
        a.append(
          el('span', 'no', num(home(d))),
          el('b', '', title(d)),
          el('small', '', about(d)),
          el('em', '', d.dataset.min + ' min'),
        );
        li.append(a);
        return li;
      }),
    );
    if (!next.length)
      $('.next').append(el('li', 'clear', 'Nothing left on this route. Try a timed mock.'));
  }

  /* the train stops at the station of your next lesson, with its number on board */
  const LINE = { s: '.r-s', n: '.r-n', a: '.r-a' };
  function drive(next) {
    const map = $('.plan svg');
    if (!map.getClientRects().length) return; // hidden on phones and on other pages
    const line = $(LINE[route], map),
      train = $('.train', map),
      part = next ? home(next).id : 'p17';
    const station = $(`a[data-p="${part}"] circle`, map),
      stop = +station.getAttribute('cx'),
      all = line.getTotalLength();
    let lo = 0,
      hi = all; // the line always runs to the right, so halving finds the spot
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      if (line.getPointAtLength(mid).x < stop) lo = mid;
      else hi = mid;
    }
    train.style.offsetPath = `path("${line.getAttribute('d')}")`;
    // set the line first, then move, so that a new route starts from its first station
    if (train.dataset.route !== route) {
      train.style.transition = 'none';
      train.style.offsetDistance = '0%';
      train.getBoundingClientRect();
      train.style.transition = '';
      train.dataset.route = route;
    }
    train.getBoundingClientRect(); // so that it also moves when the page has just been shown
    train.style.offsetDistance = `${((100 * lo) / all).toFixed(2)}%`;
    // stations sit on the middle line, so the train shifts over to them
    train.style.setProperty(
      '--side',
      `${station.getAttribute('cy') - line.getPointAtLength(lo).y}px`,
    );
  }

  function setRoute(r) {
    route = r;
    save('sefg-route', r);
    paint();
    say(`${$('.pick [data-r="' + r + '"] b').textContent} route. ${$('#count').textContent}.`);
    drawSign();
    drawNav();
    pager();
    if (cur === bankBox) fillBank();
  }
  // read out by screen readers, never shown
  function say(words) {
    $('#said').textContent = words;
  }
  for (const b of $$('[data-r]')) b.addEventListener('click', () => setRoute(b.dataset.r));
  function marker(d) {
    const o = done.has(d.id),
      b = el('button', 'mark', o ? 'Done' : 'Mark as done');
    b.type = 'button';
    b.setAttribute('aria-pressed', o);
    b.dataset.id = d.id;
    b.onclick = () => {
      done.has(d.id) ? done.delete(d.id) : done.add(d.id);
      save('sefg-done', [...done]);
      paint();
      say(
        `${title(d)}: ${done.has(d.id) ? 'done' : 'not done'}. ${$('#count').textContent} on your route.`,
      );
      drawStrip();
      drawNav();
    };
    return b;
  }

  /* ---------- pages: home, a part, or a lesson. The address (#p9, #url-shortener) says which. */
  const sign = $('#sign'),
    board = $('#sign .wrap'),
    toc = $('#toc');
  const inPart = (p, d) => lessons.filter((x) => home(x) === p && (on(x) || x === d));
  function crumbs(...a) {
    const p = el('p', 'crumb');
    a.forEach((x, i) => {
      if (i) p.append(el('span', '', '/'));
      p.append(x);
    });
    return p;
  }
  function drawStrip() {
    const old = $('.strip', board);
    if (!cur || cur.classList.contains('ref')) return old?.remove();
    // a picture of where you are. The links themselves are in the list of lessons and at the end of the page
    const ol = el('ol', 'strip');
    ol.setAttribute('aria-hidden', 'true');
    for (const d of inPart(here, cur))
      ol.append(el('li', (done.has(d.id) ? 'ok' : '') + (d === cur ? ' at' : '')));
    if (ol.children.length < 2) return old?.remove();
    old ? old.replaceWith(ol) : board.append(ol);
  }
  function drawSign() {
    board.replaceChildren();
    sign.className = cur ? 'of-lesson' : 'of-part';
    if (!here) return;
    const h = el('h1');
    h.tabIndex = -1;
    if (cur) {
      const ref = cur.classList.contains('ref'),
        info = el('div', 'info'),
        at = inPart(here, cur);
      h.textContent = title(cur);
      if (!ref) {
        const n = $$('.body>.qa>details', cur).length;
        info.append(
          el('span', '', `Lesson ${at.indexOf(cur) + 1} of ${at.length}`),
          $('.lv', cur).cloneNode(true),
          el('span', '', cur.dataset.min + ' min read'),
        );
        if (n)
          info.append(
            el('span', '', n + (n === 1 ? ' interview question' : ' interview questions')),
          );
        if (cur.dataset.asked && route === 'a')
          info.append(link('what-ai-engineer-interviews', 'asked', cur.dataset.asked));
        info.append(marker(cur));
      }
      board.append(
        crumbs(
          link(here.id, '', `Part ${num(here)}: ${names.get(here.id)}`),
          ...(cur.dataset.g ? [el('span', '', cur.dataset.g)] : []),
        ),
        h,
        el('p', 'lead', about(cur)),
      );
      if (!ref) board.append(info);
      drawStrip();
    } else {
      const ls = core.filter((d) => home(d) === here && on(d)),
        n = ls.filter((d) => done.has(d.id)).length,
        first = ls.find((d) => !done.has(d.id)),
        head = el('div', 'head'),
        mid = el('div'),
        side = el('div'),
        min = ls.reduce((a, d) => a + +d.dataset.min, 0),
        lead = $('.lead', here);
      h.textContent = names.get(here.id);
      mid.append(h);
      if (lead) mid.append(el('p', 'lead', lead.textContent));
      if (ls.length) {
        const info = el('p', 'info'),
          hr = Math.round(min / 30) / 2;
        info.append(
          el('span', '', `${ls.length} ${ls.length === 1 ? 'lesson' : 'lessons'}`),
          el(
            'span',
            '',
            min < 60 ? `${min} minutes` : `about ${hr} ${hr === 1 ? 'hour' : 'hours'}`,
          ),
          el('span', '', n ? `${n} done` : ''),
        );
        mid.append(info);
      }
      if (first) {
        side.append(link(first.id, 'btn', n ? 'Continue' : 'Start this part'));
      }
      head.append(el('span', 'big', num(here)), mid, side);
      board.append(crumbs(link('home', '', 'Home')), head);
    }
  }
  function drawNav() {
    for (const a of $$('#nav a.p'))
      a.dataset.p === here?.id
        ? a.setAttribute('aria-current', 'true')
        : a.removeAttribute('aria-current');
    $('#nav .sub')?.remove();
    if (!here) return;
    const ls = inPart(here, cur);
    if (!ls.length) return;
    const ol = el('ol', 'sub');
    for (const d of ls) {
      const li = el('li'),
        a = link(d.id, done.has(d.id) ? 'ok' : '', title(d));
      if (d === cur) a.setAttribute('aria-current', 'page');
      li.append(a);
      ol.append(li);
    }
    $(`#nav a.p[data-p="${here.id}"]`).after(ol);
    const nav = $('#nav'),
      at = $('[aria-current=page]', ol) || $('[aria-current=true]', nav);
    const box = nav.getBoundingClientRect().top,
      want = at.getBoundingClientRect().top - box - nav.clientHeight * 0.35,
      near = $$('a', nav)
        .map((a) => a.getBoundingClientRect().top - box)
        .find((v) => v >= want);
    nav.scrollTop += want > 0 || nav.scrollTop ? (near ?? 0) : 0;
  }
  let heads = [];
  function drawToc() {
    heads = cur ? $$('.body h2', cur).filter((h) => !h.closest('.qa')) : [];
    const ok = heads.length > 2;
    root.classList.toggle('has-toc', ok);
    toc.replaceChildren();
    if (!ok) {
      heads = [];
      return;
    }
    const ol = el('ol');
    for (const h of heads) {
      const li = el('li'),
        b = el('button', '', h.textContent);
      b.type = 'button';
      b.onclick = () => {
        h.tabIndex = -1;
        h.scrollIntoView();
        h.focus({ preventScroll: true });
      };
      li.append(b);
      ol.append(li);
    }
    toc.append(el('p', '', 'On this page'), ol);
  }
  function onScroll() {
    if (!cur) return;
    const top = cur.getBoundingClientRect(),
      room = top.height - innerHeight * 0.8;
    $('#top').style.setProperty(
      '--r',
      room > 0 ? Math.min(1, Math.max(0, (innerHeight * 0.2 - top.top) / room)) : 0,
    );
    if (heads.length) {
      let i = heads.findIndex((h) => h.getBoundingClientRect().top > innerHeight * 0.3);
      i = (i < 0 ? heads.length : i) - 1;
      $$('button', toc).forEach((b, j) =>
        j === Math.max(0, i)
          ? b.setAttribute('aria-current', 'true')
          : b.removeAttribute('aria-current'),
      );
    }
  }

  /* the end of a lesson: mark it, then the one before and the one after */
  function pager() {
    if (!cur) return;
    $('.end', cur)?.remove();
    if (cur.classList.contains('ref')) return;
    const all = core.filter((d) => on(d) || d === cur),
      i = all.indexOf(cur),
      e = el('div', 'end'),
      pg = el('nav', 'pg');
    pg.setAttribute('aria-label', 'Previous and next lesson');
    e.append(marker(cur));
    const go = (d, c, w) => {
      if (!d) return;
      const a = link(d.id, c);
      a.append(
        el('small', '', home(d) === here ? w : `${w}, in Part ${num(home(d))}`),
        el('b', '', title(d)),
      );
      pg.append(a);
    };
    go(all[i - 1], 'pv', 'Previous');
    go(all[i + 1], 'nx', 'Next');
    e.append(pg);
    $('.body', cur).append(e);
  }

  const ys = new Map();
  let key = '',
    y = 0,
    byLink = false;
  function show() {
    let id = '';
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {}
    const t = id ? document.getElementById(id) : null,
      d = t?.closest('.t') || null,
      p = t?.closest('section.part') || null;
    key = d || p ? id : '';
    if (cur && cur !== d) $('.end', cur)?.remove();
    cur?.classList.remove('cur');
    here?.classList.remove('cur');
    cur = d;
    here = p;
    p?.classList.add('cur');
    d?.classList.add('cur');
    if (d === bankBox && bank.dataset.r !== route) fillBank();
    root.dataset.view = d ? 'lesson' : p ? 'part' : 'home';
    pager();
    paint();
    drawSign();
    drawNav();
    drawToc();
    document.title =
      (d ? title(d) + ' | ' : p ? names.get(p.id) + ' | ' : '') + 'Senior Engineer Knowledge Hub';
    const inner = t && t !== d && t !== p;
    if (inner && (d || p)) t.scrollIntoView();
    else {
      const to = byLink ? 0 : ys.get(key) || 0;
      scrollTo(0, to);
      if (to) requestAnimationFrame(() => scrollTo(0, to));
    }
    if (byLink) heading().focus({ preventScroll: true });
    byLink = false;
    y = scrollY;
    onScroll();
    scrollers();
    document.dispatchEvent(new CustomEvent('hub:show', { detail: { lesson: cur, part: here } }));
  }
  const heading = () => $('h1', cur || here ? board : $('#home'));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function go() {
    if (!byLink) ys.set(key, y); // before the browser's own jump moves the page
    if (document.startViewTransition && !still.matches && document.visibilityState === 'visible')
      document.startViewTransition(show).ready.catch(() => {}); // skipped when the next one starts
    else show();
  }
  try {
    history.scrollRestoration = 'manual';
  } catch {}
  addEventListener('hashchange', go);
  addEventListener(
    'scroll',
    () => {
      y = scrollY;
      onScroll();
    },
    { passive: true },
  );
  addEventListener('resize', onScroll);
  matchMedia('(min-width: 75em)').addEventListener('change', () => drive(upNext()[0]));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (a.matches('.skip')) {
      e.preventDefault();
      const list = a.getAttribute('href') === '#nav';
      if (list && !nav.getClientRects().length) menu.click();
      (list ? $('[aria-current=page]', nav) || $('a', nav) : heading()).focus();
      return;
    }
    shut();
    ys.set(key, scrollY);
    byLink = true;
    if (a.getAttribute('href') === location.hash) {
      e.preventDefault();
      go();
    }
  });

  /* wide code, tables and drawings scroll sideways, so they need to be reachable by keyboard */
  function scrollers() {
    if (!cur) return;
    for (const e of $$('pre, .tw, .fg', cur)) {
      const wide = e.scrollWidth > e.clientWidth + 1;
      if (wide === (e.tabIndex === 0)) continue;
      if (!wide) {
        e.removeAttribute('tabindex');
        continue;
      }
      const what = e.matches('pre') ? 'Code' : e.matches('.fg') ? 'Diagram' : 'Table';
      e.tabIndex = 0;
      e.setAttribute('role', 'group');
      e.setAttribute('aria-label', `${what}, scrolls sideways`);
    }
  }
  new ResizeObserver(scrollers).observe($('#lessons'));

  /* contents panel on small screens */
  const nav = $('#nav'),
    menu = $('#menu');
  const behind = $$('#home, #sign, #lessons, #toc, footer');
  menu.onclick = () => {
    if (nav.classList.contains('on')) return shut();
    nav.classList.add('on');
    if (root.dataset.view === 'home') $('.shell').style.display = 'block';
    menu.setAttribute('aria-expanded', true);
    menu.textContent = 'Close';
    document.body.style.overflow = 'hidden';
    for (const e of behind) e.inert = true;
    ($('[aria-current=page]', nav) || $('[aria-current=true]', nav) || $('a', nav)).focus();
  };
  function shut() {
    if (!nav.classList.contains('on')) return;
    nav.classList.remove('on');
    $('.shell').style.display = '';
    menu.setAttribute('aria-expanded', false);
    menu.textContent = 'Contents';
    document.body.style.overflow = '';
    for (const e of behind) e.inert = false;
  }
  // a wider window shows the list beside the text, so the panel is no longer needed
  matchMedia('(min-width: 60em)').addEventListener('change', shut);

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('on')) {
      shut();
      menu.focus();
    }
  });

  /* reading settings: the script in <head> sets them on the next visit, before the first paint */
  const read = $('#read');
  const NAME = ['theme', 'contrast', 'size', 'space', 'font'];
  function set(name, value) {
    if (value === 'auto') delete root.dataset[name];
    else root.dataset[name] = value;
    save('sefg-' + name, value);
    if (name === 'font' && value === 'clear' && !$('#clear')) {
      const l = el('link');
      l.id = 'clear';
      l.rel = 'stylesheet';
      l.href =
        'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:ital,wght@0,400..800;1,400..800&display=swap';
      document.head.append(l);
    }
    const r = $(`input[name=${name}][value=${value}]`, read);
    if (r) r.checked = true;
  }
  for (const n of NAME) {
    const v = load('sefg-' + n, 'auto');
    set(n, $(`input[name=${n}][value="${CSS.escape(String(v))}"]`, read) ? v : 'auto');
  }
  read.addEventListener('change', (e) => set(e.target.name, e.target.value));
  read.addEventListener('toggle', (e) => {
    if (e.newState === 'open') $('input:checked', read).focus();
  });
  $('#read-reset').onclick = () => {
    for (const n of NAME) set(n, 'auto');
    say('Reading settings are back to standard.');
  };

  /* a copy button on every code sample. The colours come from ui/src/code.js */
  for (const pre of $$('pre[data-lang]')) {
    const c = $('code', pre),
      src = c.textContent,
      b = el('button', '', 'Copy');
    b.type = 'button';
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(src);
        b.textContent = 'Copied';
      } catch {
        const r = document.createRange();
        r.selectNodeContents(c);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
        b.textContent = 'Selected, press Ctrl+C';
      }
      setTimeout(() => (b.textContent = 'Copy'), 1800);
    };
    pre.previousElementSibling.append(b);
  }

  /* a short form such as TTL opens in place */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('.ab');
    if (!a) return;
    const open = a.getAttribute('aria-expanded') !== 'true';
    a.setAttribute('aria-expanded', open);
    a.nextElementSibling.hidden = !open;
  });

  /* glossary and company filters */
  for (const q of $$('.find input[type=search]'))
    q.addEventListener('input', () => {
      const w = q.value.trim().toLowerCase();
      for (const x of $$('.gl>div', q.closest('.t')))
        x.hidden = !!w && !x.textContent.toLowerCase().includes(w);
    });

  /* practice problems: ticks are saved in this browser */
  {
    const box = $('#plist'),
      all = $$('li[data-k]', box),
      ok = new Set(load('sefg-prob', [])),
      pq = $('#pq'),
      ps = $('#ps'),
      ph = $('#phint');
    const show = () => {
      const w = pq.value.trim().toLowerCase();
      let k = 0,
        n = 0;
      for (const l of all) {
        const solved = ok.has(l.dataset.k),
          name =
            $('a', l).textContent.toLowerCase() +
            ' ' +
            l.lastElementChild.textContent.toLowerCase();
        l.classList.toggle('ok', solved);
        $('input', l).checked = solved;
        l.hidden =
          (!!w && !name.includes(w)) ||
          (ps.value === 'first' && !('first' in l.dataset)) ||
          (ps.value === 'todo' && solved);
        if (!l.hidden) {
          n++;
          k += solved;
        }
      }
      for (const u of $$('.pr', box)) {
        const none = ![...u.children].some((c) => !c.hidden);
        u.hidden = none;
        u.previousElementSibling.hidden = none;
        u.previousElementSibling.previousElementSibling.hidden = none;
      }
      $('#pn').textContent = `${k} of ${n} solved`;
      $('#kp').textContent = ok.size ? `${ok.size} solved so far` : 'By pattern, with hints';
    };
    box.addEventListener('change', (e) => {
      const l = e.target.closest('li');
      e.target.checked ? ok.add(l.dataset.k) : ok.delete(l.dataset.k);
      save('sefg-prob', [...ok]);
      show();
    });
    pq.addEventListener('input', show);
    ps.addEventListener('change', show);
    ph.onclick = () => {
      const v = ph.getAttribute('aria-pressed') !== 'true';
      ph.setAttribute('aria-pressed', v);
      ph.textContent = v ? 'Hide all hints' : 'Show all hints';
      for (const d of $$('.ht', box)) d.open = v;
    };
    show();
  }

  /* timed mocks */
  for (const m of $$('.mock')) {
    const min = +m.dataset.min,
      bar = document.createElement('p'),
      go = document.createElement('button'),
      zero = document.createElement('button'),
      out = document.createElement('b'),
      say = document.createElement('span'),
      steps = $$('[data-at]', m);
    let left = min * 60,
      end = 0,
      id = 0,
      told = -1;
    const show = () => {
      const s = Math.ceil(left),
        t = min - left / 60;
      out.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      let last = -1;
      steps.forEach((d, i) => {
        const due = left < min * 60 && t >= +d.dataset.at;
        d.classList.toggle('due', due);
        if (due) last = i;
      });
      if (!left) say.textContent = 'Time is up.';
      else if (last !== told) {
        told = last;
        say.textContent =
          last < 0 ? '' : 'Open now: ' + $('summary', steps[last]).lastChild.textContent;
      }
    };
    const stop = () => {
      clearInterval(id);
      id = 0;
      go.textContent = left < min * 60 && left ? 'Continue' : 'Start';
    };
    go.onclick = () => {
      if (id) return stop();
      if (!left) left = min * 60;
      end = Date.now() + left * 1000;
      go.textContent = 'Pause';
      id = setInterval(() => {
        left = Math.max(0, (end - Date.now()) / 1000);
        show();
        if (!left) stop();
      }, 250);
    };
    zero.onclick = () => {
      left = min * 60;
      told = -1;
      say.textContent = '';
      stop();
      show();
    };
    bar.className = 'find tm';
    go.type = zero.type = 'button';
    go.textContent = 'Start';
    zero.textContent = 'Reset';
    say.setAttribute('role', 'status');
    bar.append(out, go, zero, say);
    $('h2', m).after(bar);
    show();
  }

  /* question bank: collected from the lessons the first time it opens */
  const bankBox = $('#question-bank'),
    bank = $('#bank');
  function fillBank() {
    const keep = $('#bp')?.value || '',
      all = core
        .filter((d) => on(d))
        .flatMap((d) => $$('.body>.qa>details', d).map((x) => ({ d, x })));
    const bar = document.createElement('p'),
      sel = document.createElement('select'),
      go = document.createElement('button'),
      n = document.createElement('span'),
      lab = document.createElement('label'),
      list = document.createElement('div');
    bar.className = 'find';
    sel.id = 'bp';
    lab.htmlFor = 'bp';
    lab.textContent = 'Part';
    go.type = 'button';
    go.textContent = 'Pick one at random';
    list.className = 'qa';
    n.setAttribute('role', 'status');
    sel.append(new Option('All parts', ''));
    for (const p of parts)
      if (all.some((q) => q.d.parentElement === p))
        sel.append(new Option($('header>b', p).textContent + '. ' + $('h2', p).textContent, p.id));
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
    for (const { d, x } of all) {
      const c = x.cloneNode(true),
        a = document.createElement('a'),
        m = document.createElement('p');
      c.open = false;
      c.dataset.p = d.parentElement.id;
      a.href = '#' + d.id;
      a.textContent = title(d);
      m.append('From ', a);
      c.lastElementChild.append(m);
      list.append(c);
    }
    const show = () => {
      let k = 0;
      for (const c of list.children) {
        c.hidden = !!sel.value && c.dataset.p !== sel.value;
        k += !c.hidden;
      }
      n.textContent = `${k} question${k === 1 ? '' : 's'}`;
    };
    sel.onchange = show;
    go.onclick = () => {
      const v = [...list.children].filter((c) => !c.hidden),
        c = v[Math.floor(Math.random() * v.length)];
      if (!c) return;
      for (const o of list.children) {
        o.open = false;
        o.classList.remove('pick1');
      }
      c.classList.add('pick1');
      c.scrollIntoView({ block: 'center' });
      $('summary', c).focus({ preventScroll: true });
    };
    bar.append(lab, sel, go, n);
    bank.replaceChildren(bar, list);
    bank.dataset.r = route;
    show();
  }
  window.hub = {
    lessons,
    core,
    parts,
    names,
    title,
    about,
    num,
    home,
    on,
    done,
    load,
    save,
    setRoute,
    show,
    set,
    get route() {
      return route;
    },
    get lesson() {
      return cur;
    },
  };
  $('#find').addEventListener('click', () => (window.hub.wantsSearch = true));

  show();
}
