// THE PAPER MENAGERIE — origami art. Every creature is folded from flat
// SVG polygons in code: two paper tones, one ink outline, one accent.
// No images, no fonts, no network — the whole menagerie is geometry.
"use strict";

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Polygon sets on a 100x100 stage. Each entry: [points, tone]
// tone: 0 = main paper, 1 = shadow fold, 2 = light fold, 3 = accent, 4 = ink.
const ORIGAMI = {
  crane: [
    ["50,88 38,58 62,58", 1], ["50,88 62,58 88,30 70,66", 0],
    ["50,88 38,58 8,34 30,68", 2], ["62,58 74,22 82,20 70,58", 0],
    ["74,22 92,26 80,34 70,58", 3], ["38,58 62,58 50,44", 2],
  ],
  bird: [
    ["30,78 44,44 66,50 58,80", 0], ["44,44 18,26 40,64", 1],
    ["66,50 88,58 62,66", 3], ["58,80 84,90 44,86", 1],
    ["50,40 62,26 70,44 58,54", 2],
  ],
  heron: [
    ["46,90 40,56 64,56 60,90", 0], ["40,56 6,30 34,70", 1],
    ["64,56 94,36 72,72", 2], ["60,56 72,18 80,20 70,56", 0],
    ["72,18 96,24 82,32", 3], ["46,90 44,98 52,98 52,90", 4],
  ],
  roc: [
    ["50,92 34,54 66,54", 1], ["34,54 2,14 30,66", 0],
    ["66,54 98,14 70,66", 2], ["50,54 42,26 58,26", 0],
    ["42,26 50,10 58,26 66,20 60,36 40,36 34,20", 3],
    ["34,54 66,54 50,38", 2],
  ],
  fox: [
    ["50,92 26,52 74,52", 0], ["26,52 18,14 44,40", 1],
    ["74,52 82,14 56,40", 1], ["50,92 38,60 62,60", 2],
    ["44,40 56,40 50,54", 3], ["26,52 74,52 50,34", 0],
  ],
  wolf: [
    ["50,94 22,48 78,48", 0], ["22,48 10,10 42,38", 1],
    ["78,48 90,10 58,38", 1], ["50,94 34,58 66,58", 2],
    ["42,38 58,38 50,58", 3], ["34,58 50,72 66,58 50,94", 0],
  ],
  turtle: [
    ["14,74 30,40 70,40 86,74 70,86 30,86", 0],
    ["30,40 50,26 70,40 50,58", 2], ["14,74 50,58 86,74 50,86", 1],
    ["86,74 96,62 98,78 86,84", 0], ["30,86 24,96 40,96 42,86", 1],
    ["62,86 66,96 80,94 74,86", 1], ["38,52 50,42 62,52 50,66", 3],
  ],
  frog: [
    ["22,84 30,46 70,46 78,84", 0], ["30,46 38,28 48,44", 2],
    ["70,46 62,28 52,44", 2], ["22,84 50,66 78,84 50,92", 1],
    ["38,28 44,34 36,38", 4], ["62,28 56,34 64,38", 4],
    ["12,88 30,72 34,90", 1], ["88,88 70,72 66,90", 1],
  ],
  moth: [
    ["50,30 14,16 22,58 48,54", 0], ["50,30 86,16 78,58 52,54", 2],
    ["48,54 26,84 50,72", 1], ["52,54 74,84 50,72", 1],
    ["50,26 44,60 50,92 56,60", 3], ["50,26 36,8 44,6 50,20", 4],
    ["50,26 64,8 56,6 50,20", 4],
  ],
  koi: [
    ["16,58 44,34 76,44 62,68 34,74", 0], ["76,44 94,30 90,58 94,80 62,68", 1],
    ["44,34 34,16 58,30", 2], ["34,74 44,90 58,72", 2],
    ["28,52 40,44 44,58 32,64", 3],
  ],
  octopus: [
    ["28,58 34,26 66,26 72,58", 0], ["34,26 50,12 66,26 50,40", 2],
    ["28,58 18,86 34,72 38,92 46,70 54,92 62,70 66,92 72,72 82,86 72,58", 1],
    ["42,44 48,44 45,52", 4], ["56,44 62,44 59,52", 4],
  ],
  dragon: [
    ["30,92 36,50 58,44 66,92", 0], ["36,50 4,22 30,66", 1],
    ["58,44 92,16 72,60", 2], ["58,44 70,14 84,22 68,48", 0],
    ["70,14 88,8 82,26", 3], ["36,50 58,44 48,30", 2],
    ["30,92 48,76 66,92 48,98", 1],
  ],
  spell: [
    ["50,6 60,38 94,38 66,58 76,92 50,70 24,92 34,58 6,38 40,38", 3],
    ["50,24 56,42 74,42 60,54 65,72 50,60 35,72 40,54 26,42 44,42", 2],
  ],
  blank: [
    ["26,16 74,16 74,84 26,84", 2], ["26,16 74,84 26,84", 1],
    ["26,16 50,50 74,16", 0],
  ],
};

function origamiSvg(art, color, cls) {
  const tones = [color, shade(color, 0.62), shade(color, 1.45), "#d9a441", "#22304a"];
  const polys = (ORIGAMI[art] || ORIGAMI.blank)
    .map(([pts, tone]) => `<polygon points="${pts}" fill="${tones[tone]}" stroke="rgba(34,48,74,.55)" stroke-width="1.4" stroke-linejoin="round"/>`)
    .join("");
  return `<svg class="${cls || "origami"}" viewBox="0 0 100 100" aria-hidden="true">${polys}</svg>`;
}

// The title backdrop: layered paper mountains, a vermillion sun, wave rows
// and a flight of cranes — one inline SVG, painted fresh each render.
function backdropSvg() {
  let cranes = "";
  const spots = [[120,90,1],[230,60,.7],[980,80,.9],[1080,130,.6],[860,52,.55],[340,120,.5]];
  for (const [x,y,s] of spots) {
    cranes += `<g transform="translate(${x} ${y}) scale(${s})" opacity=".8">
      <polygon points="0,20 -34,-6 -6,14" fill="#ffffff"/><polygon points="0,20 36,-10 8,14" fill="#f3e3c2"/>
      <polygon points="0,20 -6,14 8,14" fill="#e8cf9f"/></g>`;
  }
  let waves = "";
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 16; i++) {
      const x = i * 86 + (row % 2) * 43, y = 668 + row * 26;
      waves += `<path d="M${x} ${y} q21 -18 43 0 q21 -18 43 0" fill="none" stroke="#2e6da4" stroke-width="3" opacity="${0.5 - row * 0.09}"/>`;
    }
  }
  return `<svg class="backdrop" viewBox="0 0 1280 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="1280" height="760" fill="#f7ecd4"/>
    <circle cx="640" cy="300" r="190" fill="#c73e1d" opacity=".92"/>
    <circle cx="640" cy="300" r="212" fill="none" stroke="#d9a441" stroke-width="4" stroke-dasharray="3 10"/>
    <polygon points="0,760 0,430 260,250 470,470 640,330 850,520 1040,300 1280,500 1280,760" fill="#31517d" opacity=".88"/>
    <polygon points="0,760 0,540 300,380 560,580 820,420 1080,600 1280,470 1280,760" fill="#22304a"/>
    <polygon points="260,250 320,300 250,320 205,285" fill="#ffffff" opacity=".9"/>
    <polygon points="1040,300 1100,350 1030,368 990,335" fill="#ffffff" opacity=".9"/>
    ${cranes}${waves}</svg>`;
}
