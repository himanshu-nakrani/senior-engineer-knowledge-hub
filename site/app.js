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
    lessons = $$('details.t'),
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

  /* text of every lesson, for search */
  const plain = (e) =>
    new DOMParser()
      .parseFromString(
        e.innerHTML.replace(/<\/(td|th|p|li|h4|dt|dd|summary|text)>/g, ' $&'),
        'text/html',
      )
      .body.textContent.replace(/\s+/g, ' ')
      .trim();
  const index = lessons.map((d) => {
    const t = title(d),
      x = about(d) + '. ' + plain($('.body', d));
    return { d, t, x, tl: t.toLowerCase(), xl: x.toLowerCase(), p: home(d) };
  });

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
        } else if (c.matches('details.t') && on(c)) seen.push(c);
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
    $('.next').replaceChildren(
      ...todo.slice(0, 5).map((d) => {
        const li = el('li'),
          a = link(d.id);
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
    if (!todo.length)
      $('.next').append(el('li', '', 'Nothing left on this route. Try a timed mock.'));
    for (const b of $$('.mark')) {
      const o = done.has(b.dataset.id);
      b.setAttribute('aria-pressed', o);
      b.textContent = o ? 'Done' : 'Mark as done';
    }
  }
  function setRoute(r) {
    route = r;
    save('sefg-route', r);
    paint();
    drawSign();
    drawNav();
    pager();
    if (bankBox.open) fillBank();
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
    const ol = el('ol', 'strip');
    ol.setAttribute('aria-label', 'Lessons in this part');
    for (const d of inPart(here, cur)) {
      const li = el('li'),
        a = link(d.id, done.has(d.id) ? 'ok' : '');
      a.title = title(d);
      a.setAttribute('aria-label', title(d) + (done.has(d.id) ? ', done' : ''));
      if (d === cur) a.setAttribute('aria-current', 'page');
      li.append(a);
      ol.append(li);
    }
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
    heads = cur ? $$('.body h4', cur).filter((h) => !h.closest('.qa')) : [];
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
      b.onclick = () => h.scrollIntoView();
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
      d = t?.closest('details.t') || null,
      p = t?.closest('section.part') || null;
    if (!byLink) ys.set(key, y);
    key = d || p ? id : '';
    if (cur && cur !== d) {
      cur.open = false;
      $('.end', cur)?.remove();
    }
    cur?.classList.remove('cur');
    here?.classList.remove('cur');
    cur = d;
    here = p;
    p?.classList.add('cur');
    if (d) {
      d.classList.add('cur');
      d.open = true;
    }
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
    if (byLink) (d || p ? $('h1', board) : $('#home h1')).focus({ preventScroll: true });
    byLink = false;
    y = scrollY;
    onScroll();
  }
  try {
    history.scrollRestoration = 'manual';
  } catch {}
  addEventListener('hashchange', show);
  addEventListener(
    'scroll',
    () => {
      y = scrollY;
      onScroll();
    },
    { passive: true },
  );
  addEventListener('resize', onScroll);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    shut();
    ys.set(key, scrollY);
    byLink = true;
    if (a.getAttribute('href') === location.hash) {
      e.preventDefault();
      show();
    }
  });
  // In a part's list the whole row is a link, so the summary itself shouldn't fold open or take focus.
  for (const d of lessons) {
    const s = $('summary', d);
    s.tabIndex = -1;
    s.addEventListener('click', (e) => {
      if (!e.target.closest('a')) e.preventDefault();
    });
  }

  /* contents panel on small screens */
  const nav = $('#nav'),
    menu = $('#menu'),
    q = $('#q'),
    hits = $('#hits');
  menu.onclick = () => {
    const o = nav.classList.toggle('on');
    if (o && root.dataset.view === 'home') $('.shell').style.display = 'block';
    menu.setAttribute('aria-expanded', o);
    menu.textContent = o ? 'Close' : 'Contents';
    hits.hidden = true;
    document.body.style.overflow = o ? 'hidden' : '';
    if (!o) $('.shell').style.display = '';
  };
  function shut() {
    nav.classList.remove('on');
    $('.shell').style.display = '';
    menu.setAttribute('aria-expanded', false);
    menu.textContent = 'Contents';
    document.body.style.overflow = '';
    hits.hidden = true;
  }
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.srch')) hits.hidden = true;
  });

  /* search every lesson */
  function marked(e, text, w) {
    let i = 0;
    const l = text.toLowerCase();
    for (;;) {
      const j = l.indexOf(w, i);
      if (j < 0) break;
      e.append(text.slice(i, j), el('mark', '', text.slice(j, j + w.length)));
      i = j + w.length;
    }
    e.append(text.slice(i));
  }
  function find() {
    const w = q.value.trim().toLowerCase().replace(/\s+/g, ' ');
    hits.replaceChildren();
    if (w.length < 2) {
      hits.hidden = true;
      return;
    }
    const r = index
      .map((o) => ({ o, s: (o.tl.includes(w) ? 1000 : 0) + (o.xl.split(w).length - 1) }))
      .filter((v) => v.s)
      .sort((a, b) => b.s - a.s);
    for (const { o } of r.slice(0, 25)) {
      const a = link(o.d.id),
        b = el('b'),
        s = el('small', '', names.get(o.p.id)),
        p = el('p');
      marked(b, o.t, w);
      const j = o.xl.indexOf(w);
      if (j >= 0) {
        const a0 = j > 60 ? o.x.indexOf(' ', j - 60) + 1 : 0,
          z = o.x.lastIndexOf(' ', j + w.length + 90);
        marked(
          p,
          (a0 ? '… ' : '') + o.x.slice(Math.min(a0, j), Math.max(z, j + w.length)) + ' …',
          w,
        );
      }
      a.append(el('span', 'no', num(o.p)), b, s, p);
      hits.append(a);
    }
    if (!r.length)
      hits.append(
        el(
          'p',
          '',
          `No lesson mentions “${q.value.trim()}”. Try a shorter word, such as “cache” or “index”.`,
        ),
      );
    hits.hidden = false;
    hits.scrollTop = 0;
  }
  q.addEventListener('input', find);
  q.addEventListener('focus', find);
  $('.srch').addEventListener('keydown', (e) => {
    const l = $$('a', hits),
      i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      shut();
      q.blur();
    } else if (!hits.hidden && l.length && e.key === 'ArrowDown') {
      e.preventDefault();
      l[Math.min(i + 1, l.length - 1)].focus();
    } else if (!hits.hidden && e.key === 'ArrowUp' && i >= 0) {
      e.preventDefault();
      (i ? l[i - 1] : q).focus();
    } else if (e.key === 'Enter' && e.target === q && l[0]) l[0].click();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('on')) {
      shut();
      menu.focus();
    }
    if (e.key === '/' && !e.target.closest('input,select,textarea')) {
      e.preventDefault();
      q.focus();
    }
  });

  /* code: light highlighting and a copy button */
  const KW = {
    python:
      'False|None|True|and|as|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield',
    sql: 'SELECT|FROM|WHERE|LEFT|JOIN|ON|AS|IS|NULL|GROUP BY|HAVING|ORDER BY|LIMIT|INSERT INTO|VALUES|UPDATE|SET|CREATE|TABLE|INDEX|EXTENSION|USING|WITH|OVER|PARTITION|OF|FOR|TO|BY|RANGE|DESC|CONFLICT|DO|AND|BEGIN|COMMIT|INTERVAL|EXPLAIN|ANALYZE|PRIMARY KEY|NOT|IN|OR|DISTINCT|EXISTS|REFERENCES|CHECK|UNIQUE|DEFAULT|GENERATED|ALWAYS|IDENTITY|RETURNING|SKIP LOCKED|CASE|WHEN|THEN|ELSE|END|ASC|LIKE|BETWEEN|DELETE|FILTER|WITHIN GROUP',
    c: 'for|int|return',
    ts: 'as|async|await|break|case|class|const|continue|default|else|export|extends|false|finally|for|from|function|if|import|in|interface|let|never|new|null|number|of|return|satisfies|string|switch|throw|true|try|type|undefined|unknown|while',
    docker: 'FROM|WORKDIR|COPY|RUN|USER|ENV|EXPOSE|CMD|AS',
    lua: 'local|if|then|else|end|return|and|or|not|function',
    bash: '',
    yaml: '',
    text: '',
  };
  const CM = {
    python: '#[^\\n]*',
    bash: '#[^\\n]*',
    yaml: '#[^\\n]*',
    docker: '#[^\\n]*',
    sql: '--[^\\n]*',
    lua: '--[^\\n]*',
    c: '//[^\\n]*',
    ts: '//[^\\n]*',
    text: '(?!)',
  };
  for (const pre of $$('pre[data-lang]')) {
    const L = pre.dataset.lang,
      c = $('code', pre),
      src = c.textContent;
    if (L !== 'text') {
      const re = new RegExp(
        `(?<s>"""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|(?<c>${CM[L]})|\\b(?<k>${KW[L] || '(?!)'})\\b`,
        'g',
      );
      let i = 0;
      c.textContent = '';
      for (const m of src.matchAll(re)) {
        if (!m[0]) continue;
        c.append(src.slice(i, m.index));
        const s = document.createElement('span');
        s.className = m.groups.s ? 's' : m.groups.c ? 'c' : 'k';
        s.textContent = m[0];
        c.append(s);
        i = m.index + m[0].length;
      }
      c.append(src.slice(i));
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Copy';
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
    const a = e.target.closest('abbr[title]');
    if (a) a.classList.toggle('on');
  });

  /* glossary and company filters */
  for (const q of $$('.find input[type=search]'))
    q.addEventListener('input', () => {
      const w = q.value.trim().toLowerCase();
      for (const x of $$('.gl>div', q.closest('details')))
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
    $('h4', m).after(bar);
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
  bankBox.addEventListener('toggle', () => {
    if (bankBox.open && bank.dataset.r !== route) fillBank();
  });

  show();
}
