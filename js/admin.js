/* Panel /admin: login con token, edición inline y publicación vía GitHub Contents API. */
const GITHUB_OWNER = 'Tomasanfo';
const GITHUB_REPO = 'preskitpreset';
const GITHUB_BRANCH = 'main';

(() => {
  const S = Site, API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;
  const $ = (s) => document.querySelector(s), app = $('#app');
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

  async function start() {
    try {
      await gh('');                                       // valida el token contra el repo
      localStorage.setItem('fs_token', token);
      $('#gate').hidden = true; $('#bar').hidden = false;
      await load();
    } catch (e) {
      console.error('Error de acceso:', e);
      localStorage.removeItem('fs_token');
      $('#gate').hidden = false; $('#bar').hidden = true;
      $('#gate-err').textContent = e.status === 401 ? 'Token inválido o vencido.' : e.status === 404 ? 'El token no tiene acceso al repositorio o falta data/content.json.' : 'No se pudo conectar: ' + e.message;
    }
  }

  /* Explica por qué GitHub rechazó la escritura */
  async function why() {
    try {
      const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
      const me = (await r.json()).login || '?', repo = await gh(''), fine = token.startsWith('github_pat_');
      const who = `El token es de la cuenta "${me}". `;
      if (fine && repo.owner.type === 'User' && me.toLowerCase() !== GITHUB_OWNER.toLowerCase())
        return who + `El repo es de "${GITHUB_OWNER}": un token fine-grained no puede escribir en el repo de otra persona. Usá un token classic con public_repo.`;
      if (!repo.permissions?.push) return who + 'Esa cuenta no tiene permiso de escritura en el repo: el dueño tiene que invitarla como colaborador.';
      if (fine) return who + `Al token le falta Contents: Read and write sobre ${GITHUB_REPO}.`;
      return who + 'Al token classic le falta el permiso public_repo (o repo si es privado).';
    } catch (e) { return 'No se pudo diagnosticar: ' + e.message; }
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
      if (e.status === 403 || e.status === 404) status(await why(), true);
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
  S.after = decorate;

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
  $('#out').onclick = () => { localStorage.removeItem('fs_token'); location.reload(); };
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  if (token) start(); else $('#gate').hidden = false;
})();
