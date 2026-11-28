// Mika's art: an original anime girl, waist up, the portrait a game shows in dialogue and menus.
// Drawn the way anime portraits are drawn, as layered parts:
// - thin line work in a darker tone of each material (no heavy outline), one hard cel shadow and
//   one highlight per material;
// - large eyes set low on the face: an eye white with the lash's shadow, a vertical iris gradient
//   (dark top, light bottom) with a ring, a pupil and two catchlights, a heavy upper lash with a
//   flick at the outer corner, a thin lower lash;
// - hair in tapered locks (bangs in several locks over a cast shadow on the forehead, side locks,
//   back hair, twin tails in layered locks with a band of shine);
// - a `face` bone that carries the eyes, brows, nose, mouth and blush, so a clip can slide the
//   features a little against the head outline and the hair (a head turn without 3D);
// - both arms on their own bones (upper arm with the sleeve, forearm, hand with three shapes).
// Bone, slot and attachment names follow the shared face rig (eyeL, pupilL, lidL with lid_half,
// lid_closed, lid_happy..., browL, mouth with mouth_neutral, mouth_smile...).
const { buildIcon } = require('./kit.cjs');

const C = {
  skin: '#fff3ec', skinShade: '#f7d3c8', line: '#7a4652', lash: '#3b2531',
  hair: '#f9a9c7', hairShade: '#e07ca4', hairDeep: '#c75f8c', hairLight: '#ffe4ef', hairLine: '#a3466f',
  iris: '#2fb3a2', irisDeep: '#0e4744', irisGlow: '#aef4e3',
  cloth: '#ffffff', clothShade: '#dde2f4', navy: '#35427c', navyShade: '#27315f', red: '#e9536c', redShade: '#c13a56',
};
exports.VIEW = { x: -240, y: -436, width: 480, height: 580 };

// Drawing helpers, added to K inside the browser (draw functions run there and see only K and A).
const HELPERS = `
K.bez = (p, t) => { const u = 1 - t; return [u*u*u*p[0] + 3*u*u*t*p[2] + 3*u*t*t*p[4] + t*t*t*p[6], u*u*u*p[1] + 3*u*u*t*p[3] + 3*u*t*t*p[5] + t*t*t*p[7]]; };
// A tapered lock of hair along a cubic bezier p (8 numbers): returns a function that builds its path.
// prof(t) is the half width as a share of w0/2 (default: full at the root, a point at the tip).
K.blade = (g, p, w0, prof) => { prof = prof || (t => Math.pow(1 - t, 0.9) * Math.min(1, 0.72 + 1.4 * t)); const L = [], R = [], n = 40;
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = K.bez(p, t), [x2, y2] = K.bez(p, Math.min(1, t + 0.01)), [x1, y1] = K.bez(p, Math.max(0, t - 0.01)), d = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / d, ny = (x2 - x1) / d, hw = w0 / 2 * prof(t); L.push([x + nx * hw, y + ny * hw]); R.push([x - nx * hw, y - ny * hw]); }
  const path = () => { g.beginPath(); L.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); };
  path.L = L; path.R = R; return path; };
// Several paths as one shape: every outline first, then every fill, so only the outside keeps a line.
K.union = (g, paths, fill, line, lw) => { g.lineJoin = 'round'; for (const p of paths) { p(); g.strokeStyle = line; g.lineWidth = lw * 2; g.stroke(); } for (const p of paths) { p(); g.fillStyle = fill; g.fill(); } };
// A line inside a lock: a share s across it (0 one edge, 1 the other) from t0 to t1.
K.strandLine = (g, path, s, i0, i1, color, lw, alpha) => { g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); for (let i = i0; i <= i1; i++) { const x = path.L[i][0] * (1 - s) + path.R[i][0] * s, y = path.L[i][1] * (1 - s) + path.R[i][1] * s; g[i === i0 ? 'moveTo' : 'lineTo'](x, y); } g.stroke(); g.restore(); };
K.mirror = (g, w) => { g.translate(w, 0); g.scale(-1, 1); };
`;

// ── head and hair ────────────────────────────────────────────────────────────
// The fringe's lock tips (fringe canvas, 224 x 150, centred at [0, 37]): the head's forehead
// shadow follows them, so the shadow shows between the locks.
const TIPS = [[14, 128], [34, 84], [56, 104], [72, 60], [110, 136], [138, 62], [156, 104], [178, 84], [198, 128]];
const HEAD = (g, w, h, K, A) => {
  const c = w / 2;
  const p = () => { g.beginPath(); g.moveTo(c, 4); g.bezierCurveTo(c + 60, 4, w - 4, 40, w - 5, 96); g.bezierCurveTo(w - 5, 128, w - 15, 152, w - 35, 172); g.bezierCurveTo(w - 52, 187, c + 17, 201, c, 203);
    g.bezierCurveTo(c - 17, 201, 52, 187, 35, 172); g.bezierCurveTo(15, 152, 5, 128, 5, 96); g.bezierCurveTo(4, 40, c - 60, 4, c, 4); g.closePath(); };
  p(); g.fillStyle = A.skin; g.fill(); g.save(); p(); g.clip();
  // the bangs' cast shadow: down to just under each lock tip, but never into the eyes' boxes
  g.fillStyle = A.shade; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 96);
  const pts = A.tips.map(([x, y]) => { const hx = x - 8, hy = y - 11 + 8, eye = Math.abs(hx - c) > 10 && Math.abs(hx - c) < 82; return [hx, eye ? Math.min(hy, 90) : hy]; }).reverse();
  for (const [x, y] of pts) g.lineTo(x, y);
  g.lineTo(0, 96); g.closePath(); g.fill();
  // a soft shade along the right jaw (the cheeks' colour is the blush slots)
  g.globalAlpha = 0.55; g.beginPath(); g.moveTo(w - 4, 100); g.bezierCurveTo(w - 8, 150, w - 40, 184, c + 4, 206); g.lineTo(w, 210); g.closePath(); g.fill(); g.globalAlpha = 1;
  g.restore();
  // line only where the face meets the air: the cheeks and the chin
  g.save(); g.beginPath(); g.rect(0, 80, w, h); g.clip(); p(); g.strokeStyle = A.line; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(); g.restore();
};
// The fringe: a cap of hair with volume above the skull, falling in tapered locks; a ring of shine.
const FRINGE = (g, w, h, K, A) => {
  // a cap with volume above the skull and a few large smooth locks: one each side over the eyes
  // and a long V between them
  const c = w / 2;
  const p = () => { g.beginPath(); g.moveTo(c, 5); g.bezierCurveTo(w - 46, 3, w - 3, 46, w - 4, 108); g.quadraticCurveTo(w - 6, 122, w - 14, 128);
    g.quadraticCurveTo(w - 22, 104, w - 34, 84); g.quadraticCurveTo(w - 40, 98, w - 56, 104); g.quadraticCurveTo(w - 62, 84, w - 74, 62);
    g.quadraticCurveTo(w - 80, 104, c + 4, 136); g.quadraticCurveTo(c - 14, 98, c - 34, 60);
    g.quadraticCurveTo(c - 40, 92, 56, 104); g.quadraticCurveTo(44, 100, 34, 84); g.quadraticCurveTo(24, 106, 14, 128);
    g.quadraticCurveTo(6, 122, 4, 108); g.bezierCurveTo(3, 46, 46, 3, c, 5); g.closePath(); };
  p(); const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, A.hair); lg.addColorStop(0.6, A.hair); lg.addColorStop(1, A.shade); g.fillStyle = lg; g.fill(); g.save(); p(); g.clip();
  g.fillStyle = A.shade; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(0, 90, 24, 46, 0, 0, 7); g.ellipse(w, 90, 24, 46, 0, 0, 7); g.fill();
  g.fillStyle = A.light; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(c - 34, 46, 44, 18, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(c + 50, 62, 26, 10, 0.6, 0, 7); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = A.line; g.globalAlpha = 0.4; g.lineWidth = 1.1; g.lineCap = 'round';
  for (const [x0, y0, x1, y1, x2, y2] of [[c - 34, 60, c - 24, 34, c - 6, 14], [w - 74, 62, w - 84, 36, c + 8, 14], [34, 84, 30, 54, 44, 30], [w - 34, 84, w - 30, 54, w - 44, 30], [c + 2, 120, c - 6, 96, c - 12, 76]]) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); }
  g.restore(); p(); g.strokeStyle = A.line; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();
};
// A side lock: a long tapered strand from the temple past the cheek, the tip turning in.
const LOCK = (g, w, h, K, A) => { if (A.mirror) K.mirror(g, w);
  const a = K.blade(g, [w * 0.62, 4, w * 0.95, h * 0.3, w * 0.8, h * 0.7, w * 0.55, h - 3], w * 0.62);
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, A.hair); grad.addColorStop(0.7, A.hair); grad.addColorStop(1, A.shade);
  K.union(g, [a], grad, A.line, 1); K.strandLine(g, a, 0.45, 4, 28, A.line, 0.9, 0.35);
  g.save(); a(); g.clip(); g.strokeStyle = A.light; g.globalAlpha = 0.8; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.7, h * 0.12); g.quadraticCurveTo(w * 0.84, h * 0.22, w * 0.8, h * 0.32); g.stroke(); g.restore(); };
// The back hair: the mass behind the head and a little nape hair either side of the neck.
const HAIRBACK = (g, w, h, K, A) => { const c = w / 2;
  const mass = () => { g.beginPath(); g.moveTo(c, 4); g.bezierCurveTo(w - 20, 4, w - 2, 60, w - 6, 130); g.quadraticCurveTo(w - 12, 190, w - 30, h - 4); g.quadraticCurveTo(w - 46, h - 40, w - 52, h - 20); g.quadraticCurveTo(w - 62, h - 50, c + 40, h - 50);
    g.lineTo(c - 40, h - 50); g.quadraticCurveTo(62, h - 50, 52, h - 20); g.quadraticCurveTo(46, h - 40, 30, h - 4); g.quadraticCurveTo(12, 190, 6, 130); g.bezierCurveTo(2, 60, 20, 4, c, 4); g.closePath(); };
  mass(); g.fillStyle = A.deep; g.fill(); g.strokeStyle = A.line; g.lineWidth = 1.2; g.stroke(); };
// A twin tail: layered locks swinging out from the tie and down, with a band of shine.
const TAIL = (g, w, h, K, A) => { if (A.mirror) K.mirror(g, w);
  // one thick smooth length that swells below the tie and tapers to a point, a second behind it
  const prof = t => Math.min(1, 0.4 + 3 * t) * Math.pow(1 - t, 0.6);
  const back = K.blade(g, [36, 30, 150, 60, 176, 260, 140, 476], 52, prof);
  K.union(g, [back], A.shade, A.line, 1);
  const main = K.blade(g, [30, 22, 132, 50, 168, 250, 112, 506], 68, prof);
  K.union(g, [main], A.hair, A.line, 1);
  g.save(); main(); g.clip(); g.fillStyle = A.shade; g.globalAlpha = 0.55; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = main.L[i][0] * 0.3 + main.R[i][0] * 0.7, y = main.L[i][1] * 0.3 + main.R[i][1] * 0.7; g[i ? 'lineTo' : 'moveTo'](x, y); } for (let i = 40; i >= 0; i--) g.lineTo(main.R[i][0], main.R[i][1]); g.closePath(); g.fill(); g.restore();
  K.strandLine(g, main, 0.6, 4, 36, A.line, 1, 0.3);
  // the shine: one soft band down the upper part, the way the first Mika had it
  g.save(); main(); g.clip(); g.strokeStyle = A.light; g.lineCap = 'round'; g.globalAlpha = 0.65; g.lineWidth = 15; g.beginPath(); for (let i = 5; i <= 24; i++) { const x = main.L[i][0] * 0.7 + main.R[i][0] * 0.3, y = main.L[i][1] * 0.7 + main.R[i][1] * 0.3; g[i === 5 ? 'moveTo' : 'lineTo'](x, y); } g.stroke(); g.restore(); };
// A small ribbon bow at a tail's tie.
const TIE = (g, w, h, K, A) => { const c = w / 2, m = h / 2; g.lineJoin = 'round'; const ink = () => { g.strokeStyle = A.line; g.lineWidth = 1.2; g.stroke(); };
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c + s * 2, m + 2); g.lineTo(c + s * 9, h - 2); g.lineTo(c + s * 4, h - 5); g.lineTo(c + s * 1, m + 4); g.closePath(); g.fillStyle = A.shade; g.fill(); ink();
    g.beginPath(); g.moveTo(c, m); g.bezierCurveTo(c + s * 8, m - 12, c + s * (c - 2), m - 12, c + s * (c - 2), m - 2); g.bezierCurveTo(c + s * (c - 2), m + 8, c + s * 8, m + 8, c, m); g.closePath(); g.fillStyle = A.color; g.fill(); ink();
    g.save(); g.clip(); g.fillStyle = A.shade; g.beginPath(); g.ellipse(c + s * (c - 4), m + 4, 8, 4, 0, 0, 7); g.fill(); g.restore(); }
  g.beginPath(); g.ellipse(c, m - 1, 3.6, 4.4, 0, 0, 7); g.fillStyle = A.color; g.fill(); ink(); };
// The ahoge: one springy strand standing up from the crown.
const STRAND = (g, w, h, K, A) => { const s = K.blade(g, [w * 0.3, h - 2, w * 0.1, h * 0.4, w * 0.6, 2, w - 4, h * 0.36], 9, t => Math.pow(1 - t, 0.7)); K.union(g, [s], A.hair, A.line, 1); };

// ── the face (all on the `face` bone) ───────────────────────────────────────
// The eye's shape, outer corner at +x: a flatter top under the lash, a round bottom.
const EYE = (g, w, h, K, A) => { if (A.out < 0) K.mirror(g, w); const cx = w / 2, cy = h / 2, rx = A.rx, ry = A.ry;
  const p = () => { g.beginPath(); g.moveTo(cx - rx, cy - ry * 0.12); g.quadraticCurveTo(cx - rx * 0.05, cy - ry * 1.32, cx + rx, cy - ry * 0.42);
    g.bezierCurveTo(cx + rx * 1.04, cy + ry * 0.5, cx + rx * 0.5, cy + ry * 1.0, cx, cy + ry * 0.98); g.bezierCurveTo(cx - rx * 0.6, cy + ry * 0.96, cx - rx * 1.02, cy + ry * 0.42, cx - rx, cy - ry * 0.12); g.closePath(); };
  p(); g.fillStyle = '#fdfbff'; g.fill(); g.save(); p(); g.clip(); g.fillStyle = 'rgba(150,135,200,0.45)'; g.beginPath(); g.ellipse(cx, cy - ry * 1.05, rx * 1.3, ry * 0.5, -0.1, 0, 7); g.fill(); g.restore(); };
const IRIS = (g, w, h, K, A) => { const e = () => { g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 1, 0, 0, 7); };
  e(); const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, A.deep); lg.addColorStop(0.45, A.iris); lg.addColorStop(1, A.glow); g.fillStyle = lg; g.fill();
  g.save(); e(); g.clip();
  g.fillStyle = A.deep; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(w / 2, h * 0.0, w * 0.8, h * 0.3, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1; for (let a = 0.25; a < Math.PI - 0.2; a += 0.32) { g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.18, h * 0.55 + Math.sin(a) * h * 0.16); g.lineTo(w / 2 + Math.cos(a) * w * 0.42, h * 0.55 + Math.sin(a) * h * 0.4); g.stroke(); }
  g.beginPath(); g.ellipse(w / 2, h * 0.53, w * 0.19, h * 0.21, 0, 0, 7); g.fillStyle = A.deep; g.fill();
  g.beginPath(); g.ellipse(w / 2, h * 1.0, w * 0.4, h * 0.2, 0, 0, 7); g.fillStyle = 'rgba(230,255,248,0.5)'; g.fill(); g.restore();
  e(); g.strokeStyle = A.deep; g.lineWidth = 1.5; g.stroke();
  // two catchlights, one big, one small, and a speck
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w * 0.34, h * 0.3, w * 0.2, h * 0.14, -0.55, 0, 7); g.fill();
  g.beginPath(); g.arc(w * 0.68, h * 0.66, w * 0.075, 0, 7); g.fill(); g.globalAlpha = 0.8; g.beginPath(); g.arc(w * 0.36, h * 0.72, w * 0.04, 0, 7); g.fill(); g.globalAlpha = 1; };
// The eye's line work, above the iris: a heavy upper lash thinning to the inner corner with a
// flick at the outer one, the crease above it, a thin lower lash at the outer corner.
const LASH = (g, w, h, K, A) => { if (A.out < 0) K.mirror(g, w); const cx = w / 2, cy = h / 2, rx = A.rx, ry = A.ry;
  const P = [cx - rx - 1, cy - ry * 0.12, cx - rx * 0.05, cy - ry * 1.32, cx + rx + 1, cy - ry * 0.42], q = t => { const u = 1 - t; return [u * u * P[0] + 2 * u * t * P[2] + t * t * P[4], u * u * P[1] + 2 * u * t * P[3] + t * t * P[5]]; };
  const thick = t => 0.8 + 4.2 * Math.pow(t, 1.4);
  g.fillStyle = A.line; g.beginPath(); for (let i = 0; i <= 30; i++) { const [x, y] = q(i / 30); g[i ? 'lineTo' : 'moveTo'](x, y + 1.2); }
  // the flick: out past the corner and up
  g.quadraticCurveTo(cx + rx + 5, cy - ry * 0.42, cx + rx + 8, cy - ry * 0.72); g.quadraticCurveTo(cx + rx + 3, cy - ry * 0.66, cx + rx - 1, cy - ry * 0.74);
  for (let i = 30; i >= 0; i--) { const [x, y] = q(i / 30); g.lineTo(x, y - thick(i / 30)); } g.closePath(); g.fill();
  g.strokeStyle = A.line; g.lineCap = 'round';
  g.globalAlpha = 0.45; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - rx * 0.55, cy - ry * 1.2); g.quadraticCurveTo(cx + rx * 0.2, cy - ry * 1.5, cx + rx * 0.95, cy - ry * 1.0); g.stroke();
  g.globalAlpha = 0.7; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx + rx * 1.0, cy + ry * 0.12); g.quadraticCurveTo(cx + rx * 0.85, cy + ry * 0.82, cx + rx * 0.32, cy + ry * 1.0); g.stroke(); g.globalAlpha = 1; };
// A lid paints skin over the eye above its edge and carries the lash line on that edge.
// half / angry / sad leave part of the eye; closed (a soft downward curve) and happy (an arch, the
// eye smile) cover it whole, so the clips hide the white, the iris and the lash under them.
const LID = (g, w, h, K, A) => { if (A.out < 0) K.mirror(g, w); const cx = w / 2, cy = h / 2, rx = A.rx, ry = A.ry;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = A.skin; g.strokeStyle = A.line;
  const region = () => { g.beginPath(); g.ellipse(cx + 1, cy - 5, rx + 9, ry + 7, 0, 0, 7); };
  const part = { half: [0.5, 0.42], angry: [0.62, 0.34], sad: [0.3, 0.56] }[A.kind];
  if (part) { // edge from the inner side (y share part[0]) to the outer side (part[1]); outer is +x here
    const yi = cy - ry + 2 * ry * part[0], yo = cy - ry + 2 * ry * part[1];
    g.save(); region(); g.clip(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, yo); g.lineTo(0, yi); g.closePath(); g.fill(); g.restore();
    g.beginPath(); g.moveTo(cx - rx - 1, yi + (yo - yi) * 0.02); g.quadraticCurveTo(cx, (yi + yo) / 2 - 3, cx + rx + 1, yo); g.lineTo(cx + rx + 1, yo - 4.5); g.quadraticCurveTo(cx, (yi + yo) / 2 - 8, cx - rx - 1, yi - 1); g.closePath(); g.fillStyle = A.line; g.fill();
    g.beginPath(); g.moveTo(cx + rx, yo - 2); g.quadraticCurveTo(cx + rx + 6, yo - 3, cx + rx + 8, yo - 7); g.lineWidth = 2; g.stroke(); return; }
  region(); g.fill();
  g.lineWidth = 3.2; g.beginPath();
  if (A.kind === 'happy') { g.moveTo(cx - rx * 0.9, cy + ry * 0.25); g.quadraticCurveTo(cx, cy - ry * 0.75, cx + rx * 0.95, cy + ry * 0.2); g.stroke(); g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx + rx * 0.95, cy + ry * 0.2); g.lineTo(cx + rx * 1.15, cy + ry * 0.05); g.stroke(); }
  else { g.moveTo(cx - rx * 0.9, cy - ry * 0.02); g.quadraticCurveTo(cx, cy + ry * 0.48, cx + rx * 0.95, cy - ry * 0.12); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + rx * 0.7, cy + ry * 0.16); g.lineTo(cx + rx * 0.84, cy + ry * 0.4); g.moveTo(cx + rx * 0.95, cy - ry * 0.12); g.lineTo(cx + rx * 1.18, cy - ry * 0.02); g.stroke(); } };
const BROW = (g, w, h, K, A) => { if (A.out < 0) K.mirror(g, w); g.beginPath(); g.moveTo(3, h * 0.72); g.quadraticCurveTo(w * 0.5, h * 0.05, w - 3, h * 0.5); g.quadraticCurveTo(w * 0.5, h * 0.32, 3, h * 0.72); g.closePath(); g.fillStyle = A.color; g.fill(); };
// A blush: a soft pink oval with three short hatch strokes.
const BLUSH = (g, w, h, K, A) => { g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w); const r = g.createRadialGradient(0, 0, 1, 0, 0, w / 2); r.addColorStop(0, 'rgba(255,120,150,0.75)'); r.addColorStop(1, 'rgba(255,120,150,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fill(); g.restore();
  g.strokeStyle = 'rgba(232,80,120,0.7)'; g.lineWidth = 1.3; g.lineCap = 'round'; for (const x of [-8, 0, 8]) { g.beginPath(); g.moveTo(w / 2 + x + 3, h / 2 - 4); g.lineTo(w / 2 + x - 2, h / 2 + 4); g.stroke(); } };
const NOSE = (g, w, h, K, A) => { g.strokeStyle = A.line; g.globalAlpha = 0.55; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 + 1, h / 2 - 2); g.lineTo(w / 2 - 1, h / 2 + 2); g.stroke(); };
// Mouths, small and thin-lined, centred on (30, 18) of a 60 x 44 box.
const MOUTH = (g, w, h, K, A) => { const cx = 30, cy = 18; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = A.line; g.lineWidth = 1.7;
  const open = (hw, top, bottom, tongue) => { const p = () => { g.beginPath(); g.moveTo(cx - hw, cy + top); g.quadraticCurveTo(cx, cy + top + 2, cx + hw, cy + top); g.bezierCurveTo(cx + hw * 0.8, cy + bottom, cx - hw * 0.8, cy + bottom, cx - hw, cy + top); g.closePath(); };
    p(); g.fillStyle = '#b8435a'; g.fill(); if (tongue) { g.save(); p(); g.clip(); g.beginPath(); g.ellipse(cx, cy + bottom - 1, hw * 0.62, (bottom - top) * 0.4, 0, 0, 7); g.fillStyle = '#f2899a'; g.fill(); g.restore(); } p(); g.stroke(); };
  switch (A.kind) {
    case 'neutral': g.beginPath(); g.moveTo(cx - 8, cy - 1); g.quadraticCurveTo(cx, cy + 6, cx + 8, cy - 1); g.stroke(); break;
    case 'smile': open(10, -1, 13, true); break;
    case 'laugh': open(13, -3, 18, true); break;
    case 'talk': open(6, 0, 8, true); break;
    case 'o': g.beginPath(); g.ellipse(cx, cy + 4, 4.2, 5.6, 0, 0, 7); g.fillStyle = '#b8435a'; g.fill(); g.stroke(); break;
    case 'frown': g.beginPath(); g.moveTo(cx - 6, cy + 4); g.quadraticCurveTo(cx, cy - 1, cx + 6, cy + 4); g.stroke(); break;
    case 'grr': g.beginPath(); g.moveTo(cx - 8, cy + 1); g.lineTo(cx - 4, cy + 4); g.lineTo(cx, cy + 1); g.lineTo(cx + 4, cy + 4); g.lineTo(cx + 8, cy + 1); g.stroke(); break;
    case 'cat': g.beginPath(); g.moveTo(cx - 9, cy - 1); g.quadraticCurveTo(cx - 4.5, cy + 6, cx, cy); g.quadraticCurveTo(cx + 4.5, cy + 6, cx + 9, cy - 1); g.stroke(); break;
    case 'pout': g.beginPath(); g.moveTo(cx - 5, cy + 3); g.quadraticCurveTo(cx - 1, cy - 2.5, cx + 2, cy + 1.5); g.quadraticCurveTo(cx + 4, cy + 4, cx + 6, cy + 2); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(cx - 9, cy + 2); for (let i = 1; i <= 18; i++) g.lineTo(cx - 9 + i, cy + 2 + Math.sin(i / 18 * Math.PI * 3) * 2); g.stroke(); break;
  } };

// ── body ─────────────────────────────────────────────────────────────────────
const TORSO = (g, w, h, K, A) => { g.scale(w / 300, 1); w = 300; const c = w / 2; g.lineJoin = 'round'; g.lineCap = 'round'; const ink = (lw = 1.5) => { g.strokeStyle = A.line; g.lineWidth = lw; g.stroke(); };
  // the skirt, under the blouse's hem
  const skirt = () => { g.beginPath(); g.moveTo(c - 46, 244); g.lineTo(c + 46, 244); g.quadraticCurveTo(c + 62, 300, c + 74, h + 4); g.lineTo(c - 74, h + 4); g.quadraticCurveTo(c - 62, 300, c - 46, 244); g.closePath(); };
  skirt(); g.fillStyle = A.navy; g.fill(); g.save(); skirt(); g.clip(); g.fillStyle = A.navyShade; g.fillRect(c + 24, 240, 80, 120); g.fillRect(c - 80, 270, 200, 14);
  // box pleats: every other panel in shade, a fold line on each, a soft sheen on the lit side
  g.fillStyle = A.navyShade; g.globalAlpha = 0.55; for (const i of [-3, -1, 1]) { g.beginPath(); g.moveTo(c + i * 14, 276); g.lineTo(c + (i + 1) * 14, 276); g.lineTo(c + (i + 1) * 23, h + 4); g.lineTo(c + i * 23, h + 4); g.closePath(); g.fill(); } g.globalAlpha = 1;
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) { g.beginPath(); g.moveTo(c + i * 14, 276); g.lineTo(c + i * 23, h + 4); g.strokeStyle = i > 0 ? A.navy : A.navyShade; g.globalAlpha = 0.9; g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1; }
  g.strokeStyle = '#ffffff'; g.globalAlpha = 0.16; g.lineWidth = 3; g.beginPath(); g.moveTo(c - 33, 282); g.lineTo(c - 44, h); g.stroke(); g.globalAlpha = 1; g.restore(); skirt(); ink();
  // the blouse: sloping shoulders, a soft waist, the hem flaring over the skirt
  const body = () => { g.beginPath(); g.moveTo(c - 11, 6); g.quadraticCurveTo(c - 40, 12, c - 56, 26); g.quadraticCurveTo(c - 66, 34, c - 64, 60); g.lineTo(c - 60, 90); g.quadraticCurveTo(c - 50, 160, c - 46, 214); g.quadraticCurveTo(c - 47, 252, c - 56, 278);
    g.quadraticCurveTo(c, 290, c + 56, 278); g.quadraticCurveTo(c + 47, 252, c + 46, 214); g.quadraticCurveTo(c + 50, 160, c + 60, 90); g.lineTo(c + 64, 60); g.quadraticCurveTo(c + 66, 34, c + 56, 26); g.quadraticCurveTo(c + 40, 12, c + 11, 6); g.closePath(); };
  g.save(); g.fillStyle = 'rgba(30,30,70,0.28)'; g.beginPath(); g.moveTo(c - 56, 278); g.quadraticCurveTo(c, 296, c + 56, 278); g.lineTo(c + 56, 288); g.quadraticCurveTo(c, 304, c - 56, 288); g.closePath(); g.fill(); g.restore();
  body(); g.fillStyle = A.cloth; g.fill(); g.save(); body(); g.clip();
  g.fillStyle = A.clothShade; g.beginPath(); g.moveTo(c + 26, 96); g.quadraticCurveTo(c + 36, 190, c + 26, 300); g.lineTo(c + 90, 300); g.lineTo(c + 90, 96); g.closePath(); g.fill();
  // the collar's cast shadow on the blouse, a soft band under its lower edge
  g.globalAlpha = 0.8; g.beginPath(); g.moveTo(c - 60, 90); g.lineTo(c, 128); g.lineTo(c + 60, 90); g.lineTo(c + 58, 104); g.lineTo(c, 142); g.lineTo(c - 58, 104); g.closePath(); g.fill(); g.globalAlpha = 1;
  // the lit side's edge and the shade under the bust
  g.globalAlpha = 0.55; g.beginPath(); g.moveTo(c - 62, 100); g.quadraticCurveTo(c - 50, 170, c - 48, 220); g.lineTo(c - 60, 220); g.lineTo(c - 72, 100); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(c - 40, 168); g.quadraticCurveTo(c - 18, 182, c - 2, 174); g.quadraticCurveTo(c + 18, 182, c + 40, 168); g.quadraticCurveTo(c + 20, 190, c, 184); g.quadraticCurveTo(c - 20, 190, c - 40, 168); g.closePath(); g.fill(); g.globalAlpha = 1;
  // the blouse gathers at the waist and hangs loose over the skirt: folds fan out from the waist
  // to the hem, and a stitch line runs just above the hem
  g.strokeStyle = A.line; g.globalAlpha = 0.32; g.lineWidth = 1.1;
  for (const [x0, y0, x1, y1, b] of [[c - 40, 212, c - 50, 272, -4], [c - 22, 226, c - 26, 280, -3], [c - 2, 232, c - 2, 284, 2], [c + 18, 226, c + 24, 280, 3], [c + 38, 212, c + 48, 272, 4]]) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + b, (y0 + y1) / 2, x1, y1); g.stroke(); }
  g.globalAlpha = 0.28; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(c - 54, 270); g.quadraticCurveTo(c, 282, c + 54, 270); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  // the skin in the collar's V
  g.fillStyle = A.skin; g.beginPath(); g.moveTo(c - 11, 4); g.lineTo(c, 98); g.lineTo(c + 11, 4); g.closePath(); g.fill(); g.restore();
  body(); ink();
  // the sailor collar with two white stripes; its right half in shadow
  const collar = () => { g.beginPath(); g.moveTo(c - 11, 4); g.lineTo(c - 64, 28); g.quadraticCurveTo(c - 70, 62, c - 56, 94); g.lineTo(c, 130); g.lineTo(c + 56, 94); g.quadraticCurveTo(c + 70, 62, c + 64, 28); g.lineTo(c + 11, 4); g.lineTo(c, 100); g.closePath(); };
  collar(); g.fillStyle = A.navy; g.fill(); g.save(); collar(); g.clip(); g.fillStyle = A.navyShade; g.beginPath(); g.moveTo(c + 6, 110); g.lineTo(c + 40, 0); g.lineTo(c + 90, 0); g.lineTo(c + 90, 140); g.closePath(); g.fill(); g.restore();
  collar(); ink();
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; for (const d of [6, 11]) { g.beginPath(); g.moveTo(c - 64 + d, 30 + d * 0.3); g.quadraticCurveTo(c - 70 + d * 1.3, 62, c - 56 + d * 1.1, 94 - d * 0.5); g.lineTo(c, 130 - d * 1.25); g.lineTo(c + 56 - d * 1.1, 94 - d * 0.5); g.quadraticCurveTo(c + 70 - d * 1.3, 62, c + 64 - d, 30 + d * 0.3); g.stroke(); } };
const NECK = (g, w, h, K, A) => {
  // (the canvas runs from the base, y 0, up to the chin, y h) a neck that narrows a little under
  // the chin and flares at its base into the shoulder line, with the chin's shadow at its top
  const p = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.quadraticCurveTo(w - 4, h * 0.38, w - 3, h); g.lineTo(3, h); g.quadraticCurveTo(4, h * 0.38, 0, 0); g.closePath(); };
  p(); g.fillStyle = A.skin; g.fill(); g.save(); p(); g.clip(); g.fillStyle = A.shade; g.beginPath(); g.moveTo(0, h); g.lineTo(w, h); g.lineTo(w, h * 0.55); g.quadraticCurveTo(w / 2, h * 0.2, 0, h * 0.55); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = A.line; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, h * 0.38, 5, h); g.moveTo(w, 0); g.quadraticCurveTo(w - 4, h * 0.38, w - 3, h); g.stroke(); };
const BOW = (g, w, h, K, A) => { const c = w / 2; g.lineJoin = 'round'; const ink = () => { g.strokeStyle = A.line; g.lineWidth = 1.4; g.stroke(); };
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c + s * 3, 22); g.quadraticCurveTo(c + s * 10, 40, c + s * 15, h - 3); g.lineTo(c + s * 6, h - 10); g.lineTo(c + s * 1, 24); g.closePath(); g.fillStyle = A.shade; g.fill(); ink();
    g.beginPath(); g.moveTo(c, 18); g.bezierCurveTo(c + s * 12, 0, c + s * (c - 2), 2, c + s * (c - 3), 14); g.bezierCurveTo(c + s * (c - 2), 26, c + s * 14, 32, c, 20); g.closePath(); g.fillStyle = A.color; g.fill(); g.save(); g.clip(); g.fillStyle = A.shade; g.beginPath(); g.ellipse(c + s * (c - 6), 24, 14, 6, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(c + s * 14, 9, 7, 3, s * 0.3, 0, 7); g.fill(); g.restore(); ink(); }
  g.beginPath(); g.ellipse(c, 18, 5.5, 6.5, 0, 0, 7); g.fillStyle = A.color; g.fill(); ink(); };
// An upper arm, drawn shoulder at the top: the puffed short sleeve with its navy cuff, then skin.
const ARM = (g, w, h, K, A) => { if (A.mirror) K.mirror(g, w); g.scale(w / 48, 1); w = 48; g.lineJoin = 'round'; const ink = () => { g.strokeStyle = A.line; g.lineWidth = 1.4; g.stroke(); };
  // the skin runs straight into the elbow, where the forearm (drawn over it) takes over: only its sides are inked
  const skin = () => { g.beginPath(); g.moveTo(10, 50); g.lineTo(38, 50); g.lineTo(38, h); g.lineTo(10, h); g.closePath(); };
  skin(); g.fillStyle = A.skin; g.fill(); g.save(); skin(); g.clip(); g.fillStyle = A.shade; g.fillRect(27, 0, 20, h); g.fillRect(0, 50, w, 9); g.restore();
  g.beginPath(); g.moveTo(10, 50); g.lineTo(10, h); g.moveTo(38, 50); g.lineTo(38, h); ink();
  const sleeve = () => { g.beginPath(); g.moveTo(3, 18); g.bezierCurveTo(5, 1, 40, -2, 45, 16); g.bezierCurveTo(48, 28, 48, 44, 45, 58); g.quadraticCurveTo(25, 63, 4, 58); g.bezierCurveTo(1, 46, 1, 30, 3, 18); g.closePath(); };
  sleeve(); g.fillStyle = A.cloth; g.fill(); g.save(); sleeve(); g.clip(); g.fillStyle = A.clothShade; g.beginPath(); g.moveTo(30, 0); g.quadraticCurveTo(38, 30, 32, 60); g.lineTo(60, 60); g.lineTo(60, 0); g.closePath(); g.fill();
  g.fillStyle = A.navy; g.beginPath(); g.moveTo(0, 49); g.quadraticCurveTo(25, 53, 50, 49); g.lineTo(50, 70); g.lineTo(0, 70); g.closePath(); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 53); g.quadraticCurveTo(25, 57, 50, 53); g.stroke();
  // the puff: gathers where the sleeve is sewn in, a sheen across its top
  g.strokeStyle = A.line; g.globalAlpha = 0.3; g.lineWidth = 1; for (const x of [14, 22, 30]) { g.beginPath(); g.moveTo(x, 4); g.quadraticCurveTo(x + 2, 12, x + 1, 18); g.stroke(); }
  g.strokeStyle = '#ffffff'; g.globalAlpha = 0.7; g.lineWidth = 3; g.beginPath(); g.moveTo(9, 24); g.quadraticCurveTo(16, 14, 26, 14); g.stroke(); g.globalAlpha = 1; g.restore(); sleeve(); ink(); };
// A forearm, elbow at the top (rounded, so a bend hides the joint), narrowing to the wrist.
const FOREARM = (g, w, h, K, A) => { if (A.mirror) K.mirror(g, w); const p = () => { g.beginPath(); g.moveTo(3, 0); g.lineTo(w - 3, 0); g.lineTo(w - 3, 5); g.quadraticCurveTo(w - 3, h * 0.55, w * 0.76, h); g.lineTo(w * 0.24, h); g.quadraticCurveTo(3, h * 0.55, 3, 5); g.closePath(); };
  p(); g.fillStyle = A.skin; g.fill(); g.save(); p(); g.clip(); g.fillStyle = A.shade; g.fillRect(w * 0.6, 0, w, h); g.restore();
  g.beginPath(); g.moveTo(3, -1); g.lineTo(3, 5); g.quadraticCurveTo(3, h * 0.55, w * 0.24, h); g.moveTo(w - 3, -1); g.lineTo(w - 3, 5); g.quadraticCurveTo(w - 3, h * 0.55, w * 0.76, h); g.strokeStyle = A.line; g.lineWidth = 1.4; g.stroke(); };
// Hands, wrist at the top, the fingers toward the bottom; the thumb on the body's side (+x for the
// right hand once the arm is raised, so the art is drawn for the right hand and mirrored).
const HAND = (g, w, h, K, A) => { if (A.mirror) K.mirror(g, w); g.scale(w / 30, h / 58); w = 30; h = 58; const c = w / 2; g.lineJoin = 'round'; g.lineCap = 'round'; const fill = () => { g.fillStyle = A.skin; g.fill(); }, ink = (lw = 1.3) => { g.strokeStyle = A.line; g.lineWidth = lw; g.stroke(); };
  if (A.kind === 'rest') { // hanging, seen from the front: a slim relaxed hand, the fingers loosely curled
    // toward the body in a stagger (the index longest, the little finger shortest), the thumb lying over the index
    const cap = (x, y, len, wd, tilt) => () => { g.save(); g.translate(x, y); g.rotate(tilt); g.roundRect(-wd / 2, 0, wd, len, wd / 2); g.restore(); };
    const palm = () => { g.moveTo(c - 8, -2); g.lineTo(c + 8, -2); g.bezierCurveTo(c + 10, 10, c + 11, 22, c + 9, 32); g.lineTo(c - 8, 32); g.bezierCurveTo(c - 9, 20, c - 9, 8, c - 8, -2); g.closePath(); };
    const parts = [palm, cap(c + 6.5, 24, 18, 5.4, 0.12), cap(c + 2.8, 26, 23, 5.8, 0.06), cap(c - 1.4, 26, 25, 6, 0), cap(c - 5.4, 25, 24, 6, -0.05)];
    const all = () => { g.beginPath(); for (const q of parts) q(); };
    const thumb = () => { g.beginPath(); cap(c - 5, 9, 24, 6.6, -0.16)(); };
    // the outline only below the wrist, so the hand joins the forearm without a seam
    g.save(); g.beginPath(); g.rect(-10, 1, w + 20, h + 10); g.clip(); all(); g.strokeStyle = A.line; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke(); g.restore();
    all(); g.fillStyle = A.skin; g.fill('nonzero');
    g.save(); all(); g.clip('nonzero'); g.fillStyle = A.shade; g.beginPath(); g.ellipse(c + 10, 24, 4.5, 22, 0, 0, 7); g.fill();
    g.strokeStyle = A.line; g.globalAlpha = 0.5; g.lineWidth = 0.9; for (const x of [c - 3.4, c + 0.7, c + 4.8]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 0.3, 47); g.stroke(); } g.globalAlpha = 1; g.restore();
    thumb(); g.fillStyle = A.skin; g.fill(); g.save(); thumb(); g.clip(); g.fillStyle = A.shade; g.globalAlpha = 0.6; g.fillRect(c - 12, 9, 3.4, 30); g.globalAlpha = 1; g.restore();
    g.save(); g.beginPath(); g.rect(-10, 12, w + 20, h); g.clip(); thumb(); g.strokeStyle = A.line; g.lineWidth = 1.1; g.stroke(); g.restore(); return; }
  if (A.kind === 'fist') { // a small raised fist, knuckles to the viewer, the thumb across
    const p = () => { g.beginPath(); g.moveTo(c - 7, 0); g.lineTo(c + 7, 0); g.lineTo(c + 10, 16); g.quadraticCurveTo(c + 14, 22, c + 12, 38); g.quadraticCurveTo(c + 10, 46, c, 46); g.quadraticCurveTo(c - 12, 46, c - 13, 36); g.quadraticCurveTo(c - 14, 22, c - 10, 16); g.closePath(); };
    p(); fill(); g.save(); p(); g.clip(); g.fillStyle = A.shade; g.fillRect(c - 20, 0, 9, h); g.restore(); p(); ink();
    g.globalAlpha = 0.6; for (const x of [-5, 1, 7]) { g.beginPath(); g.moveTo(c + x, 40); g.lineTo(c + x, 45); g.stroke(); } g.globalAlpha = 1;
    g.beginPath(); g.moveTo(c + 12, 22); g.quadraticCurveTo(c + 2, 26, c - 6, 30); g.quadraticCurveTo(c - 8, 34, c - 4, 35); g.quadraticCurveTo(c + 6, 33, c + 12, 30); fill(); ink(1.1); return; }
  // open: the palm to the viewer, four fingers spread a little, the thumb out to the side
  const finger = (x, y, len, wd, tilt) => () => { g.save(); g.translate(x, y); g.rotate(tilt); g.beginPath(); g.roundRect(-wd / 2, -2, wd, len, wd / 2); g.restore(); };
  const fingers = [finger(c - 7, 26, 18, 5.4, 0.22), finger(c - 2.4, 27, 21, 5.6, 0.07), finger(c + 2.6, 27, 20, 5.6, -0.07), finger(c + 7, 26, 16, 5.2, -0.22), finger(c + 9, 14, 15, 5.6, -0.9)];
  const palm = () => { g.beginPath(); g.moveTo(c - 6, 0); g.lineTo(c + 6, 0); g.quadraticCurveTo(c + 11, 14, c + 10, 26); g.quadraticCurveTo(c, 31, c - 10, 26); g.quadraticCurveTo(c - 10, 12, c - 6, 0); g.closePath(); };
  for (const f of [...fingers, palm]) { f(); ink(2.4); } for (const f of [...fingers, palm]) { f(); fill(); }
  g.globalAlpha = 0.4; g.beginPath(); g.moveTo(c - 6, 20); g.quadraticCurveTo(c, 23, c + 5, 18); ink(1); g.globalAlpha = 1; };

// ── effects (hidden in the setup pose), clean, no heavy outline ─────────────
const HEART = (g, w, h) => { const p = () => { g.beginPath(); g.moveTo(w / 2, h - 3); g.bezierCurveTo(-4, h * 0.5, w * 0.14, 1, w / 2, h * 0.3); g.bezierCurveTo(w * 0.86, 1, w + 4, h * 0.5, w / 2, h - 3); g.closePath(); };
  const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#ff9dbb'); lg.addColorStop(1, '#ef4d7c'); p(); g.fillStyle = lg; g.fill(); g.strokeStyle = '#d23a67'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(w * 0.3, h * 0.3, w * 0.1, h * 0.07, -0.6, 0, 7); g.fill(); };
const DROP = (g, w, h) => { const p = () => { g.beginPath(); g.moveTo(w / 2, 2); g.quadraticCurveTo(w - 2, h * 0.62, w / 2, h - 2); g.quadraticCurveTo(2, h * 0.62, w / 2, 2); g.closePath(); };
  const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#e3f6ff'); lg.addColorStop(1, '#8fd0f5'); p(); g.fillStyle = lg; g.fill(); g.strokeStyle = '#5aa6d6'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w * 0.42, h * 0.62, w * 0.1, h * 0.12, 0, 0, 7); g.fill(); };
const ANGER = (g, w, h) => { g.strokeStyle = '#e8456a'; g.lineWidth = 3.2; g.lineCap = 'round'; const c = w / 2, a = 4, b = w / 2 - 3; for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); g.moveTo(c + sx * b, c + sy * a); g.quadraticCurveTo(c + sx * a, c + sy * a, c + sx * a, c + sy * b); g.stroke(); } };
const ZZZ = (g, w, h) => { g.strokeStyle = '#8ea6e6'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const [x, y, s] of [[4, 18, 12], [18, 4, 9]]) { g.lineWidth = s / 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x + s, y + s); g.stroke(); } };
const NOTE = (g, w, h) => { g.fillStyle = '#f07aa0'; g.strokeStyle = '#f07aa0'; g.save(); g.translate(9, h - 8); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 6.5, 4.6, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 2; g.beginPath(); g.moveTo(14.5, h - 10); g.lineTo(14.5, 4); g.quadraticCurveTo(22, 10, 24, 18); g.stroke(); };
const QUESTION = (g, w, h) => { g.font = '700 ' + (h - 4) + 'px ui-sans-serif,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f07aa0'; g.fillText('?', w / 2, h / 2 + 1); };

// ── the pieces ───────────────────────────────────────────────────────────────
const hair = { hair: C.hair, shade: C.hairShade, deep: C.hairDeep, light: C.hairLight, line: C.hairLine };
const skin = { skin: C.skin, shade: C.skinShade, line: C.line };
const cloth = { ...skin, cloth: C.cloth, clothShade: C.clothShade, navy: C.navy, navyShade: C.navyShade };
const EYE_AT = [46, -34], RX = 26, RY = 31;
const face = [];
for (const [side, s] of [['L', -1], ['R', 1]]) {
  const at = [s * EYE_AT[0], EYE_AT[1]], box = [RX * 2 + 24, RY * 2 + 24], eye = { out: s, rx: RX, ry: RY };
  face.push({ name: 'eye' + side, parent: 'face', at, size: [RX * 2 + 10, RY * 2 + 10], draw: EYE, args: eye });
  face.push({ name: 'pupil' + side, parent: 'eye' + side, at, size: [Math.round(RX * 1.5), Math.round(RY * 1.74)], draw: IRIS, args: { iris: C.iris, deep: C.irisDeep, glow: C.irisGlow } });
  face.push({ name: 'lash' + side, on: 'eye' + side, at, size: box, draw: LASH, args: { ...eye, line: C.lash } });
  for (const kind of ['half', 'angry', 'sad', 'closed', 'happy']) face.push({ name: 'lid_' + kind, slot: 'lid' + side, parent: 'eye' + side, at, size: box, draw: LID, args: { ...eye, kind, skin: C.skin, line: C.lash } });
}
for (const [side, s] of [['L', -1], ['R', 1]]) face.push({ name: 'blush' + side, parent: 'face', at: [s * 54, -72], size: [44, 24], hidden: true, draw: BLUSH });
face.push({ name: 'nose', parent: 'face', at: [0, -58], size: [8, 8], draw: NOSE, args: skin });
for (const kind of ['neutral', 'smile', 'laugh', 'talk', 'o', 'frown', 'grr', 'cat', 'pout', 'wavy']) face.push({ name: 'mouth_' + kind, slot: 'mouth', shown: kind === 'neutral', parent: 'face', at: [0, -80], size: [60, 44], draw: MOUTH, args: { kind, line: C.line } });
const fx = [
  ...[['L', -1], ['R', 1]].map(([side, s]) => ({ name: 'tear' + side, parent: 'face', at: [s * 54, -72], size: [12, 18], hidden: true, draw: DROP })),
  { name: 'sweat', parent: 'head', at: [-84, 40], size: [16, 24], hidden: true, draw: DROP },
  { name: 'anger', parent: 'head', at: [72, 74], size: [30, 30], hidden: true, draw: ANGER },
  { name: 'heart', parent: 'root', at: [118, 60], size: [34, 32], hidden: true, draw: HEART },
  { name: 'note', parent: 'root', at: [-122, 50], size: [28, 30], hidden: true, draw: NOTE },
  { name: 'question', parent: 'root', at: [118, 92], size: [26, 34], hidden: true, draw: QUESTION },
  { name: 'zzz', parent: 'root', at: [112, 82], size: [32, 32], hidden: true, draw: ZZZ },
];
// The twin tails: one long piece each, swinging from its tie.
const tails = [['L', -1], ['R', 1]].flatMap(([side, s]) => [
  { name: 'tail' + side + '1', parent: 'head', at: [s * 150, -200], pivot: [s * 88, 56], size: [190, 520], draw: TAIL, args: { ...hair, mirror: s < 0 } },
]);
// Both arms hang a little away from the body; each bone aims at the next joint.
const SHOULDER = [110, -140], ELBOW = [116, -248], WRIST = [118, -368], TIP = [118, -428];
const X = s => ([x, y]) => [s * x, y];
const upperArms = [['L', -1], ['R', 1]].map(([side, s]) => ({ name: 'arm' + side, parent: 'torso', at: X(s)(SHOULDER), pivot: X(s)(SHOULDER), aim: X(s)(ELBOW), along: true, size: [74, 131], draw: ARM, args: { ...cloth, mirror: s < 0 } }));
const arms = [['L', -1], ['R', 1]].flatMap(([side, s]) => {
  const X = ([x, y]) => [s * x, y], mirror = s < 0;
  return [
    { name: 'forearm' + side, parent: 'arm' + side, at: X(ELBOW), pivot: X(ELBOW), aim: X(WRIST), along: 2, size: [51, 128], draw: FOREARM, args: { ...skin, mirror } },
    ...['rest', 'open', 'fist'].map(kind => ({ name: 'hand' + side + (kind === 'rest' ? '' : '_' + kind), slot: 'hand' + side, shown: kind === 'rest', parent: 'forearm' + side, at: X(WRIST), pivot: X(WRIST), aim: X(TIP), along: 4, size: [43, 68], draw: HAND, args: { ...skin, kind, mirror } })),
  ];
});
// drawing order: back hair and tails, body, arms, ribbon, head, face, side locks and fringe, brows, ahoge, ties, effects
const icon = { name: 'anime', ground: -436, shadow: false, bounds: exports.VIEW, helpers: HELPERS,
  bones: [{ name: 'face', parent: 'head', at: [0, -40] }],
  sparkles: [[-110, 70], [124, 20]],
  pieces: [
    { name: 'hairBack', parent: 'head', at: [0, -10], size: [226, 230], draw: HAIRBACK, args: hair },
    ...tails,
    ...upperArms,
    { name: 'torso', at: [0, -266], pivot: [0, -436], size: [460, 340], draw: TORSO, args: cloth },
    { name: 'neck', parent: 'torso', at: [0, -80], size: [34, 42], draw: NECK, args: skin },
    ...arms,
    { name: 'ribbon', parent: 'torso', at: [0, -218], pivot: [0, -204], size: [70, 64], draw: BOW, args: { color: C.red, shade: C.redShade, line: C.line } },
    { name: 'head', parent: 'torso', at: [0, -6], pivot: [0, -100], size: [196, 206], draw: HEAD, args: { ...skin, tips: TIPS } },
    ...face,
    { name: 'earL', parent: 'head', at: [-88, -30], pivot: [-84, 24], size: [36, 124], draw: LOCK, args: hair },
    { name: 'earR', parent: 'head', at: [88, -30], pivot: [84, 24], size: [36, 124], draw: LOCK, args: { ...hair, mirror: true } },
    { name: 'fringe', parent: 'head', at: [0, 23], pivot: [0, 60], size: [212, 170], draw: FRINGE, args: { ...hair, tips: TIPS } },
    ...[['L', -1], ['R', 1]].map(([side, s]) => ({ name: 'brow' + side, parent: 'face', at: [s * 47, 12], size: [34, 11], draw: BROW, args: { out: s, color: C.hairLine } })),
    { name: 'strand', parent: 'head', at: [6, 118], pivot: [0, 104], size: [30, 40], draw: STRAND, args: hair },
    { name: 'tieL', parent: 'head', at: [-88, 58], size: [32, 26], draw: TIE, args: { color: C.red, shade: C.redShade, line: C.line } },
    { name: 'tieR', parent: 'head', at: [88, 58], size: [32, 26], draw: TIE, args: { color: C.red, shade: C.redShade, line: C.line } },
    ...fx,
  ] };
if (require.main === module) buildIcon(icon, __dirname + '/pack').then(r => console.log('anime bones:', r.bones.length));
