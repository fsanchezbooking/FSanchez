# Presets de estilo

Un preset cambia **todo el diseño** del sitio de un golpe: colores, tipografía, tamaños y la "forma" (esquinas, grilla, corchetes, filtro de fotos, títulos…). No toca el contenido (textos, fotos, links).

```
presets/
  index.json          ← lista y orden de los presets que aparecen en el panel
  hard-techno.json    ← un preset = un archivo
  _plantilla.json     ← copiá este para empezar uno nuevo (no está en index.json)
  README.md           ← esta guía
```

## Crear un preset nuevo
1. Copiá `_plantilla.json` y renombralo con el id que quieras: `progressive.json` (minúsculas, sin espacios).
2. Cambiá `name`, `desc` y los valores que quieras. Lo que borres vuelve al valor por defecto (el look Hard Techno).
3. Subí el `.json` a la carpeta `presets/` del repo. El panel lo detecta solo al abrir Apariencia.
4. `index.json` es opcional: solo define el orden. Lo que no esté ahí aparece al final. Los archivos que empiezan con `_` se ignoran.
5. Si el archivo tiene un error, el panel muestra su nombre debajo de los estilos.

## Campos
| Campo | Qué es |
|---|---|
| `name` | Nombre que ve el cliente. |
| `desc` | Una línea de descripción. |
| `theme.accent`, `bg`, `surface`, `text` | Colores en formato `#rrggbb`. |
| `theme.font` | Clave de tipografía: `original`, `indie`, `melodic`, `berlin`, `acid`, `rave`, `vinilo`, `progressive`, `warehouse`, `techhouse`, `afro`, `disco`, `trance`, `synthwave`, `dnb` (definidas en `js/theme.js`). |
| `theme.sizeTitle`, `sizeText` | Escala de títulos (0.5–1.5) y de textos (0.8–1.4). `1` = 100%. |
| `theme.style` | La forma del sitio. Tabla de abajo. |

## `theme.style`
Todos son opcionales. Entre paréntesis, el valor por defecto.

| Clave | Qué cambia | Ejemplos |
|---|---|---|
| `radius` (`0px`) | Redondeo de botones, tarjetas, fotos e inputs (las filas con línea divisoria quedan rectas) | `0px`, `6px`, `16px` |
| `gridOpacity` (`7%`) | Intensidad de la grilla de fondo | `0%` la apaga, `3%` sutil |
| `gridSize` (`96px`) | Tamaño de cada cuadro de la grilla | `64px`, `140px` |
| `noise` (`.05`) | Grano de película sobre toda la página | `0` sin grano, `.1` fuerte |
| `plus` (`+`) | Cruces en las esquinas de cada sección | `""` las quita |
| `corners` (`1`) | Esquineros de acento en foto, videos y tarjeta de SoundCloud | `0` los oculta |
| `bracketOpen`, `bracketClose` (`[ `, ` ]`) | Corchetes de botones y menú | `""` en ambos los quita |
| `tagOpen`, `tagMid`, `tagClose` (`[0`, ` // `, `]`) | Forma de la etiqueta `[01 // AUDIO]` | `"0"`, `" · "`, `""` → `01 · AUDIO` |
| `tagDisplay` (`inline`) | Mostrar u ocultar esa etiqueta | `none` |
| `labelsDisplay` (`block`) | Etiquetas técnicas (`CLIP_01`, `PLATE_01`, ficha técnica, `[IMG_01 // ARCHIVE]`) | `none` |
| `playerPad` (`22px`) | Franja que el reproductor reserva arriba para su etiqueta | `0px` si ocultás las etiquetas |
| `photoFilter` (`grayscale(1) contrast(1.12)`) | Filtro de las fotos | `none`, `saturate(1.2)`, `sepia(.3)` |
| `photoHover` (`none`) | Filtro de la foto al pasar el mouse | igual que arriba |
| `titleWeight` (`900`) | Grosor de los títulos | `400`, `700`, `800` |
| `titleCase` (`uppercase`) | Mayúsculas en títulos | `none`, `lowercase` |
| `titleTrack` (`0em`) | Espaciado extra entre letras de los títulos | `.04em`, `-.02em` |
| `glow` (`20%`) | Brillo del color de acento sobre la foto principal | `0%`, `40%` |
| `lineOpacity` (`14%`) | Intensidad de las líneas divisorias y bordes | `6%` sutil, `30%` marcado |
| `mutedOpacity` (`55%`) | Qué tan visible es el texto secundario | `45%`, `70%` |
| `space` (`1`) | Espacio entre secciones | `.7` compacto, `1.3` aireado |

Los valores van **entre comillas**, también los números (`"noise": ".05"`).

## Paleta vs. preset
- **Paletas** (panel Apariencia): solo cambian los 4 colores. Están en `js/theme.js`.
- **Presets** (esta carpeta): cambian colores + tipografía + tamaños + forma.

## Qué agregar cuando un estilo necesita algo nuevo
- **Una tipografía nueva**: sumar una línea en `FONTS` de `js/theme.js` y usar su clave en `theme.font`.
- **Un ajuste de forma que no existe** (ej. grosor de borde): declarar la variable en el bloque `TOKENS DE ESTILO` de `css/styles.css`, usarla donde corresponda y sumarla a `STYLE` en `js/theme.js`. Después ya se puede usar en cualquier preset.

## Al actualizar el código de un cliente
`presets/` es código, no datos del cliente: se copia junto con `index.html`, `admin/`, `css/` y `js/`.

## Presets con diseño propio (CSS)
Si con las perillas de `theme.style` no alcanza (cambiar la forma del menú, de los botones, el layout…), el preset puede traer CSS propio:
- En `css/styles.css`, al final, un bloque `:root[data-preset="<id>"]{ … }` (el `<id>` es el nombre del archivo, sin `.json`). `js/theme.js` pone ese atributo solo cuando el preset está elegido, así que el resto de los estilos no se toca.
- Los bloques usan CSS anidado (sin `&`), igual que `minimal-claro` y `progressive`.
- Ejemplos ya hechos: `minimal-claro` y `progressive` (buscalos en `styles.css`).
- Después de tocar `styles.css` hay que actualizar su `?v=` en `index.html` y `admin/index.html` (ver el README de la raíz).

## Quién lee esta carpeta
Solo el panel `/admin`. El sitio público **nunca** lee `presets/`: al elegir un estilo, el panel copia sus valores a `data/content.json` → `theme` (y el nombre del preset a `theme.preset`). Por eso un preset nuevo no cambia ningún sitio hasta que alguien lo elige en Apariencia y publica.
