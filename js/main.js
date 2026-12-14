(() => {
  const S = window.Site;
  if (!S || S.edit) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (ms) => { const s = Math.floor((ms || 0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const MSG = (k) => (S.data?.ui?.msg || S.DEFAULT.ui.msg)[k];
  const A = { w: null, i: -1, ready: false, dur: 0, f: null };
  let io, io2, mo = null;

  const toastEl = Object.assign(document.createElement('div'), { className: 'toast', role: 'status' });
  document.body.append(toastEl);
  let tt; const toast = (t) => { toastEl.textContent = t; toastEl.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('is-on'), 1800); };
  const copyText = async (t) => {
    if (navigator.clipboard) return navigator.clipboard.writeText(t);
    const a = Object.assign(document.createElement('textarea'), { value: t }); document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); if (!ok) throw 0;
  };

  /* ---------- Audio ---------- */
  const items = () => S.data.soundcloud.items;
  const conAudio = () => items().find((t) => t.url)?.url || S.data.soundcloud.url;
  const open = (u) => window.open(u || S.data.soundcloud.url, '_blank', 'noopener');
  const setUI = () => {
    const t = items().length ? items()[A.i] : A.now;
    $$('.trk').forEach((r) => r.classList.toggle('is-on', +r.dataset.i === A.i));
    $$('[data-now]').forEach((e) => (e.textContent = t ? t.title : MSG('play')));
    if (t) $$('[data-hero-t]').forEach((e) => (e.textContent = t.title));
  };
  const prog = (rel, cur) => {
    if (rel > 0) A.dur = cur / rel;
    document.documentElement.style.setProperty('--p', rel || 0);
    $$('[data-time]').forEach((e) => (e.textContent = A.dur ? fmt(cur) + ' / ' + fmt(A.dur) : fmt(cur)));
  };
  const play = (i) => {
    const it = items();
    if (!conAudio()) return toast(MSG('noAudio'));
    if (!A.w || !A.ready) { A.want = i; toast(MSG('loading')); return preload(); }
    if (!it.length) return A.w.toggle();   // sin lista propia: suena el perfil
    i = i === 'cur' ? (A.i < 0 ? 0 : A.i) : +i;
    i = (i + it.length) % it.length;
    if (!it[i].url) return toast(MSG('noTrackAudio'));
    if (i === A.i) return A.w.toggle();
    if (A.i < 0 && i === 0 && A.pre) { A.i = 0; setUI(); return A.w.play(); }
    A.i = i; A.pre = false; setUI(); prog(0, 0);
    A.w.load(it[i].url, { auto_play: true, hide_related: true, show_comments: false, visual: false });
  };
  const step = (n) => (items().length ? play((A.i < 0 ? 0 : A.i) + n) : A.w && A.ready && (n > 0 ? A.w.next() : A.w.prev()));
  const pause = () => A.w && A.ready && A.w.pause();
  /* Si SoundCloud falla o tarda, se descarta el reproductor y el próximo toque reintenta */
  const reset = () => {
    clearTimeout(A.to); A.f?.remove();
    Object.assign(A, { f: null, w: null, ready: false, want: null, i: -1, dur: 0 });
    document.body.classList.remove('is-play');
    toast(MSG('audioFail'));
  };
  const bind = (f) => {
    const W = (A.w = window.SC.Widget(f)), E = window.SC.Widget.Events;
    W.bind(E.READY, () => { clearTimeout(A.to); if (!A.ready) { A.ready = true; A.pre = true; setVol(); if (A.want != null) { const w = A.want; A.want = null; play(w); } } });
    W.bind(E.PLAY, () => {
      setVol();
      document.body.classList.add('is-play');
      if (!items().length) W.getCurrentSound((t) => { if (t) { A.now = t; setUI(); } });
    });
    W.bind(E.PAUSE, () => document.body.classList.remove('is-play'));
    W.bind(E.FINISH, () => { if (items().length) step(1); });   // en el perfil, el widget pasa solo al siguiente
    W.bind(E.PLAY_PROGRESS, (e) => prog(e.relativePosition, e.currentPosition));
    W.bind(E.ERROR, () => reset());
  };
  const preload = () => {
    const url = conAudio();
    if (!url || A.f) return;
    const f = (A.f = document.createElement('iframe'));
    f.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url) + '&auto_play=false&hide_related=true&show_comments=false&visual=false';
    f.title = 'SoundCloud'; f.allow = 'autoplay'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
    document.body.append(f);
    A.to = setTimeout(reset, 12000);
    if (window.SC) return bind(f);
    const s = document.createElement('script');
    s.src = 'https://w.soundcloud.com/player/api.js'; s.onload = () => bind(f);
    s.onerror = () => { s.remove(); reset(); };
    document.head.append(s);
  };

  /* Volumen: solo en compu; en el celular se usan los botones del teléfono */
  let vol = 80;
  const setVol = () => A.w && A.ready && A.w.setVolume(vol);
  document.head.append(Object.assign(document.createElement('style'), { textContent:
    '.qp__w{cursor:pointer}.qp__v{-webkit-appearance:none;appearance:none;position:absolute;top:3px;right:10px;width:70px;height:16px;margin:0;padding:0;border:0;background:none;cursor:pointer}.qp__v::-webkit-slider-runnable-track{height:2px;background:linear-gradient(90deg,var(--ac) var(--v),color-mix(in srgb,var(--ac) 30%,transparent) var(--v))}.qp__v::-webkit-slider-thumb{-webkit-appearance:none;width:8px;height:8px;margin-top:-3px;border:0;border-radius:50%;background:var(--ac)}.qp__v::-moz-range-track{height:2px;background:color-mix(in srgb,var(--ac) 30%,transparent)}.qp__v::-moz-range-progress{height:2px;background:var(--ac)}.qp__v::-moz-range-thumb{width:8px;height:8px;border:0;border-radius:50%;background:var(--ac)}@media (hover:none),(pointer:coarse){.qp__v{display:none}}' }));
  const addVol = () => {
    const q = $('.qp');
    if (!q || $('.qp__v', q)) return;
    const v = Object.assign(document.createElement('input'), { type: 'range', className: 'qp__v', min: 0, max: 100, value: vol, ariaLabel: MSG('volume') });
    v.style.setProperty('--v', vol + '%');
    q.append(v);
  };

  /* ---------- Nav ---------- */
  const ind = () => {
    const a = $('.nav__l a.is-on'), i = $('.nav__i'); if (!i) return;
    i.style.opacity = a ? 1 : 0;
    if (a) { i.style.width = a.offsetWidth + 'px'; i.style.transform = `translateX(${a.offsetLeft}px)`; }
  };
  const mark = (id) => {
    $$('.nav__l a,.sheet__in a,.dock a').forEach((a) => a.classList.toggle('is-on', a.hash === '#' + id));
    const c = $('.nav__cta'); if (c) c.hidden = id === 'contacto' || !$('#contacto');
    ind();
  };
  const sheet = (v) => { $('#sheet').hidden = !v; $('.dock__i').setAttribute('aria-expanded', v); };

  /* ---------- Modal ---------- */
  const M = document.createElement('div');
  M.className = 'md'; M.hidden = true; M.setAttribute('role', 'dialog'); M.setAttribute('aria-modal', 'true');
  M.innerHTML = '<button type="button" class="md__x" data-m="x" aria-label="Cerrar">✕</button><button type="button" class="md__p" data-m="p" aria-label="Anterior">‹</button><div class="md__c"></div><button type="button" class="md__n" data-m="n" aria-label="Siguiente">›</button>';
  document.body.append(M);
  const mList = () => (mo.k === 'v' ? S.data.videos.items : S.data.fotos.items);
  const showM = () => {
    const l = mList(), o = l[mo.i], c = $('.md__c', M);
    if (mo.k === 'v') {
      const yt = o.type === 'youtube';
      M.dataset.r = yt && !o.short ? 'w' : 't';
      c.innerHTML = `<iframe src="${yt ? `https://www.youtube.com/embed/${o.id}?autoplay=1&rel=0&playsinline=1` : `https://www.instagram.com/reel/${o.id}/embed`}" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    } else { M.dataset.r = 'w'; c.innerHTML = `<img src="${S.esc(S.src(o.src))}" alt="${S.esc(o.alt)}">`; }
    $$('.md__p,.md__n', M).forEach((b) => (b.hidden = l.length < 2));
  };
  const openM = (k, i, from) => {
    mo = { k, i, from };
    if (k === 'v') {
      const o = S.data.videos.items[i];
      if (location.protocol === 'file:' && o.type === 'youtube') return window.open(`https://www.youtube.com/watch?v=${o.id}`, '_blank', 'noopener');
      pause();
    }
    showM(); M.hidden = false; document.body.style.overflow = 'hidden'; $('.md__x', M).focus();
  };
  const stepM = (n) => { const l = mList(); mo.i = (mo.i + n + l.length) % l.length; showM(); };
  const closeM = () => { M.hidden = true; $('.md__c', M).innerHTML = ''; document.body.style.overflow = ''; mo.from && mo.from.focus(); mo = null; };

  /* ---------- Press ---------- */
  const doCopy = async (b) => {
    const k = b.dataset.copy, d = S.data, o = b.textContent;
    try {
      await copyText(k === 'short' ? d.fotos.bioCorta : k === 'full' ? d.bio.paragraphs.join('\n\n') : d.contacto.email);
      b.textContent = MSG('copiedBtn'); b.classList.add('is-done'); toast(MSG('copied'));
      setTimeout(() => { b.textContent = o; b.classList.remove('is-done'); }, 1600);
    } catch { toast(MSG('copyFail')); }
  };
  const T4 = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = (u) => { let c = -1; for (let i = 0; i < u.length; i++) c = T4[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const zip = (files) => {
    const enc = new TextEncoder(), u16 = (v) => [v & 255, (v >> 8) & 255], u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
    const parts = [], cen = []; let off = 0, cs = 0;
    for (const f of files) {
      const n = enc.encode(f.n), c = crc(f.d), z = f.d.length;
      const lh = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(z), ...u32(z), ...u16(n.length), ...u16(0)]);
      const ch = new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(z), ...u32(z), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]);
      parts.push(lh, n, f.d); cen.push(ch, n); off += lh.length + n.length + z; cs += ch.length + n.length;
    }
    const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0]);
    return new Blob([...parts, ...cen, end], { type: 'application/zip' });
  };
  const doZip = async (b) => {
    const o = b.textContent, d = S.data, enc = new TextEncoder();
    b.disabled = true; b.textContent = MSG('zipBusy');
    try {
      const files = [];
      for (const [i, p] of d.fotos.items.entries()) {
        const r = await fetch(S.src(p.src)); if (!r.ok) throw 0;
        files.push({ n: `fotos/${S.slug(d.hero)}-${i + 1}.jpg`, d: new Uint8Array(await r.arrayBuffer()) });
      }
      files.push({ n: 'bio-corta.txt', d: enc.encode(d.fotos.bioCorta) }, { n: 'bio-completa.txt', d: enc.encode(d.bio.paragraphs.join('\n\n')) }, { n: 'contacto.txt', d: enc.encode(d.contacto.email) });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(zip(files)), download: `${S.slug(d.hero)}-presskit.zip` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { toast(MSG('zipFail')); }
    b.disabled = false; b.textContent = o;
  };

  /* ---------- Booking ---------- */
  const TX = { Club: ['club', 'clubText'], Festival: ['festival', 'festivalText'], Privado: ['private', 'privateText'] };
  const bk = { t: 'Club' };
  const bkMsg = () => {
    const d = $('#bk-d').value, p = $('#bk-p').value.trim();
    const v = { tipo: S.data.ui[TX[bk.t][1]], fecha: d ? (' ' + MSG('on') + ' ') + d.split('-').reverse().join('/') : '', lugar: p ? (' ' + MSG('in') + ' ') + p : '' };
    if (!bk.edited) $('#bk-m').value = S.data.ui.template.replace(/\{(tipo|fecha|lugar)\}/g, (_, k) => v[k]);
    bkLinks();
  };
  const bkLinks = () => {
    const m = encodeURIComponent($('#bk-m').value), wa = $('[data-wa]');
    if (wa) wa.href = `https://wa.me/${S.wa()}?text=${m}`;
    const ml = $('[data-mail]');
    if (ml) ml.href = `mailto:${S.data.contacto.email}?subject=${encodeURIComponent(MSG('subject') + ' ' + S.data.ui[TX[bk.t][0]])}&body=${m}`;
  };

  /* ---------- Eventos ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target, q = (s) => t.closest(s); let el;
    if (q('a[target="_blank"][href="#"]')) { e.preventDefault(); return toast(MSG('noLink')); }
    if ((el = q('[data-play]'))) play(el.dataset.play);
    else if ((el = q('[data-step]'))) step(+el.dataset.step);
    else if ((el = q('[data-seek],.qp__w'))) { const r = el.getBoundingClientRect(); if (A.w && A.dur) A.w.seekTo((A.dur * (e.clientX - r.left)) / r.width); }
    else if ((el = q('[data-sheet]'))) sheet(el.classList.contains('sheet__x') ? false : $('#sheet').hidden);
    else if (q('.sheet__in a')) sheet(false);
    else if ((el = q('[data-bt]'))) { bk.t = el.dataset.bt; $$('[data-bt]').forEach((b) => b.setAttribute('aria-pressed', b === el)); bkMsg(); }
    else if ((el = q('[data-copy]'))) doCopy(el);
    else if ((el = q('[data-vid]'))) openM('v', +el.dataset.vid, el);
    else if ((el = q('.m img'))) openM('p', $$('.m img').indexOf(el), el);
    else if ((el = q('[data-zip]'))) doZip(el);
    else if ((el = q('[data-m]'))) el.dataset.m === 'x' ? closeM() : stepM(el.dataset.m === 'n' ? 1 : -1);
    else if (t === M) closeM();
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches('.qp__v')) { vol = +e.target.value; e.target.style.setProperty('--v', vol + '%'); return setVol(); }
    if (e.target.id === 'bk-d' || e.target.id === 'bk-p') bkMsg(); else if (e.target.id === 'bk-m') { bk.edited = !!e.target.value.trim(); bkLinks(); }
  });
  document.addEventListener('keydown', (e) => {
    if (!mo) return e.key === 'Escape' && $('#sheet') && sheet(false);
    if (e.key === 'Escape') closeM();
    else if (e.key === 'ArrowLeft') stepM(-1);
    else if (e.key === 'ArrowRight') stepM(1);
    else if (e.key === 'Tab') {
      const f = $$('button:not([hidden])', M), a = document.activeElement;
      if (!f.includes(a)) { e.preventDefault(); f[0].focus(); }
      else if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  addEventListener('resize', ind);

  S.onui = () => {
    addVol();
    if (io) io.disconnect(); if (io2) io2.disconnect();
    io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && mark(e.target.id)), { rootMargin: '-45% 0px -50% 0px' });
    $$('.section').forEach((s) => io.observe(s));
    io.observe($('.hero'));
    io2 = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-c', e.isIntersecting)), { rootMargin: '0px -40% 0px -40%' });
    $$('.m').forEach((m) => io2.observe(m));
    if ($('#bk-m')) bkMsg();
    setUI();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await S.load();
      document.title = S.data.meta.title;
      S.mount();
      document.readyState === 'complete' ? preload() : addEventListener('load', preload);
    } catch (e) {
      console.error('Error al iniciar el sitio:', e);
      document.getElementById('app').innerHTML = '<p style="padding:40px">' + MSG('loadFail') + '</p>';
    }
  });
})();
