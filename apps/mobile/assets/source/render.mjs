// Redraws the app icons and the splash image from the charte (design/charte-graphique.html,
// "Icône d'app"). Needs @resvg/resvg-js, installed outside the repo:
//   cd "$(mktemp -d)" && npm i @resvg/resvg-js@2.6.2 && cp <repo>/apps/mobile/assets/source/render.mjs .
//   node render.mjs <repo>/apps/mobile/assets
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';
const [, , out] = process.argv;
const C = {
  etagere: '#1b1714',
  bois: '#2a211c',
  plastique: '#242120',
  etiquette: '#efe3c4',
  rouge: '#a8453a',
  orange: '#f08a3c',
  moutarde: '#d9a441',
  bleuVert: '#6fa3a0',
  fenetre: '#0d0b0a',
  anneau: '#5a524c',
};
let id = 0;
function cassette(S, x, y, { bare = false, mono = null } = {}) {
  let svg = '';
  let W = S,
    ix = x,
    iy = y;
  if (!bare) {
    svg += `<rect x="${x}" y="${y}" width="${S}" height="${S}" rx="${0.2 * S}" fill="${C.plastique}"/>`;
    const p = 0.13 * S;
    ix += p;
    iy += p;
    W = S - 2 * p;
  }
  const gap = 0.07 * S,
    lh = 0.47 * W,
    wh = W - lh - gap,
    wy = iy + lh + gap;
  const clip = `l${id++}`;
  svg += `<clipPath id="${clip}"><rect x="${ix}" y="${iy}" width="${W}" height="${lh}" rx="${0.03 * S}"/></clipPath>`;
  if (mono)
    svg += `<rect x="${ix}" y="${iy}" width="${W}" height="${lh}" rx="${0.03 * S}" fill="${mono}"/>`;
  else {
    const bands = [
      [0, 0.58, C.etiquette],
      [0.58, 0.685, C.rouge],
      [0.685, 0.79, C.orange],
      [0.79, 0.895, C.moutarde],
      [0.895, 1, C.bleuVert],
    ];
    svg +=
      `<g clip-path="url(#${clip})">` +
      bands
        .map(
          ([a, b, c]) =>
            `<rect x="${ix}" y="${iy + a * lh}" width="${W}" height="${(b - a) * lh + 0.5}" fill="${c}"/>`,
        )
        .join('') +
      '</g>';
  }
  const sw = 0.05 * S;
  svg += mono
    ? `<rect x="${ix + sw / 2}" y="${wy + sw / 2}" width="${W - sw}" height="${wh - sw}" rx="${0.04 * S}" fill="none" stroke="${mono}" stroke-width="${sw}"/>`
    : `<rect x="${ix}" y="${wy}" width="${W}" height="${wh}" rx="${0.04 * S}" fill="${C.fenetre}"/>`;
  const d = 0.23 * S,
    free = W - 2 * d,
    cy = wy + wh / 2;
  for (const cx of [ix + free / 4 + d / 2, ix + W - free / 4 - d / 2]) {
    svg += mono
      ? `<circle cx="${cx}" cy="${cy}" r="${d / 2}" fill="${mono}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${d / 2}" fill="${C.anneau}"/><circle cx="${cx}" cy="${cy}" r="${d / 2 - 0.035 * S}" fill="${C.etiquette}"/>`;
  }
  return svg;
}
function wood(N) {
  // Dark wood with faint lines, as in the charte's adaptive icon (216 px, a line every 12 px).
  const k = N / 216;
  let s = `<rect width="${N}" height="${N}" fill="${C.bois}"/>`;
  for (let y = 0; y < N; y += 12 * k)
    s += `<rect x="0" y="${y}" width="${N}" height="${k}" fill="#fff" fill-opacity="0.04"/>`;
  return s;
}
const centred = (N, ratio, opts) => {
  const S = N * ratio;
  return cassette(S, (N - S) / 2, (N - S) / 2, opts);
};
// Launchers crop the 108 dp adaptive icon down to a 66 dp circle (or less): the whole
// cassette, corners included, must fit in that circle. Largest square inside it: 66 / 108 / √2.
const ADAPTIVE = 0.4;
const files = {
  icon: [1024, wood(1024) + centred(1024, ADAPTIVE, { bare: true })],
  'android-icon-background': [512, wood(512)],
  'android-icon-foreground': [512, centred(512, ADAPTIVE, { bare: true })],
  'android-icon-monochrome': [432, centred(432, ADAPTIVE, { bare: true, mono: '#ffffff' })],
  // Android 12+ shows the splash image inside a circle: the cassette stays well within it.
  'splash-icon': [1024, centred(1024, 0.62, {})],
  favicon: [48, wood(48) + centred(48, 0.8, { bare: true })],
};
for (const [name, [N, body]] of Object.entries(files)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 ${N} ${N}">${body}</svg>\n`;
  writeFileSync(`${out}/source/${name}.svg`, svg);
  writeFileSync(
    `${out}/${name}.png`,
    new Resvg(svg, { fitTo: { mode: 'width', value: N } }).render().asPng(),
  );
}
console.log('ok', Object.keys(files).join(', '));
