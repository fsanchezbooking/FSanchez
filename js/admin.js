/* Panel /admin: login con token, edición inline y publicación vía GitHub Contents API. */
/* Owner y repo salen de la URL de GitHub Pages; con dominio propio, de config.json o del login */
let GITHUB_OWNER = '', GITHUB_REPO = '', GITHUB_BRANCH = '';
const setRepo = (r) => { GITHUB_OWNER = r.owner; GITHUB_REPO = r.repo; GITHUB_BRANCH = r.branch || ''; };
const KEY = () => `epk_token_${GITHUB_OWNER}_${GITHUB_REPO}`.toLowerCase();
async function findRepo() {
  const h = location.hostname.toLowerCase(), m = h.match(/^([a-z0-9-]+)\.github\.io$/);
  if (m) {
    const s = location.pathname.split('/').filter(Boolean)[0];
    return { owner: m[1], repo: s && !/^(admin|index\.html)$/i.test(s) ? s : h };
  }
  try { const c = await (await fetch('../config.json', { cache: 'no-store' })).json(); if (c.owner && c.repo) return c; } catch (e) { console.warn(e); }
  return null;
}

(() => {
  const S = Site, API = () => `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;
  const $ = (s) => document.querySelector(s), app = $('#app');

  let token = '', sha = null, dirty = false;
  const uploaded = new Set();
  let live = new Set(), rev = 0;
  const refs = (j) => new Set(j.match(/assets\/[^"\\]+/g) || []);
  S.edit = true;

  /* ---------- GitHub ---------- */
  async function gh(path, opt = {}) {
    const r = await fetch(API() + path, {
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
    if (v) rev++;
    dirty = v; $('#bar').classList.toggle('dirty', v);
    $('#pub').disabled = !v; $('#disc').disabled = !v;
    status(v ? 'Cambios sin publicar' : 'Todo publicado');
  };

  async function load() {
    try {
      const f = await gh('/contents/data/content.json?ref=' + GITHUB_BRANCH);   // última versión real, sin caché de Pages
      sha = f.sha; S.data = JSON.parse(unb64(f.content)); live = refs(JSON.stringify(S.data));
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
    GITHUB_BRANCH ||= repo.default_branch;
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
      localStorage.setItem(KEY(), token);
      $('#gate').hidden = true; $('#bar').hidden = false;
      await load();
    } catch (e) {
      console.error('Error de acceso:', e);
      if (e.auth) localStorage.removeItem(KEY());   // un corte de red no borra el token
      $('#gate').hidden = false; $('#bar').hidden = true;
      $('#gate-err').textContent = e.auth ? e.message : 'No se pudo conectar: ' + e.message;
    }
  }

  const lock = (v) => document.querySelectorAll('#app,#bar,.apa').forEach((e) => (e.inert = v));
  async function publish() {
    const r0 = rev; lock(true); status('Publicando…');
    try {
      const json = JSON.stringify(S.data, null, 2) + '\n';
      for (const [p, url] of Object.entries(S.pending)) {
        if (uploaded.has(p) || !json.includes('"' + p + '"')) continue;
        await gh('/contents/' + p, { method: 'PUT', body: JSON.stringify({ message: 'Admin: sube ' + p, content: url.split(',')[1], branch: GITHUB_BRANCH }) });
        uploaded.add(p);
      }
      const r = await gh('/contents/data/content.json', { method: 'PUT', body: JSON.stringify({ message: 'Admin: actualiza contenido', content: b64(json), sha, branch: GITHUB_BRANCH }) });
      sha = r.content.sha;
      // Borra las fotos que dejaron de usarse (solo después de guardar el contenido)
      const now = refs(json); let left = 0;
      for (const p of live) {
        if (now.has(p)) continue;
        try {
          const f = await gh(`/contents/${p}?ref=${GITHUB_BRANCH}`);
          await gh('/contents/' + p, { method: 'DELETE', body: JSON.stringify({ message: 'Admin: borra ' + p, sha: f.sha, branch: GITHUB_BRANCH }) });
        } catch (e) { if (e.status !== 404) { left++; now.add(p); } }
      }
      live = now; mark(rev !== r0);
      if (rev === r0) status('Publicado. El sitio se actualiza en ~1 minuto.' + (left ? ` Quedaron ${left} fotos viejas sin borrar.` : ''));
    } catch (e) {
      status('Error al publicar: ' + e.message, true);
      if ([401, 403, 404].includes(e.status)) await checkToken().catch((x) => status(x.message, true));
      $('#pub').disabled = false;
    } finally { lock(false); }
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
        if (kind === 'photo') pick((url) => { arr.push({ src: newPath('g', url), alt: `${S.data.hero.name1} ${S.data.hero.name2} en cabina`, pos: 50 }); changed(); });
        else if (kind === 'video') {
          const u = prompt('Pegá el link del video (YouTube, Shorts, youtu.be o reel de Instagram):');
          if (!u) return;
          const v = S.parseVideo(u);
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
      t.querySelector('input').oninput = (e) => { o.pos = +e.target.value; const im = el.querySelector('img'); if (im) im.style.objectPosition = `center ${o.pos}%`; mark(true); };
      t.querySelector('[data-alt]').onclick = (e) => {
        e.stopPropagation();
        const v = prompt('Descripción de la foto (no se ve: la usan buscadores y lectores de pantalla):', o.alt);
        if (v !== null) { o.alt = v.trim(); changed(); }
      };
      el.append(t);
    });
  }
  /* ---------- Ayuda: qué hace cada botón (solo en el panel) ---------- */
  const TIPS = [
    ['.hero', 'before', `CÓMO EDITAR: tocá cualquier texto para cambiarlo. El público no ve nada hasta que tocás «Publicar cambios».
• Publicar cambios: guarda todo en tu sitio.
• Descartar: borra lo que todavía no publicaste.
• Ver sitio público: abre la página como la ve la gente.
• Título de pestaña: el nombre que aparece en la pestaña del navegador.
• Cerrar sesión: sale del panel y olvida tu token.
• Ocultar ayuda: esconde estas explicaciones.
• ↑ ↓ ordenan, × elimina, «+ Agregar» suma uno nuevo.`],
    ['.hero__bar', 'append', `PORTADA
• Escuchar (reproductor): suena tu audio de SoundCloud.
• Booking: lleva al formulario de contacto del final.
• WhatsApp: abre un chat con vos (solo aparece si cargaste tu número, abajo en Booking).
• MENU / INFO: en el celular abre el índice de secciones.
• Cambiar foto: sube otra desde tu dispositivo. Descripción: texto oculto para buscadores. Encuadre: acomoda la foto dentro del marco.`],
    ['#soundcloud .tracks', 'before', '«+ Agregar»: suma un tema a tu lista. En cada tema, «Link» es para pegar su dirección de SoundCloud.'],
    ['#soundcloud .prof', 'after', '«Abrir perfil»: esta tarjeta lleva a tu SoundCloud. Con «Link» cambiás la dirección.'],
    ['.chan .rows', 'before', 'CANALES: con «Link» pegás el canal de cada productora. Con link dice ESCUCHAR y se puede tocar; sin link dice PRONTO.'],
    ['#bio .bio', 'before', 'BIO: párrafos sobre vos y ficha con tus datos.'],
    ['#bio .credits', 'before', 'Listas de productoras, cabinas (artistas con los que tocaste) y plazas.'],
    ['#videos .videos', 'before', '«+ Agregar video/reel»: pegá un link de YouTube o Instagram. La gente lo toca y lo ve en grande. «YT ↗ / IG ↗» lo abre en la app.'],
    ['.press__bio .act', 'after', '«Copiar bio corta / completa»: copia ese texto para que un productor o la prensa lo pegue donde quiera.'],
    ['#mosaic', 'before', 'FOTOS DE PRENSA: la gente toca una foto para verla en grande. «Descargar HD» baja solo esa foto. «+ Subir foto» agrega otra.'],
    ['.b--zip', 'after', '«Bajar todo (.zip)»: descarga de una sola vez todas las fotos de arriba, la bio corta, la bio completa y tu email.'],
    ['#contacto .book', 'before', `FORMULARIO: la persona elige Club, Festival o Privado, fecha y lugar, y el mensaje se arma solo.
• WhatsApp: te manda ese mensaje. Cargá tu número con «Número»; si queda vacío, el botón no se muestra.
• Escribir por mail: abre su correo con el mensaje ya escrito.
• Copiar email: copia tu dirección.`],
    ['#contacto .soc', 'after', 'Estos botones abren tu Instagram y tu SoundCloud. Con «Link» cambiás cada dirección.']
  ];
  const addTips = () => TIPS.forEach(([sel, where, text]) => {
    const el = app.querySelector(sel);
    if (!el) return;
    const p = document.createElement('p');
    p.className = 'adm-tip'; p.textContent = text;
    el[where](p);
  });
  const helpBtn = btn($('#bar'), 'Ocultar ayuda', 'Mostrar u ocultar las explicaciones', () => {
    helpBtn.textContent = document.body.classList.toggle('no-tips') ? 'Ver ayuda' : 'Ocultar ayuda';
  });
  /* ---------- Apariencia ---------- */
  const MAX = 4;   // diseños guardados por sitio
  const SZ = [['sizeTitle', 'Títulos (nombre y secciones)'], ['sizeText', 'Textos']];
  const LBL = { accent: 'Color principal / efectos', bg: 'Fondo', surface: 'Tarjetas / paneles', text: 'Texto' };
  const pn = document.createElement('aside');
  pn.className = 'apa'; pn.hidden = true;
  pn.innerHTML = `<h3>Estilos completos</h3><small class="apa__hint">Cambian colores, tipografía, tamaños y forma del sitio.</small><div class="apa__g" data-styles>Cargando…</div>
    <h3>Paletas</h3><div class="apa__g">${Object.entries(Theme.PRESETS).map(([n, p]) => `<button type="button" data-pre="${n}"><i style="background:${p[0]}"></i>${n}</button>`).join('')}</div>
    <h3>Ajuste propio</h3>${Theme.KEYS.map((k) => `<label>${LBL[k]}<span><input type="color" data-c="${k}"><input type="text" data-c="${k}" maxlength="7" aria-label="HEX ${LBL[k]}"></span></label>`).join('')}
    <h3>Tipografías</h3><small class="apa__hint">${Object.keys(Theme.FONTS).length} combinaciones. Deslizá la lista y tocá una para probarla.</small><div class="apa__f">${Object.entries(Theme.FONTS).map(([k, f]) => `<button type="button" data-font="${k}"><b style="font-family:'${f[1]}'"></b><small style="font-family:'${f[2]}'">${f[0]} · ${f[1]} + ${f[2]}</small></button>`).join('')}</div>
    <h3>Tamaños</h3><small class="apa__hint">Si un título o un texto se sale de la pantalla, bajalo acá.</small>${SZ.map(([k, l]) => `<label>${l}<span class="apa__r"><input type="range" data-z="${k}" min="${Theme.SIZES[k][0] * 100}" max="${Theme.SIZES[k][1] * 100}" step="5" aria-label="${l}"><output data-o="${k}"></output><button type="button" data-zr="${k}" title="Volver a 100%">100%</button></span></label>`).join('')}
    <h3>Mis diseños</h3><small class="apa__hint">Guardá hasta ${MAX} combinaciones de colores, tipografía y tamaños y cambiá entre ellas con un toque. Se guardan al publicar.</small><div class="apa__g apa__s" data-slots></div>
    <button type="button" data-rst>Restaurar defecto</button>`;
  document.body.append(pn);
  /* Diseños guardados: viven en content.json → theme.saved (colores + tipografía) */
  const snap = (t) => ({ ...Object.fromEntries(Theme.KEYS.map((k) => [k, String(t[k]).toLowerCase()])), font: t.font, sizeTitle: Theme.size(t, 'sizeTitle'), sizeText: Theme.size(t, 'sizeText'), style: { ...(t.style || {}) }, preset: t.preset || '' });
  const valid = (d) => d && Theme.KEYS.every((k) => Theme.hex(d[k])) && Theme.FONTS[d.font];
  const shape = (t) => JSON.stringify(Object.entries(t.style || {}).sort());
  const same = (a, b) => a.font === b.font && shape(a) === shape(b) && SZ.every(([k]) => Theme.size(a, k) === Theme.size(b, k)) && Theme.KEYS.every((k) => String(a[k]).toLowerCase() === String(b[k]).toLowerCase());
  const saved = () => (Array.isArray(S.data.theme.saved) ? S.data.theme.saved : []).filter(valid).slice(0, MAX);
  const slots = () => {
    const cur = S.data.theme, list = saved();
    pn.querySelector('[data-slots]').innerHTML = Array.from({ length: MAX }, (_, i) => {
      const d = list[i];
      if (!d) return `<button type="button" class="apa__add" data-add>+ Guardar diseño actual<small>Lugar ${i + 1} libre</small></button>`;
      return `<div class="apa__slot"><button type="button" class="apa__use" data-use="${i}" aria-pressed="${same(d, cur)}" title="Usar este diseño"><span class="apa__sw">${Theme.KEYS.map((k) => `<i style="background:${d[k]}"></i>`).join('')}</span><b>Diseño ${i + 1}</b><small>${Theme.FONTS[d.font][0]}</small></button>`
        + `<span class="apa__tools"><button type="button" data-upd="${i}" title="Reemplazar con el diseño actual" aria-label="Reemplazar el diseño ${i + 1} con el actual">↻</button><button type="button" data-del="${i}" title="Eliminar" aria-label="Eliminar el diseño ${i + 1}">✕</button></span></div>`;
    }).join('');
  };
  /* Estilos completos: se leen de /presets (ver presets/README.md) */
  let presets = [];
  const marks = () => pn.querySelectorAll('[data-est]').forEach((b) => {
    const p = presets.find((x) => x.id === b.dataset.est);
    b.setAttribute('aria-pressed', !!(p && S.data && same(Theme.presetTheme(p), S.data.theme)));
  });
  /* Todo .json de /presets aparece solo (menos index.json y los que empiezan con "_"). index.json solo define el orden. */
  const readJson = async (n) => JSON.parse(unb64((await gh(`/contents/presets/${encodeURIComponent(n)}?ref=${GITHUB_BRANCH}`)).content));
  async function repoPresets() {
    const files = (await gh('/contents/presets?ref=' + GITHUB_BRANCH)).map((f) => f.name).filter((n) => n.endsWith('.json') && n !== 'index.json' && !n.startsWith('_'));
    let order = [];
    try { const o = await readJson('index.json'); if (Array.isArray(o)) order = o; } catch (e) { console.warn(e); }
    const pos = (n) => { const i = order.indexOf(n.slice(0, -5)); return i < 0 ? order.length : i; };
    files.sort((a, b) => pos(a) - pos(b) || a.localeCompare(b));
    const bad = [];
    const list = await Promise.all(files.map(async (n) => {
      try { const p = await readJson(n); if (p.name && valid(p.theme)) return { ...p, id: n.slice(0, -5) }; } catch (e) { console.warn(n, e); }
      bad.push(n); return null;
    }));
    return { list: list.filter(Boolean), bad };
  }
  async function loadStyles() {
    let r;
    try { r = await repoPresets(); } catch (e) { console.warn(e); r = { list: await Theme.loadPresets(), bad: [] }; }
    presets = r.list;
    const box = pn.querySelector('[data-styles]');
    box.textContent = presets.length ? '' : 'No se encontraron estilos. Revisá que la carpeta presets/ esté subida al repo.';
    presets.forEach((p) => {
      const b = document.createElement('button'), i = document.createElement('i'), d = document.createElement('small');
      b.type = 'button'; b.dataset.est = p.id; i.style.background = p.theme.accent; d.textContent = p.desc || '';
      b.append(i, p.name, d); box.append(b);
    });
    if (r.bad.length) {
      const w = document.createElement('small');
      w.style.gridColumn = '1/-1'; w.textContent = 'Archivos con errores: ' + r.bad.join(', ');
      box.append(w);
    }
    marks();
  }
  /* Muestras de la lista: cada fuente se pide recién al abrir el panel */
  const loadSamples = () => {
    if (!document.querySelector('[data-sample]')) Object.values(Theme.FONTS).forEach((f) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.dataset.sample = ''; l.href = `https://fonts.googleapis.com/css2?family=${f[5]}&display=swap`;
      document.head.append(l);
    });
    const list = pn.querySelector('.apa__f'), on = list.querySelector('[aria-pressed=true]');
    if (on) list.scrollTop = on.offsetTop - 6;
  };
  const sync = () => {
    const t = S.data.theme;
    pn.querySelectorAll('[data-font] b').forEach((b) => (b.textContent = `${S.data.hero.name1} ${S.data.hero.name2}`));
    pn.querySelectorAll('[data-c]').forEach((i) => { if (i !== document.activeElement) i.value = t[i.dataset.c]; });
    pn.querySelectorAll('[data-z]').forEach((i) => { const v = Math.round(Theme.size(t, i.dataset.z) * 100); if (i !== document.activeElement) i.value = v; pn.querySelector(`[data-o="${i.dataset.z}"]`).textContent = v + '%'; });
    pn.querySelectorAll('[data-font]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.font === t.font));
    slots();
    marks();
  };
  const setT = (o) => { S.data.theme = { ...S.data.theme, ...o }; Theme.apply(S.data.theme); mark(true); sync(); };
  pn.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const ds = b.dataset, list = saved();
    if (ds.est) { const x = presets.find((q) => q.id === ds.est); if (x) setT(Theme.presetTheme(x)); return; }
    if (ds.zr) { setT({ [ds.zr]: 1 }); return; }
    if ('use' in ds) { if (list[+ds.use]) setT(snap(list[+ds.use])); return; }
    if ('add' in ds) { if (list.length < MAX) setT({ saved: [...list, snap(S.data.theme)] }); return; }
    if ('upd' in ds) { list[+ds.upd] = snap(S.data.theme); setT({ saved: list }); return; }
    if ('del' in ds) { setT({ saved: list.filter((_, i) => i !== +ds.del) }); return; }
    const p = Theme.PRESETS[b.dataset.pre];
    if (p) setT(Object.fromEntries(Theme.KEYS.map((k, i) => [k, p[i]])));
    else if (b.dataset.font) setT({ font: b.dataset.font });
    else if ('rst' in b.dataset) setT(Theme.DEF);
  });
  pn.addEventListener('input', (e) => { const z = e.target.dataset.z; if (z) { setT({ [z]: Math.round(+e.target.value) / 100 }); return; } const k = e.target.dataset.c; if (k && Theme.hex(e.target.value)) setT({ [k]: e.target.value.toLowerCase() }); });
  btn($('#bar'), 'Apariencia', 'Colores, tipografías y tamaños', () => { if (!S.data) return; pn.hidden = !pn.hidden; sync(); if (!pn.hidden) { loadSamples(); loadStyles(); } });
  S.after = () => { decorate(); addTips(); sync(); };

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
  $('#gate-form').onsubmit = (e) => {
    e.preventDefault(); $('#gate-err').textContent = '';
    if (!$('#repo-f').hidden) {
      const owner = $('#owner').value.trim(), repo = $('#repo').value.trim();
      if (!owner || !repo) { $('#gate-err').textContent = 'Completá usuario y repositorio.'; return; }
      setRepo({ owner, repo }); localStorage.setItem('epk_repo', owner + '/' + repo);
    }
    token = $('#token').value.trim(); start();
  };
  $('#pub').onclick = publish;
  btn($('#bar'), 'Título de pestaña', 'Texto de la pestaña del navegador', () => {
    const v = S.data && prompt('Título de la pestaña del navegador:', S.data.meta.title);
    if (v) { S.data.meta.title = v.trim(); mark(true); }
  });
  $('#disc').onclick = () => { if (confirm('¿Descartar todos los cambios sin publicar?')) load().catch((e) => status(e.message, true)); };
  $('#out').onclick = () => {
    try { localStorage.removeItem(KEY()); } catch (e) { console.warn(e); }
    location.reload();
  };
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  findRepo().then((r) => {
    localStorage.removeItem('demo_token');   // clave compartida de versiones anteriores
    if (r) { setRepo(r); token = localStorage.getItem(KEY()) || ''; }
    else { $('#repo-f').hidden = false; [$('#owner').value, $('#repo').value = ''] = (localStorage.getItem('epk_repo') || '').split('/'); }
    if (token) start(); else $('#gate').hidden = false;
  });
})();
