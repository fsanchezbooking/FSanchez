/* Colores y tipografías (sitio y /admin) */
(() => {
  const DEF = { accent: '#d4ff00', bg: '#080809', surface: '#0e0e10', text: '#f2f2f0', font: 'original' };
  const KEYS = ['accent', 'bg', 'surface', 'text'];
  const PRESETS = {
    'Acid Chartreuse': ['#d4ff00', '#080809', '#0e0e10', '#f2f2f0'],
    'Rojo Carmesí': ['#ff2d46', '#0b0708', '#151012', '#f5eeee'],
    'Cyan Cyberpunk': ['#00f0ff', '#05080d', '#0c121b', '#e8f6fa'],
    'Violeta Melódico': ['#a970ff', '#0a0710', '#140f1f', '#f1ecf9'],
    'Ámbar Industrial': ['#ffb000', '#0b0a08', '#16140f', '#f4efe4'],
    'Warm Obsidian': ['#d98a4e', '#0b0908', '#14110f', '#f2eae1'],
    'Monocromo Blanco': ['#ffffff', '#080808', '#121212', '#ededed']
  };
  /* nombre, títulos, textos, mono, escala de títulos, consulta a Google Fonts */
  const FONTS = {
    original: ['Original', 'Big Shoulders Display', 'Hanken Grotesk', 'JetBrains Mono', 1, 'Big+Shoulders+Display:wght@800;900&family=Hanken+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700'],
    indie: ['Indie Dance / Club', 'Syne', 'Space Grotesk', '', .72, 'Syne:wght@700;800&family=Space+Grotesk:wght@400;500;700'],
    melodic: ['Melodic / Futuristic', 'Unbounded', 'Inter', '', .48, 'Unbounded:wght@700;900&family=Inter:wght@400;500;600;700'],
    berlin: ['Berlin Techno', 'Syncopate', 'JetBrains Mono', 'JetBrains Mono', .45, 'Syncopate:wght@700&family=JetBrains+Mono:wght@400;500;700'],
    acid: ['Acid / Hard Techno', 'Chakra Petch', 'Space Mono', 'Space Mono', .72, 'Chakra+Petch:wght@700&family=Space+Mono:wght@400;700'],
    progressive: ['Progressive / Nocturnal', 'Cormorant Garamond', 'Plus Jakarta Sans', 'IBM Plex Mono', .8, 'Cormorant+Garamond:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500'],
    rave: ['Underground / Rave', 'Archivo Black', 'DM Sans', '', .6, 'Archivo+Black&family=DM+Sans:wght@400;500;600;700']
  };
  const hex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  /* texto negro o blanco según la luminancia del acento (el que más contrasta) */
  const on = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000000' : '#ffffff';
  };
  const apply = (t = {}) => {
    const st = document.documentElement.style, c = {};
    KEYS.forEach((k) => { c[k] = hex(t[k]) ? t[k] : DEF[k]; st.setProperty('--' + k, c[k]); });
    st.setProperty('--on-accent', on(c.accent));
    const f = FONTS[t.font] || FONTS.original;
    st.setProperty('--font-display', `"${f[1]}",Impact,sans-serif`);
    st.setProperty('--font-body', `"${f[2]}",system-ui,sans-serif`);
    st.setProperty('--m', f[3] ? `"${f[3]}",monospace` : 'ui-monospace,monospace');
    st.setProperty('--ds', f[4]);
    document.documentElement.dataset.preset = f === FONTS.progressive ? 'progressive' : '';
    let l = document.getElementById('gf');
    if (!l) { l = document.createElement('link'); l.id = 'gf'; l.rel = 'stylesheet'; document.head.append(l); }
    const url = `https://fonts.googleapis.com/css2?family=${f[5]}&display=swap`;
    if (l.href !== url) l.href = url;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = c.bg;
  };
  window.Theme = { DEF, KEYS, PRESETS, FONTS, hex, apply };
})();
