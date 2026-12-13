/* Panel /admin: login con token, edición inline y publicación vía GitHub Contents API. */
/* Owner y repo salen de la URL de GitHub Pages: https://<owner>.github.io/<repo>/admin/ */
const { owner: GITHUB_OWNER, repo: GITHUB_REPO } = (() => {
  const host = window.location.hostname.toLowerCase().match(/^([a-z0-9-]+)\.github\.io$/);
  const repo = window.location.pathname.split('/').filter(Boolean)[0];
  return host && repo && !/^(admin|index\.html)$/i.test(repo)
    ? { owner: host[1], repo }
    : { owner: 'fsanchezbooking', repo: 'FSanchez' };   // único respaldo (local o dominio propio)
})();
const GITHUB_BRANCH = 'main';

(() => {
  const S = Site, API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;
  const $ = (s) => document.querySelector(s), app = $('#app');

  /* Borra restos de versiones anteriores (owner/repo/branch guardados en el navegador) */
  function purgeStorage() {
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        const st = window[name];
        Object.keys(st).forEach((k) => { if (k !== 'fs_token' && /owner|repo|branch|github|^gh[_-]|^fs_/i.test(k)) st.removeItem(k); });
      } catch (e) { console.warn('No se pudo limpiar ' + name, e); }
    }
  }
  purgeStorage();

  let token = localStorage.getItem('fs_token') || '', sha = null, dirty = false;
  const uploaded = new Set();
  S.edit = true;

  /* ---------- GitHub ---------- */
  async function gh(path, opt = {}) {
    const r = await fetch(API + path, {
      ...opt, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.message || r.status), { status: r.status });
    return j;
  }
  const b64 = (s) => { let r = ''; new TextEncoder().encode(s).forEach((x) => (r += String.fromCharCode(x))); return btoa(r); };
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  const status = (t, err) => { $('#st').textContent = t; $('#st').classList.toggle('err', !!err); };
  const mark = (v) => {
    dirty = v; $('#bar').classList.toggle('dirty', v);
    $('#pub').disabled = !v; $('#disc').disabled = !v;
    status(v ? 'Cambios sin publicar' : 'Todo publicado');
  };

  async function load() {
    try {
      const f = await gh('/contents/data/content.json?ref=' + GITHUB_BRANCH);   // última versión real, sin caché de Pages
      sha = f.sha; S.data = JSON.parse(unb64(f.content));
      S.mount(); mark(false);
    } catch (e) {
      if (e.status !== 404) throw e;
      console.warn('data/content.json no existe todavía: parto del contenido por defecto.');
      sha = null; S.data = structuredClone(S.DEFAULT);
      S.mount(); mark(true); status('Contenido inicial cargado. Publicá para crear data/content.json');
    }
  }

  /* ---------- Acceso ---------- */
  const deny = (msg) => Object.assign(new Error(msg), { auth: true });

  /* Valida usuario, repo y permiso de escritura */
  async function checkToken() {
    const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (r.status === 401) throw deny('Token inválido o vencido.');
    if (!r.ok) throw new Error('GitHub respondió ' + r.status);
    const me = (await r.json()).login;
    const who = `El token es de la cuenta "${me}". `, fine = token.startsWith('github_pat_');
    let repo;
    try { repo = await gh(''); } catch (e) {
      if (e.status !== 404) throw e;
      throw deny(who + `No tiene acceso a ${GITHUB_OWNER}/${GITHUB_REPO}.`);
    }
    const isOwner = me.toLowerCase() === repo.owner.login.toLowerCase();
    if (fine && !isOwner && repo.owner.type === 'User')
      throw deny(who + `Un token fine-grained tiene que ser de la cuenta "${repo.owner.login}".`);
    if (!repo.permissions?.push) throw deny(who + 'Esa cuenta no tiene permiso de escritura en el repo.');
    // Prueba real de escritura: un blob suelto, sin commit ni cambios visibles en el repo
    try {
      await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: '', encoding: 'utf-8' }) });
    } catch (e) {
      if (e.status !== 403 && e.status !== 404) throw e;
      const falta = fine ? `Falta el permiso Contents: Read and write sobre ${GITHUB_REPO}.` : 'Falta el permiso public_repo (o repo si es privado).';
      throw deny(`${who}${falta} (GitHub: ${e.message})`);
    }
  }

  async function start() {
    try {
      await checkToken();
      localStorage.setItem('fs_token', token);
      $('#gate').hidden = true; $('#bar').hidden = false;
      await load();
    } catch (e) {
      console.error('Error de acceso:', e);
      if (e.auth) localStorage.removeItem('fs_token');   // un corte de red no borra el token
      $('#gate').hidden = false; $('#bar').hidden = true;
      $('#gate-err').textContent = e.auth ? e.message : 'No se pudo conectar: ' + e.message;
    }
  }

  async function publish() {
    $('#pub').disabled = true; status('Publicando…');
    try {
      const json = JSON.stringify(S.data, null, 2) + '\n';
      for (const [p, url] of Object.entries(S.pending)) {
        if (uploaded.has(p) || !json.includes('"' + p + '"')) continue;
        await gh('/contents/' + p, { method: 'PUT', body: JSON.stringify({ message: 'Admin: sube ' + p, content: url.split(',')[1], branch: GITHUB_BRANCH }) });
        uploaded.add(p);
      }
      const r = await gh('/contents/data/content.json', { method: 'PUT', body: JSON.stringify({ message: 'Admin: actualiza contenido', content: b64(json), sha, branch: GITHUB_BRANCH }) });
      sha = r.content.sha; mark(false);
      status('Publicado. El sitio público se actualiza en ~1 minuto.');
    } catch (e) {
      status('Error al publicar: ' + e.message, true);
      if ([401, 403, 404].includes(e.status)) await checkToken().catch((x) => status(x.message, true));
      $('#pub').disabled = false;
    }
  }

  /* ---------- Fotos: redimensionar y comprimir en el navegador ---------- */
  function shrink(file) {
    return new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 2400 / im.width), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = no; im.src = URL.createObjectURL(file);
    });
  }
  function pick(cb) {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => i.files[0] && shrink(i.files[0]).then(cb).catch(() => status('No se pudo leer esa imagen', true));
    i.click();
  }
  const newPath = (kind, url) => { const p = `assets/${kind}-${Date.now()}.jpg`; S.pending[p] = url; return p; };

  /* ---------- Edición ---------- */
  const changed = () => { mark(true); S.mount(); };
  const btn = (parent, label, title, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title; b.onclick = (e) => { e.stopPropagation(); fn(); };
    parent.append(b); return b;
  };
  const ctl = (el) => {
    let c = el.querySelector(':scope > .adm-ctl');
    if (!c) { c = document.createElement('span'); c.className = 'adm-ctl'; c.contentEditable = false; el.append(c); }
    return c;
  };

  /* Rótulos que en el sitio público dibuja el CSS: acá son texto editable en el mismo lugar */
  const LABELS = { '.sh': 'tag', '.qp': 'stream', '.facts': 'sheet', '.vid': 'clip', '.m': 'plate' };

  function decorate() {
    for (const [sel, k] of Object.entries(LABELS)) app.querySelectorAll(sel).forEach((el) => {
      const s = document.createElement('span');
      s.className = 'adm-lbl'; s.dataset.path = 'ui.' + k; s.textContent = S.data.ui[k];
      el.prepend(s);
    });
    app.querySelectorAll('[data-path]').forEach((e) => (e.contentEditable = true));

    app.querySelectorAll('[data-list]').forEach((l) => {
      const arr = S.get(S.data, l.dataset.list);
      [...l.children].filter((c) => c.hasAttribute('data-item')).forEach((it, i) => {
        const c = ctl(it);
        const move = (d) => { arr.splice(i + d, 0, arr.splice(i, 1)[0]); changed(); };
        if (i > 0) btn(c, '↑', 'Subir', () => move(-1));
        if (i < arr.length - 1) btn(c, '↓', 'Bajar', () => move(1));
        btn(c, '×', 'Eliminar', () => { if (confirm('¿Eliminar este elemento?')) { arr.splice(i, 1); changed(); } });
      });

      const kind = l.dataset.add;
      const add = document.createElement('button');
      add.type = 'button'; add.className = 'adm-add';
      add.textContent = kind === 'photo' ? '+ Subir foto' : kind === 'video' ? '+ Agregar video/reel' : '+ Agregar';
      add.onclick = () => {
        if (kind === 'photo') pick((url) => { arr.push({ src: newPath('g', url), alt: 'Franco Sánchez en cabina', pos: 50 }); changed(); });
        else if (kind === 'video') {
          const v = S.parseVideo(prompt('Pegá el link del video (YouTube, Shorts, youtu.be o reel de Instagram):'));
          if (v) { arr.push(v); changed(); } else status('No reconocí ese link', true);
        } else { arr.push(JSON.parse(l.dataset.new)); changed(); }
      };
      (l.closest('.carousel') || l).after(add);
    });

    app.querySelectorAll('[data-href]').forEach((el) => {
      const wa = el.dataset.href === 'contacto.whatsapp';
      btn(ctl(el), wa ? 'Número' : 'Link', wa ? 'Cambiar número' : 'Cambiar link', () => {
        const u = prompt(wa ? 'Número de WhatsApp con código de país (ej. 549298…). Vacío oculta el botón.' : 'Link (https://…):', S.get(S.data, el.dataset.href));
        if (u !== null) { S.set(S.data, el.dataset.href, u.trim()); changed(); }
      });
    });

    app.querySelectorAll('[data-photo]').forEach((el) => {
      const p = el.dataset.photo, o = S.get(S.data, p), kind = p.startsWith('hero') ? 'hero' : p.startsWith('bio') ? 'bio' : 'g';
      const t = document.createElement('div');
      t.className = 'adm-photo'; t.contentEditable = false;
      t.innerHTML = `<button type="button">Cambiar foto</button><button type="button" data-alt>Descripción</button><label>Encuadre <input type="range" min="0" max="100" value="${o.pos}"></label>`;
      t.querySelector('button').onclick = (e) => { e.stopPropagation(); pick((url) => { o.src = newPath(kind, url); changed(); }); };
      t.querySelector('input').oninput = (e) => { o.pos = +e.target.value; el.querySelector('img').style.objectPosition = `center ${o.pos}%`; mark(true); };
      t.querySelector('[data-alt]').onclick = (e) => {
        e.stopPropagation();
        const v = prompt('Descripción de la foto (no se ve: la usan buscadores y lectores de pantalla):', o.alt);
        if (v !== null) { o.alt = v.trim(); changed(); }
      };
      el.append(t);
    });
  }
  S.after = () => {
    decorate();
    if (moving) app.querySelectorAll('.hero [data-path]').forEach((e) => (e.contentEditable = false));
  };

  /* ---------- Mover bloques de la portada (compu y celular por separado) ---------- */
  let moving = false;
  const device = () => (matchMedia('(max-width:760px)').matches ? 'cel' : 'pc');
  const moveBtn = btn($('#bar'), 'Mover bloques', 'Acomodar la portada arrastrando', () => setMoving(!moving));
  const resetBtn = btn($('#bar'), 'Posiciones originales', 'Volver al diseño original en este dispositivo', () => {
    if (S.data.hero.layout) delete S.data.hero.layout[device()];
    changed();
  });
  resetBtn.hidden = true;
  function setMoving(v) {
    if (!S.data) return;
    moving = v; resetBtn.hidden = !v;
    moveBtn.textContent = v ? 'Listo' : 'Mover bloques';
    document.body.classList.toggle('is-moving', v);
    S.mount();
    if (v) { scrollTo(0, 0); status(`Arrastrá los bloques de la portada (versión ${device() === 'cel' ? 'celular' : 'compu'})`); }
    else status(dirty ? 'Cambios sin publicar' : 'Todo publicado');
  }
  app.addEventListener('pointerdown', (e) => {
    const el = moving && e.target.closest('.hero [data-mv]');
    if (!el) return;
    e.preventDefault();
    const dev = device(), k = el.dataset.mv, u = innerWidth / 100, id = e.pointerId;
    const [x0, y0] = S.data.hero.layout?.[dev]?.[k] || [0, 0];
    const r = el.getBoundingClientRect(), h = el.closest('.hero').getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const clamp = (v, a, b) => Math.min(Math.max(0, b), Math.max(Math.min(0, a), v));   // no sale de la portada
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      const dx = clamp(ev.clientX - sx, h.left - r.left, h.right - r.right), dy = clamp(ev.clientY - sy, h.top - r.top, h.bottom - r.bottom);
      const layout = (S.data.hero.layout ??= {});
      (layout[dev] ??= {})[k] = [+(x0 + dx / u).toFixed(2), +(y0 + dy / u).toFixed(2)];
      S.place(); mark(true);
    };
    const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });

  /* Texto plano, sin Enter ni HTML pegado */
  app.addEventListener('input', (e) => {
    const t = e.target.closest('[data-path]');
    if (!t) return;
    S.set(S.data, t.dataset.path, t.textContent); mark(true);
    // El mismo dato puede verse en dos lugares (ej. Bio y Press): se actualizan juntos.
    app.querySelectorAll(`[data-path="${t.dataset.path}"]`).forEach((o) => { if (o !== t) o.textContent = t.textContent; });
  });
  app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('[data-path]')) { e.preventDefault(); e.target.blur(); } });
  app.addEventListener('paste', (e) => {
    if (!e.target.closest('[data-path]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' '));
  });
  // En edición los links no navegan (salvo el menú interno)
  app.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (moving && e.target.closest('.hero [data-mv]')) return e.preventDefault();
    if (a && (e.target.closest('[data-path]') || !(a.getAttribute('href') || '').startsWith('#'))) e.preventDefault();
  }, true);

  /* ---------- Controles ---------- */
  $('#gate-form').onsubmit = (e) => { e.preventDefault(); token = $('#token').value.trim(); $('#gate-err').textContent = ''; start(); };
  $('#pub').onclick = publish;
  btn($('#bar'), 'Título de pestaña', 'Texto de la pestaña del navegador', () => {
    const v = S.data && prompt('Título de la pestaña del navegador:', S.data.meta.title);
    if (v) { S.data.meta.title = v.trim(); mark(true); }
  });
  $('#disc').onclick = () => { if (confirm('¿Descartar todos los cambios sin publicar?')) load().catch((e) => status(e.message, true)); };
  $('#out').onclick = () => {
    try { localStorage.removeItem('fs_token'); sessionStorage.removeItem('fs_token'); } catch (e) { console.warn(e); }
    purgeStorage(); location.reload();
  };
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  if (token) start(); else $('#gate').hidden = false;
})();
