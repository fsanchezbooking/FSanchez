/* Colores, tipografías y estilo (sitio y /admin) */
(() => {
  const DEF = { accent: '#d4ff00', bg: '#080809', surface: '#0e0e10', text: '#f2f2f0', font: 'original', sizeTitle: 1, sizeText: 1, style: {}, preset: '' };
  const KEYS = ['accent', 'bg', 'surface', 'text'];
  /* PRESETS = solo paletas de color (sección "Paletas" del panel). Los estilos completos viven en /presets */
  const PRESETS = {
    'Acid Chartreuse': ['#d4ff00', '#080809', '#0e0e10', '#f2f2f0'],
    'Rojo Carmesí': ['#ff2d46', '#0b0708', '#151012', '#f5eeee'],
    'Cyan Cyberpunk': ['#00f0ff', '#05080d', '#0c121b', '#e8f6fa'],
    'Violeta Melódico': ['#a970ff', '#0a0710', '#140f1f', '#f1ecf9'],
    'Ámbar Industrial': ['#ffb000', '#0b0a08', '#16140f', '#f4efe4'],
    'Monocromo Blanco': ['#ffffff', '#080808', '#121212', '#ededed'],
    'Nocturnal Ámbar': ['#cfa36e', '#06080c', '#0c1017', '#eceae4'],
    'Editorial Blanco': ['#ffffff', '#08080a', '#101014', '#ededeb'],
    'Editorial Ámbar': ['#c49a5a', '#08080a', '#101014', '#ededeb'],
    'Editorial Carmesí': ['#c4525c', '#08080a', '#101014', '#ededeb'],
    'Editorial Salvia': ['#9caf94', '#08080a', '#101014', '#ededeb']
  };
  /* nombre, títulos, textos, mono, escala de títulos, consulta a Google Fonts */
  const FONTS = {
    original: ['Original', 'Big Shoulders Display', 'Hanken Grotesk', 'JetBrains Mono', 1, 'Big+Shoulders+Display:wght@800;900&family=Hanken+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700'],
    indie: ['Indie Dance / Club', 'Syne', 'Space Grotesk', '', .72, 'Syne:wght@700;800&family=Space+Grotesk:wght@400;500;700'],
    melodic: ['Melodic / Futuristic', 'Unbounded', 'Inter', '', .48, 'Unbounded:wght@700;900&family=Inter:wght@400;500;600;700'],
    berlin: ['Berlin Techno', 'Syncopate', 'JetBrains Mono', 'JetBrains Mono', .45, 'Syncopate:wght@700&family=JetBrains+Mono:wght@400;500;700'],
    acid: ['Acid / Hard Techno', 'Chakra Petch', 'Space Mono', 'Space Mono', .72, 'Chakra+Petch:wght@700&family=Space+Mono:wght@400;700'],
    rave: ['Underground / Rave', 'Archivo Black', 'DM Sans', '', .6, 'Archivo+Black&family=DM+Sans:wght@400;500;600;700'],
    vinilo: ['Vinilo / Minimal', 'Jost', 'Jost', '', .6, 'Jost:wght@300;400;500;600'],
    progressive: ['Progressive / Nocturnal', 'Space Grotesk', 'Inter', 'JetBrains Mono', .7, 'Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500'],
    warehouse: ['Industrial / Warehouse', 'Anton', 'Barlow', '', .92, 'Anton&family=Barlow:wght@400;500;600;700'],
    techhouse: ['Tech House / Groove', 'Bricolage Grotesque', 'Figtree', '', .68, 'Bricolage+Grotesque:wght@700;800&family=Figtree:wght@400;500;600;700'],
    afro: ['Afro House / Orgánico', 'Marcellus', 'Karla', '', .72, 'Marcellus&family=Karla:wght@400;500;600;700'],
    disco: ['House / Disco', 'Shrikhand', 'Outfit', '', .62, 'Shrikhand&family=Outfit:wght@300;400;500;600'],
    trance: ['Trance / Psytrance', 'Orbitron', 'Exo 2', '', .56, 'Orbitron:wght@800;900&family=Exo+2:wght@300;400;500;600'],
    synthwave: ['Synthwave / Retro', 'Audiowide', 'Sora', '', .57, 'Audiowide&family=Sora:wght@300;400;500;600'],
    dnb: ['Drum & Bass / Jungle', 'Rubik Mono One', 'Rubik', '', .5, 'Rubik+Mono+One&family=Rubik:wght@300;400;500;600']
  };
  /* tamaños: multiplicadores (1 = 100%) para títulos y textos, con tope para que no se rompa el sitio */
  const SIZES = { sizeTitle: [.5, 1.5], sizeText: [.8, 1.4] };

  /* Tokens de estilo (la "forma" del sitio). clave en el preset → [variable CSS, valor por defecto, tipo]
     tipo 'str' = texto que se escribe entre comillas (para content:). Los demás se usan tal cual.
     Los valores por defecto son el look Hard Techno de siempre (ver ":root" al principio de styles.css).
     Para sumar uno nuevo: variable en styles.css, usarla en el CSS y declararla acá. */
  const STYLE = {
    radius: ['--radius', '0px'],
    gridOpacity: ['--grid-o', '7%'],
    gridSize: ['--grid-size', '96px'],
    noise: ['--noise', '.05'],
    plus: ['--plus', '+', 'str'],
    corners: ['--corners', '1'],
    bracketOpen: ['--bo', '[ ', 'str'],
    bracketClose: ['--bc', ' ]', 'str'],
    tagOpen: ['--tag-o', '[0', 'str'],
    tagMid: ['--tag-m', ' // ', 'str'],
    tagClose: ['--tag-c', ']', 'str'],
    tagDisplay: ['--tag-d', 'inline'],
    labelsDisplay: ['--label-d', 'block'],
    playerPad: ['--qp-pad', '22px'],
    photoFilter: ['--img-filter', 'grayscale(1) contrast(1.12)'],
    photoHover: ['--img-filter-hover', 'none'],
    titleWeight: ['--h-weight', '900'],
    titleCase: ['--h-case', 'uppercase'],
    titleTrack: ['--h-track', '0em'],
    glow: ['--glow-o', '20%'],
    lineOpacity: ['--line-o', '14%'],
    mutedOpacity: ['--mut-o', '55%'],
    space: ['--space', '1']
  };
  /* un valor de preset solo entra si es texto/número corto y sin caracteres que rompan el CSS */
  const okVal = (v, kind) => {
    if (kind === 'str') return typeof v === 'string' && v.length <= 40;
    if (typeof v !== 'string' && typeof v !== 'number') return false;
    const s = String(v).trim();
    return s !== '' && s.length <= 120 && !/[;{}<>\\@]|url\(|expression/i.test(s);
  };

  const size = (t, k) => { const n = parseFloat(t && t[k]); return Number.isFinite(n) ? Math.min(SIZES[k][1], Math.max(SIZES[k][0], n)) : 1; };
  const hex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  /* luminancia (0 negro … 1 blanco) de un color #rrggbb */
  const lum = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b;
  };
  /* texto negro o blanco según la luminancia del acento (el que más contrasta) */
  const on = (h) => (lum(h) > .179 ? '#000000' : '#ffffff');

  const apply = (t = {}) => {
    const st = document.documentElement.style, c = {};
    KEYS.forEach((k) => { c[k] = hex(t[k]) ? t[k] : DEF[k]; st.setProperty('--' + k, c[k]); });
    st.setProperty('--on-accent', on(c.accent));
    st.setProperty('--scheme', lum(c.bg) > .4 ? 'light' : 'dark');
    document.documentElement.dataset.preset = typeof t.preset === 'string' ? t.preset : ''; // para el diseño propio de un preset
    const f = FONTS[t.font] || FONTS.original;
    st.setProperty('--font-display', `"${f[1]}",Impact,sans-serif`);
    st.setProperty('--font-body', `"${f[2]}",system-ui,sans-serif`);
    st.setProperty('--m', f[3] ? `"${f[3]}",monospace` : 'ui-monospace,monospace');
    st.setProperty('--ds', f[4] * size(t, 'sizeTitle'));
    st.setProperty('--tz', size(t, 'sizeTitle'));
    st.setProperty('--ts', size(t, 'sizeText'));
    /* estilo: siempre se escriben todos los tokens (los que falten vuelven al valor por defecto) */
    const sty = t.style && typeof t.style === 'object' ? t.style : {};
    for (const [k, [v, d, kind]] of Object.entries(STYLE)) {
      const val = okVal(sty[k], kind) ? (kind === 'str' ? sty[k] : String(sty[k]).trim()) : d;
      st.setProperty(v, kind === 'str' ? JSON.stringify(val) : val);
    }
    let l = document.getElementById('gf');
    if (!l) { l = document.createElement('link'); l.id = 'gf'; l.rel = 'stylesheet'; document.head.append(l); }
    const url = `https://fonts.googleapis.com/css2?family=${f[5]}&display=swap`;
    if (l.href !== url) l.href = url;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = c.bg;
  };

  /* Presets: cada estilo es un archivo presets/<id>.json. La lista y el orden salen de presets/index.json
     (GitHub Pages no puede listar carpetas, por eso hay que anotar cada id ahí). */
  const validPreset = (p) => !!(p && typeof p === 'object' && p.name && p.theme && KEYS.every((k) => hex(p.theme[k])) && FONTS[p.theme.font]);
  const loadPresets = async (base = window.BASE_PATH || './') => {
    const bust = '?v=' + Date.now(), opt = { cache: 'no-store' };
    let ids;
    try {
      const r = await fetch(base + 'presets/index.json' + bust, opt);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      ids = await r.json();
    } catch (e) { console.warn('No se pudo leer presets/index.json:', e); return []; }
    const all = await Promise.all((Array.isArray(ids) ? ids : []).map(async (id) => {
      try {
        const r = await fetch(`${base}presets/${encodeURIComponent(id)}.json${bust}`, opt);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return { ...(await r.json()), id };
      } catch (e) { console.warn('Preset no encontrado o ilegible:', id, e); return null; }
    }));
    return all.filter((p) => { const ok = validPreset(p); if (p && !ok) console.warn('Preset inválido (revisá colores #rrggbb y la tipografía):', p.id); return ok; });
  };
  /* lo que se mezcla en content.json → theme al elegir un preset (no toca "saved") */
  const presetTheme = (p) => ({
    ...Object.fromEntries(KEYS.map((k) => [k, p.theme[k].toLowerCase()])),
    font: p.theme.font, sizeTitle: size(p.theme, 'sizeTitle'), sizeText: size(p.theme, 'sizeText'),
    style: { ...(p.theme.style || {}) }, preset: p.id
  });

  window.Theme = { DEF, KEYS, PRESETS, FONTS, SIZES, STYLE, size, hex, apply, loadPresets, presetTheme };
})();
