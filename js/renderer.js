/* Motor compartido (sitio público y /admin). Lee window.BASE_PATH ('./' en la raíz, '../' en /admin). */
(function () {
  const B = window.BASE_PATH || './';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (o, p) => (p ? p.split('.').reduce((a, k) => a?.[k], o) : o);
  const set = (o, p, v) => { const k = p.split('.'), l = k.pop(); get(o, k.join('.'))[l] = v; };
  const safe = (u) => (/^(https?:|mailto:|#)/.test(u || '') ? u : '#');
  const isO = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const mrg = (a, b) => (isO(a) && isO(b) ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, mrg(a[k], b[k])])) : b === undefined ? a : b);

  /* Valores neutros si falta un dato en data/content.json */
  const DEFAULT_CONTENT = {
  "meta": {
    "title": "Press Kit"
  },
  "hero": {
    "name1": "",
    "name2": "",
    "tag": "",
    "lead": "",
    "btn1": "Escuchar",
    "btn2": "Booking",
    "photo": {
      "src": "",
      "alt": "",
      "pos": 50
    }
  },
  "bio": {
    "kicker": "Bio",
    "title": "Bio",
    "paragraphs": [],
    "photo": {
      "src": "",
      "alt": "",
      "pos": 50
    },
    "facts": [],
    "productorasTitle": "Productoras",
    "productoras": [],
    "lineupTitle": "Cabinas",
    "lineup": [],
    "plazas": []
  },
  "soundcloud": {
    "kicker": "Audio",
    "title": "Audio",
    "sub": "",
    "url": "",
    "cardTitle": "SoundCloud",
    "cardText": "Sets y temas.",
    "btn": "Abrir perfil",
    "items": []
  },
  "videos": {
    "kicker": "Live",
    "title": "Live",
    "sub": "",
    "items": []
  },
  "canales": {
    "kicker": "Canales",
    "title": "Canales",
    "sub": "",
    "cardText": "",
    "items": []
  },
  "fotos": {
    "kicker": "Press",
    "title": "Press",
    "sub": "Bio, fotos en alta y datos para prensa.",
    "bioCorta": "",
    "items": []
  },
  "contacto": {
    "kicker": "Booking",
    "title": "Booking",
    "sub": "Fechas, colaboraciones y prensa.",
    "email": "",
    "whatsapp": "",
    "btnMail": "Escribir por mail",
    "instagram": "",
    "instagramLabel": "Instagram",
    "btnSc": "SoundCloud"
  },
  "footer": "",
  "ui": {
    "strip": "",
    "loc": "",
    "plazasTitle": "Plazas",
    "email": "Email",
    "instagram": "Instagram",
    "soundcloud": "SoundCloud",
    "copyShort": "Copiar bio corta",
    "copyFull": "Copiar bio completa",
    "zip": "Bajar todo (.zip)",
    "menu": "[MENU / INFO]",
    "listen": "ESCUCHAR ↗",
    "soon": "PRONTO",
    "dl": "[ DESCARGAR HD ↓ ]",
    "club": "Club",
    "festival": "Festival",
    "private": "Privado",
    "clubText": "una fecha en club",
    "festivalText": "una fecha en festival",
    "privateText": "un evento privado",
    "date": "Fecha",
    "place": "Lugar",
    "message": "Mensaje",
    "template": "Hola, quería consultar disponibilidad para {tipo}{fecha}{lugar}. ¿Me pasás cachet y condiciones? Gracias.",
    "whatsappBtn": "WhatsApp",
    "copyEmail": "Copiar email",
    "tag": "EPK",
    "sheet": "TECH SPEC SHEET",
    "stream": "[AUDIO_STREAM]",
    "clip": "CLIP",
    "plate": "PLATE",
    "msg": {
      "noAudio": "Todavía no hay audio",
      "loading": "Cargando audio…",
      "noTrackAudio": "Este tema todavía no tiene audio",
      "audioFail": "No se pudo cargar el audio. Tocá play para reintentar.",
      "copied": "Copiado",
      "copiedBtn": "COPIADO ✓",
      "copyFail": "No se pudo copiar",
      "zipBusy": "ARMANDO…",
      "zipFail": "No se pudo armar el .zip",
      "noLink": "Todavía no hay un link cargado",
      "loadFail": "No se pudo mostrar el contenido. Probá recargar en unos minutos.",
      "play": "Play",
      "volume": "Volumen",
      "on": "el",
      "in": "en",
      "subject": "Booking"
    }
  },
  "theme": {
    "accent": "#d4ff00",
    "bg": "#080809",
    "surface": "#0e0e10",
    "text": "#f2f2f0",
    "font": "original",
    "saved": []
  }
};

  const WF = (() => { let s = ''; for (let i = 0; i < 96; i++) { const h = 3 + Math.abs(Math.sin(i * .43) * Math.sin(i * .11 + 1)) * 17 + ((i * 37) % 7) * .5; s += `<rect x="${i * 4}" y="${(24 - h) / 2}" width="2" height="${h}"/>`; } return 'url(data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 24" preserveAspectRatio="none">${s}</svg>`) + ')'; })();
  const slug = (h) => `${h.name1} ${h.name2}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'artista';
  const IDS = ['soundcloud', 'bio', 'videos', 'fotos', 'contacto'];

  function parseVideo(u) {
    u = (u || '').trim();
    let m = u.match(/(?:youtube\.com\/(?:shorts|embed|live)\/|youtu\.be\/|[?&]v=)([\w-]{11})/);
    if (m) return { type: 'youtube', id: m[1], short: /\/shorts\//.test(u) };
    m = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]+)/);
    if (m) return { type: 'instagram', id: m[1] };
    return /^[\w-]{11}$/.test(u) ? { type: 'youtube', id: u, short: true } : null;
  }

  const Site = {
    base: B, DEFAULT: DEFAULT_CONTENT, data: null, pending: {}, edit: false, after: null, onui: null, get, set, parseVideo, esc, slug,

    src(p) { return this.pending[p] || (/^(https?:|data:)/.test(p) ? p : B + p); },
    wa() { return String(this.data.contacto.whatsapp || '').replace(/\D/g, ''); },

    async load() {
      try {
        const r = await fetch(B + 'data/content.json?v=' + Date.now(), { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        this.data = mrg(DEFAULT_CONTENT, await r.json());
      } catch (e) {
        console.error('No se pudo leer data/content.json, uso el contenido por defecto:', e);
        this.data = structuredClone(DEFAULT_CONTENT);
      }
    },

    mount() { this.render(); this.ui(); if (this.after) this.after(); },
    ui() { if (this.onui) this.onui(); },

    render() {
      const S = this, ed = this.edit, d = (this.data = mrg(structuredClone(DEFAULT_CONTENT), this.data)), N = (v) => esc(JSON.stringify(v));
      window.Theme.apply(d.theme);
      const T = (p, tag = 'span', c = '') => `<${tag}${c ? ` class="${c}"` : ''} data-path="${p}">${esc(get(d, p))}</${tag}>`;
      const ph = (p, c, eager, x = '') => { const o = get(d, p); return `<div class="${c}" data-photo="${p}">${o.src ? `<img src="${esc(S.src(o.src))}" alt="${esc(o.alt)}" style="object-position:center ${o.pos}%"${eager ? '' : ' loading="lazy"'}>${x}` : ''}</div>`; };
      const head = (k) => `<header class="sh">${T(k + '.title', 'h2')}</header>` + (d[k].sub !== undefined ? T(k + '.sub', 'p', 'section__sub') : '');
      const sec = (k, body, c = '') => !has[k] ? '' : `<section id="${k}" class="section ${c}"><div class="wrap">${head(k)}${body}</div></section>`;
      const list = (p, cls, tag, make, add) => `<${tag} class="${cls}" data-list="${p}"${add ? ` data-new="${N(add)}"` : ''}>${get(d, p).map(make).join('')}</${tag}>`;
      const tr = d.soundcloud.items, c = d.contacto, wa = S.wa(), f0 = tr[0];
      const sc = d.soundcloud, au = ed || sc.url || tr.some((t) => t.url) ? '' : ' hidden';
      const off = (v) => (ed || v ? '' : ' hidden');
      const has = {
        soundcloud: ed || !!(sc.url || tr.length || d.canales.items.length),
        bio: ed || [d.bio.paragraphs, d.bio.facts, d.bio.productoras, d.bio.lineup, d.bio.plazas].some((x) => x.length) || !!d.bio.photo.src,
        videos: ed || !!d.videos.items.length,
        fotos: ed || !!(d.fotos.items.length || d.fotos.bioCorta),
        contacto: ed || !!(c.email || wa || c.instagram || sc.url)
      };
      const ids = IDS.filter((k) => has[k]);
      const links = ids.map((k) => `<a href="#${k}">${T(k + '.kicker')}</a>`).join('');
      const waA = (cls) => (wa ? `<a class="${cls}" data-wa href="https://wa.me/${wa}" target="_blank" rel="noopener">${esc(d.ui.whatsappBtn)}</a>` : '');

      const hero = `<header class="hero" id="top">${ph('hero.photo', 'hero__photo', 1, '<span class="hud">[IMG_01 // ARCHIVE]</span>')}
        <div class="hero__in"><p class="strip">${T('ui.strip')}${T('ui.loc', 'span', 'hud hud--loc')}</p>
        <div class="hero__mid">${T('hero.tag', 'p', 'hero__tag')}${T('hero.lead', 'p', 'hero__lead')}</div>
        <h1 class="hero__name">${T('hero.name1')} ${T('hero.name2')}</h1>
        <div class="hero__bar"><div class="qp"${au}><button class="qp__p" type="button" data-play="${f0 ? 0 : 'cur'}" aria-label="Reproducir"></button><div class="qp__m">${T('hero.btn1', 'span', 'qp__l')}<i class="qp__w" style="--wf:${WF}"></i><span class="qp__r"><span class="qp__t" data-hero-t>${esc(f0 ? f0.title : d.soundcloud.cardTitle)}</span><span class="qp__time" data-time>0:00</span></span></div></div>
        <a class="lnk lnk--cta"${off(has.contacto)} href="#contacto">${T('hero.btn2')}</a>${ed ? T('ui.whatsappBtn', 'span', 'lnk') : waA('lnk')}</div></div></header>`;

      const nav = `<nav class="nav" aria-label="Secciones"><a class="nav__mark" href="#top">${esc(d.hero.name1)} ${esc(d.hero.name2)}</a>
        ${ed ? T('ui.menu', 'span', 'nav__m') : `<button class="nav__m dock__i" type="button" data-sheet aria-expanded="false">${esc(d.ui.menu)}</button>`}<div class="nav__l">${links}<i class="nav__i"></i></div>
        <div class="nav__r">${ed ? '' : '<button class="nav__st"'+au+' type="button" data-play="cur"><span class="eq"></span><span data-now>'+esc(d.ui.msg.play)+'</span></button>'}<a class="nav__cta"${off(has.contacto)} href="#contacto">${T('contacto.kicker')}</a></div></nav>`;

      const trk = (t, i) => `<li class="trk" data-item data-href="soundcloud.items.${i}.url" data-i="${i}"><span class="trk__n">${String.fromCharCode(65 + (i >> 2))}${(i % 4) + 1}</span>
        <span class="trk__t" data-path="soundcloud.items.${i}.title">${esc(t.title)}</span><span class="trk__m" data-path="soundcloud.items.${i}.meta">${esc(t.meta)}</span>
        <button class="trk__p" type="button" data-play="${i}" aria-label="Reproducir ${esc(t.title)}"></button><a class="trk__sc" href="${esc(safe(t.url))}" target="_blank" rel="noopener">SC ↗</a><i class="trk__bar"><b></b></i></li>`;
      const canal = (x, i) => {
        const o = !!x.link, t = o ? 'a' : 'div';
        return `<li data-item data-href="canales.items.${i}.link"><${t} class="ch${o ? '' : ' is-off'}"${o ? ` href="${esc(safe(x.link))}" target="_blank" rel="noopener"` : ''}><span data-path="canales.items.${i}.nombre">${esc(x.nombre)}</span><em>${T(o ? 'ui.listen' : 'ui.soon')}</em></${t}></li>`;
      };
      const audio = sec('soundcloud', `
        ${tr.length && !ed ? `<div class="deck"><button type="button" data-step="-1" aria-label="Anterior">‹</button><button type="button" data-step="1" aria-label="Siguiente">›</button><div class="seek" data-seek role="slider" aria-label="Progreso" tabindex="0"><b></b></div><span data-time>0:00</span></div>` : ''}
        ${list('soundcloud.items', 'tracks', 'ol', trk, { title: 'Nuevo tema', url: '', meta: '' })}
        <a class="prof"${off(sc.url)} href="${esc(safe(d.soundcloud.url))}" data-href="soundcloud.url" target="_blank" rel="noopener">${T('soundcloud.cardTitle', 'span', 'prof__t')}${T('soundcloud.cardText', 'span', 'prof__x')}${T('soundcloud.btn', 'span', 'prof__b')}</a>
        <div class="chan"${off(d.canales.items.length)}>${T('canales.title', 'h3', 'subhead')}${T('canales.sub', 'p', 'chan__sub')}${list('canales.items', 'rows rows--ch', 'ul', canal, { nombre: 'Nuevo canal', link: '' })}</div>`);

      const cred = (t, p, n) => `<div class="cred"${off(get(d, p).length)}>${T(t, 'h3', 'cred__h')}${list(p, 'rows', 'ul', (x, i) => `<li data-item><span data-path="${p}.${i}">${esc(x)}</span></li>`, n)}</div>`;
      const bio = sec('bio', `<div class="bio">
        ${list('bio.paragraphs', 'bio__text', 'div', (p, i) => `<div data-item><p${i ? '' : ' class="lead"'} data-path="bio.paragraphs.${i}">${esc(p)}</p></div>`, 'Nuevo párrafo')}
        <aside class="ficha">${ph('bio.photo', 'ficha__photo')}${list('bio.facts', 'facts', 'dl', (f, i) => `<div data-item><dt data-path="bio.facts.${i}.k">${esc(f.k)}</dt><dd data-path="bio.facts.${i}.v">${esc(f.v)}</dd></div>`, { k: 'Dato', v: 'Valor' })}</aside></div>
        <div class="credits">${cred('bio.productorasTitle', 'bio.productoras', 'Nueva productora')}${cred('bio.lineupTitle', 'bio.lineup', 'Nuevo artista')}${cred('ui.plazasTitle', 'bio.plazas', 'Nueva plaza')}</div>`);

      const vid = (v, i) => {
        const yt = v.type === 'youtube', url = yt ? `https://www.youtube.com/watch?v=${v.id}` : `https://www.instagram.com/reel/${v.id}/`, wide = yt && !v.short;
        const inner = yt
          ? `<img src="https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg" data-f="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy" onload="if(this.naturalWidth<200)this.src=this.dataset.f" onerror="this.onerror=null;this.src=this.dataset.f">`
          : `<span class="ig"><b>REEL</b><span>INSTAGRAM</span><u>${esc(v.id)}</u></span>`;
        return `<div data-item class="vid vid--${wide ? 'w' : 't'}"><button class="video__cover${yt ? '' : ' is-ig'}" type="button" data-vid="${i}" aria-label="Abrir video">${inner}</button><a class="video__link" href="${url}" target="_blank" rel="noopener">${yt ? 'YT' : 'IG'} ↗</a></div>`;
      };
      const videos = sec('videos', `<div class="videos" data-list="videos.items" data-add="video">${d.videos.items.map(vid).join('')}</div>`);

      const row = (k, v, x = '') => `<div${x}><dt>${k}</dt><dd>${v}</dd></div>`;
      const spec = d.bio.facts.slice(0, 3).map((f, i) => row(T(`bio.facts.${i}.k`), T(`bio.facts.${i}.v`))).join('')
        + (!(ed || c.email) ? '' : row(T('ui.email'), T('contacto.email'))) + (!(ed || c.instagram) ? '' : row(T('ui.instagram'), T('contacto.instagramLabel')))
        + (!(ed || d.soundcloud.url) ? '' : row(T('ui.soundcloud'), esc(String(d.soundcloud.url).replace(/^https?:\/\/(www\.)?/, '') || ''), ' data-href="soundcloud.url"'));
      const bt = (p, cls, attr) => (ed ? T(p, 'span', cls) : `<button class="${cls}" type="button" ${attr}>${esc(get(d, p))}</button>`);
      const press = sec('fotos', `<div class="press">
        <div class="press__bio"${off(d.fotos.bioCorta)}>${T('fotos.bioCorta', 'p', 'press__short')}<div class="act">${bt('ui.copyShort', 'b', 'data-copy="short"')}${bt('ui.copyFull', 'b', 'data-copy="full"')}</div></div>
        <dl class="spec">${spec}</dl></div>
        <div class="mosaic" id="mosaic" data-list="fotos.items" data-add="photo">${d.fotos.items.map((o, i) => `<figure class="m p${i % 3}" data-item data-photo="fotos.items.${i}"><img src="${esc(S.src(o.src))}" alt="${esc(o.alt)}" style="object-position:center ${o.pos}%" loading="lazy"><a class="dl" href="${esc(S.src(o.src))}" download="${slug(d.hero)}-${i + 1}.jpg">${T('ui.dl')}</a></figure>`).join('')}</div>
        ${ed || d.fotos.items.length ? bt('ui.zip', 'b b--zip', 'data-zip') : ''}`);

      const soc = `<div class="soc"><a${off(c.instagram)} href="${esc(safe(c.instagram))}" data-href="contacto.instagram" target="_blank" rel="noopener">${T('contacto.instagramLabel')}</a><a${off(d.soundcloud.url)} href="${esc(safe(d.soundcloud.url))}" data-href="soundcloud.url" target="_blank" rel="noopener">${T('contacto.btnSc')}</a></div>`;
      const opt = (k) => `<div class="adm-seg">${T('ui.' + k)}<small>En el mensaje dice:</small>${T('ui.' + k + 'Text')}</div>`;
      const fld = (p, type) => `<div class="fld">${T(p)}<input type="${type}" disabled></div>`;
      const form = ed
        ? `<div class="book"><div class="book__f"><div class="seg">${['club', 'festival', 'private'].map(opt).join('')}</div>${fld('ui.date', 'date')}${fld('ui.place', 'text')}</div>
          <div class="book__o"><div class="fld">${T('ui.message')}${T('ui.template', 'div', 'adm-msg')}<small class="adm-help">{tipo}, {fecha} y {lugar} se completan solos: no los borres.</small></div>
          <div class="act"><span class="adm-wa" data-href="contacto.whatsapp">${T('ui.whatsappBtn', 'span', 'b b--go')}</span>${T('contacto.btnMail', 'span', 'b b--go')}${T('ui.copyEmail', 'span', 'b')}</div></div></div>`
        : `<div class="book"><div class="book__f"><div class="seg" role="group" aria-label="Tipo de fecha">${[['Club', 'club'], ['Festival', 'festival'], ['Privado', 'private']].map(([t, k], i) => `<button type="button" data-bt="${t}" aria-pressed="${!i}">${esc(d.ui[k])}</button>`).join('')}</div>
          <label class="fld"><span>${esc(d.ui.date)}</span><input id="bk-d" type="date"></label><label class="fld"><span>${esc(d.ui.place)}</span><input id="bk-p" type="text" autocomplete="off"></label></div>
          <div class="book__o"><label class="fld"><span>${esc(d.ui.message)}</span><textarea id="bk-m" rows="7"></textarea></label>
          <div class="act">${waA('b b--go')}${c.email ? `<a class="b b--go" data-mail href="mailto:${esc(c.email)}">${esc(c.btnMail)}</a><button class="b" type="button" data-copy="email">${esc(d.ui.copyEmail)}</button>` : ''}</div></div></div>`;
      const contacto = sec('contacto', (ed || c.email || wa ? form : '') + soc, 'section--last');

      const dock = ed ? `<nav class="dock">${links}</nav>` : `<nav class="dock" aria-label="Secciones">${ids.slice(0, 4).map((k) => `<a href="#${k}">${esc(d[k].kicker)}</a>`).join('')}</nav>
        <div class="sheet" id="sheet" hidden><button class="sheet__x" type="button" data-sheet aria-label="Cerrar"></button><nav class="sheet__in" aria-label="Índice">${links}</nav></div>`;

      for (const k of ['tag', 'sheet', 'stream', 'clip', 'plate']) document.documentElement.style.setProperty('--t-' + k, JSON.stringify(String(d.ui[k])));
      document.getElementById('app').innerHTML = hero + nav + `<main>${audio}${bio}${videos}${press}${contacto}</main><footer class="footer wrap">${T('footer')}</footer>` + dock;
    }
  };

  const sinFoto = () => { const t = Site.data?.theme || DEFAULT_CONTENT.theme; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="${t.surface}"/><text x="400" y="500" fill="${t.accent}" font-family="monospace" font-size="30" text-anchor="middle">IMAGEN NO DISPONIBLE</text></svg>`); };
  document.addEventListener('error', (e) => {
    const i = e.target;
    if (i.tagName === 'IMG' && i.closest('[data-photo], .md__c') && !i.src.startsWith('data:')) i.src = sinFoto();
  }, true);

  window.Site = Site;
})();
