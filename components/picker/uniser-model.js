// The 3D building. Plain three.js, no React: use it anywhere.
//   const model = createUniserModel(containerElement, { font: 'Inter' });
//   model.light('living');
//   model.dispose();
import * as THREE from 'three';

// `names` lets the app pass the room names it already has, so the labels cut
// into the floor slabs match the headline above them and the switcher inside
// the demo. Without it the model is the second place that believes it knows a
// room is called "Den and media room". Anything not named falls back to the
// label in `floors` below.
// `allLit` leaves every room in colour instead of grey, so the building reads
// as ten finished rooms rather than ten blanks with one filled in. Selection
// then shows as the warm lamp over the chosen room rather than as the only
// colour on the page.
export function createUniserModel(container, { font = 'sans-serif', names = {}, allLit = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  container.prepend(canvas);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  const lin = (c) => new THREE.Color(c);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(17, 1.6, 1, 200);
  scene.add(new THREE.HemisphereLight(lin('#eaf3ff'), lin('#c9c2ba'), 0.8 * Math.PI));
  const sun = new THREE.DirectionalLight(lin('#fff8ee'), 1.25 * Math.PI);
  sun.position.set(-6, 14, 24); sun.target.position.set(8, 3, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -9, near: 1, far: 60 });
  scene.add(sun, sun.target);

  const H = 2.3, S = 0.42, D = 3.1, F = H + S, W = 0.07;
  const PLAIN = lin('#f1f3f5');
  const root = new THREE.Group(); scene.add(root);
  let cur = null;               // room being furnished
  const rooms = {};
  const add = (geo, color, x, y, z, o = {}) => {
    const real = lin(color || '#f1f3f5');
    const mat = new THREE.MeshStandardMaterial({ color: PLAIN.clone(), roughness: o.rough ?? 0.78, metalness: 0, map: o.map || null });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (o.ry) m.rotation.y = o.ry;
    if (o.rx) m.rotation.x = o.rx;
    if (o.rz) m.rotation.z = o.rz;
    m.castShadow = !o.glow && !o.still; m.receiveShadow = !o.glow;
    (cur ? cur.g : root).add(m);
    if (cur) cur.parts.push({ mat, real, glow: o.glow || 0, metal: o.metal || 0 });
    return m;
  };
  const box = (w, h, d, c, x, y, z, o) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, o);
  const cyl = (r, h, c, x, y, z, o = {}) => add(new THREE.CylinderGeometry(o.top ?? r, r, h, 40), c, x, y + h / 2, z, o);
  const ball = (r, c, x, y, z, o) => add(new THREE.SphereGeometry(r, 24, 16), c, x, y, z, o);
  const ring = (r, t, c, x, y, z, o = {}) => add(new THREE.TorusGeometry(r, t, 12, 64), c, x, y, z, { rx: Math.PI / 2, ...o });
  // box with soft corners, seen from above
  const soft = (w, h, d, c, x, y, z, o = {}) => {
    const b = Math.min(0.05, h / 3), r = Math.min(o.r ?? 0.09, w / 2 - b - 0.001, d / 2 - b - 0.001), a = w / 2 - b, e = d / 2 - b;
    const s = new THREE.Shape();
    s.moveTo(-a + r, -e); s.lineTo(a - r, -e); s.quadraticCurveTo(a, -e, a, -e + r); s.lineTo(a, e - r); s.quadraticCurveTo(a, e, a - r, e);
    s.lineTo(-a + r, e); s.quadraticCurveTo(-a, e, -a, e - r); s.lineTo(-a, -e + r); s.quadraticCurveTo(-a, -e, -a + r, -e);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
    return add(g, c, x, y, z, o);
  };
  const plant = (x, z, h = 1, y = 0) => {
    cyl(0.13, 0.24, '#d9d4cc', x, y, z, { top: 0.16 });
    cyl(0.015, h * 0.45, '#6b5138', x, y + 0.2, z);
    [[0, .62, 0, .2], [.13, .5, .06, .15], [-.12, .54, -.05, .16], [.04, .8, .03, .15], [-.06, .42, .1, .12]].forEach(([a, b, c, r]) => ball(r * h, '#5f8f4e', x + a * h, y + b * h + .12, z + c * h));
  };
  const chair = (x, z, ry, c) => {
    const s = Math.sin(ry), k = Math.cos(ry);
    cyl(0.03, 0.28, '#8d9299', x, 0, z); cyl(0.13, 0.025, '#8d9299', x, 0, z);
    soft(0.36, 0.09, 0.36, c, x, 0.28, z, { ry });
    soft(0.36, 0.44, 0.11, c, x - s * 0.17, 0.34, z - k * 0.17, { ry });
  };
  const arm = (x, z, ry, c) => {
    const s = Math.sin(ry), k = Math.cos(ry);
    soft(0.62, 0.28, 0.6, c, x, 0.06, z, { ry });
    soft(0.62, 0.36, 0.15, c, x - s * 0.24, 0.3, z - k * 0.24, { ry });
    [-1, 1].forEach((q) => soft(0.12, 0.2, 0.56, c, x + q * k * 0.26, 0.28, z - q * s * 0.26, { ry }));
  };
  const bed = (x, z, w, c, throwC) => {
    soft(w, 0.2, 1.9, '#7a5a42', x, 0.05, z);
    soft(w - .06, 0.22, 1.84, '#f4f1ec', x, 0.22, z);
    soft(w - .02, 0.1, 0.85, throwC, x, 0.37, z + 0.48);
    [-1, 1].forEach((q) => { soft(w * .4, 0.13, 0.34, '#ffffff', x + q * w * .23, 0.43, z - 0.68); soft(w * .28, 0.11, 0.22, throwC, x + q * w * .2, 0.45, z - 0.44); });
    soft(w + .5, 1.0, 0.12, c, x, 0.1, z - 1.0);
  };
  const lamp = (x, y, z) => { cyl(0.025, 0.2, '#b08a4a', x, y, z); cyl(0.13, 0.17, '#ffe2b0', x, y + 0.2, z, { top: 0.09, glow: 1.5 }); };
  const car = (x, z, ry, c) => {
    const g0 = cur.g, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g0.add(g); cur.g = g;
    const prof = (pts, w) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: w - .12, bevelEnabled: true, bevelSize: .05, bevelThickness: .06, bevelSegments: 5, curveSegments: 24 }); e.translate(0, 0, -(w - .12) / 2); return e; };
    add(prof([[-.95, .16], [-.97, .34], [-.8, .43], [-.35, .47], [.3, .48], [.8, .46], [.95, .38], [.94, .16]], .8), c, 0, 0, 0, { rough: 0.25 });
    add(prof([[-.42, .45], [-.12, .66], [.2, .7], [.52, .6], [.78, .46]], .64), '#20262e', 0, 0, 0, { rough: 0.15 });
    [[-.6, 1], [.6, 1], [-.6, -1], [.6, -1]].forEach(([a, q]) => { cyl(.165, .12, '#1b1e22', a, .105, q * .36, { rx: Math.PI / 2 }); cyl(.09, .13, '#c9ced4', a, .1, q * .365, { rx: Math.PI / 2 }); });
    cur.g = g0;
  };
  const slats = (x, w, z, c) => { for (let i = 0; i * 0.11 < w; i++) box(0.06, H - .1, 0.05, c, x + i * 0.11 + .03, 0, z); };
  const glassWall = (x, w, z) => { box(w, H - .5, 0.03, '#a9c9e6', x, .25, z, { glow: .28 }); for (let i = 0; i <= Math.round(w / .62); i++) box(0.035, H - .5, 0.06, '#3a4048', x - w / 2 + i * w / Math.round(w / .62), .25, z + .02); };
  const shelf = (x, w, z) => {
    box(w, 1.75, 0.1, '#6a4a34', x, .1, z - .1);
    for (let i = 0; i < 5; i++) { box(w, 0.035, 0.28, '#7d5a40', x, .1 + i * .42, z); }
    const cs = ['#c8b79c', '#5f7f9a', '#a4573d', '#e8e2d6', '#3f4b57', '#b98d4e'];
    for (let r = 0; r < 4; r++) for (let i = 0, p = -w / 2 + .08; p < w / 2 - .1; i++) { const t = .045 + ((i * 7 + r * 5) % 4) * .012; if ((i + r * 3) % 9 !== 4) box(t, .22 + ((i * 5 + r) % 4) * .03, .17, cs[(i * 3 + r) % 6], x + p + t / 2, .135 + r * .42, z + .02); p += t + .012; }
  };
  const globes = (x, y, z, n, spread) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = spread * Math.sqrt((i + .5) / n), h = y - (i % 3) * .14; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * .7; cyl(.006, H - h, '#a98242', px, h, pz, { still: 1 }); ball(.085, '#ffd693', px, h, pz, { glow: 1.7 }); } };
  const rug = (w, d, c, x, z) => soft(w, 0.025, d, c, x, 0.0, z, { still: 1 });
  const art = (x, y, w, h, c) => { box(w, h, .04, '#22262b', x, y, .06); box(w - .08, h - .08, .05, '#f3efe7', x, y + .04, .065); ball(h * .2, c, x + w * .1, y + h * .5, .075); };

  const FIT = {
    lobby(w) {
      box(1.9, 1.5, .08, '#6e4a33', 1.25, .35, .1); box(1.0, .3, .04, '#d9b36a', 1.25, 1.1, .17, { glow: .5 });
      soft(1.7, .62, .5, '#efe9df', 1.25, 0, .95); soft(1.8, .06, .58, '#4b3427', 1.25, .62, .95);
      rug(1.8, 1.2, '#8aa0b8', 2.9, 1.9); arm(2.4, 1.75, 1.2, '#2f6f86'); arm(3.45, 1.75, -1.2, '#2f6f86'); cyl(.24, .32, '#c69a55', 2.92, 0, 1.85);
      globes(2.7, 1.75, 1.3, 9, .55); plant(3.65, .45, 1.25); plant(.3, 2.3, .9);
    },
    restaurant(w) {
      shelf(2, 2.4, .25); box(2.6, .62, .35, '#4a2f22', 2, 0, .75); box(2.7, .05, .45, '#d8c3a4', 2, .62, .75);
      [[.8, 1.65], [2.05, 2.25], [3.25, 1.65]].forEach(([x, z]) => { cyl(.05, .5, '#30343a', x, 0, z); cyl(.36, .04, '#5b3a29', x, .5, z); chair(x - .5, z, Math.PI / 2, '#b9714a'); chair(x + .5, z, -Math.PI / 2, '#b9714a'); ball(.05, '#ffd693', x, .6, z, { glow: 1.5 }); });
      globes(2.05, 1.62, 1.8, 10, .7);
    },
    room(w) {
      box(2.3, H - .1, .06, '#8b6448', 1.45, 0, .06); glassWall(3.25, 1.2, .08);
      rug(2.3, 1.5, '#8b9fc4', 1.6, 1.9); bed(1.45, 1.25, 1.35, '#c7ad8c', '#37618f');
      [.45, 2.45].forEach((x) => { soft(.38, .34, .34, '#5b3d2b', x, 0, .4); lamp(x, .34, .4); });
      arm(3.3, 1.7, -.7, '#c98d5a'); plant(3.7, .5, .9);
    },
    showroom(w) {
      box(1.6, .95, .05, '#1d3f63', 1.0, .85, .06, { glow: .25 }); slats(2.2, 1.6, .06, '#5a3e2c');
      cyl(1.12, .06, '#dfe3e7', 1.45, 0, 1.6);
      const g0 = cur.g, g = new THREE.Group(); g.position.y = .06; g0.add(g); cur.g = g; car(1.45, 1.6, .5, '#c23b2c'); cur.g = g0;
      ring(.85, .035, '#fff2d8', 1.45, 1.85, 1.5, { glow: 1.8 }); ring(.5, .025, '#fff2d8', 1.45, 2.0, 1.5, { glow: 1.8 });
      car(3.15, 1.3, 1.25, '#e8ebee'); plant(3.72, .4, .9);
    },
    cabin(w) {
      shelf(1.05, 1.5, .25); shelf(3.45, 1.5, .25); box(.95, 1.8, .05, '#cfc4b4', 2.25, .1, .08);
      rug(2.6, 1.7, '#cdbfae', 2.25, 1.55); soft(1.7, .06, .72, '#5d3d2a', 2.25, .54, 1.25); [-.68, .68].forEach((q) => box(.1, .54, .6, '#3f2a1e', 2.25 + q, 0, 1.25));
      chair(2.25, .75, 0, '#2b2f35'); chair(1.85, 1.95, Math.PI, '#2b2f35'); chair(2.65, 1.95, Math.PI, '#2b2f35');
      box(.42, .26, .03, '#1e2329', 2.6, .62, 1.15, { ry: .4 }); lamp(1.6, .6, 1.2); plant(4.1, 1.0, 1.1); plant(.35, 1.4, 1);
    },
    office(w) {
      glassWall(w / 2, w - .4, .08);
      [.85, 1.95].forEach((z) => { [1.0, 2.25, 3.5].forEach((x) => { soft(1.12, .05, .5, '#d9b78c', x, .5, z); [-.5, .5].forEach((q) => box(.04, .5, .42, '#b9bec5', x + q, 0, z)); box(.46, .27, .03, '#20262e', x, .62, z - .12); box(.05, .1, .05, '#20262e', x, .55, z - .12); chair(x, z + .45, Math.PI, '#4f8a86'); }); });
      [1.0, 2.25, 3.5].forEach((x) => box(.05, .035, 2.0, '#fff4df', x, 2.0, 1.4, { glow: 1.8 })); plant(.3, .6, 1); plant(4.2, 2.3, .9);
    },
    boardroom(w) {
      slats(.15, w - .3, .06, '#7a5238'); box(1.25, .7, .05, '#161b21', 2.25, .95, .12); box(1.17, .62, .03, '#5fa8dc', 2.25, .99, .14, { glow: .7 });
      rug(3.2, 1.9, '#bcb2a5', 2.25, 1.6); soft(2.5, .07, .8, '#4c3123', 2.25, .53, 1.55, { r: .3 }); box(1.3, .53, .2, '#33231a', 2.25, 0, 1.55);
      [1.35, 1.95, 2.55, 3.15].forEach((x) => { chair(x, .95, 0, '#c4703c'); chair(x, 2.15, Math.PI, '#c4703c'); });
      box(2.0, .05, .06, '#fff2d8', 2.25, 1.62, 1.55, { glow: 1.9 }); [-.8, .8].forEach((q) => cyl(.006, .65, '#888888', 2.25 + q, 1.65, 1.55, { still: 1 })); plant(4.15, .5, 1.1);
    },
    bedroom(w) {
      box(w - .2, H - .1, .05, '#b59a80', w / 2, 0, .05); art(1.6, 1.3, .95, .5, '#c0563b');
      rug(2.5, 1.5, '#d8cbbb', 1.6, 1.9); bed(1.6, 1.25, 1.4, '#8d6f5a', '#a8674a');
      [.52, 2.68].forEach((x) => { soft(.36, .34, .34, '#5b3d2b', x, 0, .4); lamp(x, .34, .4); });
      soft(1.1, .26, .3, '#d9c3a5', 1.6, .05, 2.45); plant(3.15, .75, 1.15);
    },
    living(w) {
      slats(.6, 2.1, .06, '#7a5238'); box(1.35, .75, .05, '#14181d', 1.65, .75, .13); box(2.0, .24, .32, '#3f2c20', 1.65, .12, .3);
      rug(2.4, 1.5, '#d9cdbd', 1.7, 1.7); cyl(.38, .05, '#2f2a28', 1.7, .28, 1.5); cyl(.12, .28, '#c69a55', 1.7, 0, 1.5);
      soft(1.9, .26, .66, '#8fa3b0', 1.7, .05, 2.5); soft(1.9, .3, .16, '#8fa3b0', 1.7, .28, 2.78); [-1, 1].forEach((q) => soft(.16, .24, .64, '#8fa3b0', 1.7 + q * .95, .24, 2.5)); [-.5, .5].forEach((q) => soft(.36, .24, .1, '#d98a4e', 1.7 + q, .3, 2.62));
      arm(.55, 1.55, 1.3, '#6f8f5e'); globes(2.7, 1.7, .9, 4, .3); plant(3.1, .5, 1.4);
    },
    den(w) {
      box(w - .1, H - .1, .05, '#39343a', w / 2, 0, .05); box(2.3, 1.2, .04, '#10141a', 1.73, .7, .09); box(2.18, 1.08, .03, '#7db7e6', 1.73, .76, .11, { glow: 1.0 });
      [.22, 3.25].forEach((x) => { for (let i = 0; i < 5; i++) cyl(.05, H - .1, '#7a3f45', x - .14 + i * .075, 0, .22 + (i % 2) * .04); });
      rug(2.6, 1.7, '#6d6570', 1.73, 1.7); cyl(.3, .26, '#23262b', 1.73, 0, 1.25);
      soft(2.3, .28, .7, '#5b6573', 1.73, .04, 2.2); soft(2.3, .3, .16, '#5b6573', 1.73, .3, 2.5); [-1, 1].forEach((q) => soft(.17, .24, .68, '#5b6573', 1.73 + q * 1.12, .24, 2.2));
    }
  };

  // soft corner shading for walls and floors
  const shade = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const e = (q) => 1 - .34 * Math.exp(-q / 13), k = 255 * e(i) * e(127 - i) * (1 - .42 * Math.exp(-j / 26)) * e(127 - j), p = (j * 128 + i) * 4;
      d.data[p] = k; d.data[p + 1] = k; d.data[p + 2] = Math.min(255, k * 1.015); d.data[p + 3] = 255;
    }
    x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const label = (text, w) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * S / w);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    const px = c.width / w; x.fillStyle = '#05090d'; x.font = '600 ' + Math.round(px * .25) + 'px ' + font; x.textBaseline = 'middle';
    x.fillText(text, px * .12, c.height * .53);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const floors = [
    { x: 0, w: 4, ids: [['lobby', 'Hotel lobby'], ['restaurant', 'Hotel restaurant'], ['room', 'Hotel room'], ['showroom', 'Car showroom']] },
    { x: 2.5, w: 4.5, ids: [['cabin', 'CXO cabin'], ['office', 'Office workspace'], ['boardroom', 'Boardroom']] },
    { x: 5.62, w: 3.46, ids: [['bedroom', 'Bedroom'], ['living', 'Living room'], ['den', 'Den and media room']] }
  ];
  const D2 = D + .12;
  floors.forEach((f, k) => {
    const y = k * F, full = f.w * f.ids.length;
    f.ids.forEach(([id, builtIn], i) => {
      const name = names[id] ?? builtIn;
      const x0 = f.x + i * f.w;
      const g = new THREE.Group(); g.position.set(x0, y + S, 0); root.add(g);
      const r = rooms[id] = { g, parts: [], t: 0, x: x0, y: y + S, w: f.w };
      // named floor slab
      cur = null;
      box(f.w - .012, S, D2, '', x0 + f.w / 2, y, D2 / 2, { rough: .9 });
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(f.w - .012, S), new THREE.MeshStandardMaterial({ map: label(name, f.w), color: PLAIN.clone(), roughness: .9 }));
      lab.position.set(x0 + f.w / 2, y + S / 2, D2 + .004); lab.receiveShadow = true; root.add(lab); r.lab = lab;
      // shell
      cur = r;
      box(f.w, .02, D, '#c9ab86', f.w / 2, -.002, D / 2, { still: 1, map: shade });
      box(f.w, H, W, '#e2d5c4', f.w / 2, 0, -W / 2 + .02, { map: shade });
      box(W, H, D, '#e2d5c4', W / 2 - .02, 0, D / 2, { map: shade });
      if (i === f.ids.length - 1) box(W, H, D, '#e2d5c4', f.w - W / 2, 0, D / 2);
      // cove light under the ceiling
      box(f.w - .3, .05, .06, '#fff0d2', f.w / 2, H - .1, .12, { glow: 2.2 });
      FIT[id](f.w);
    });
    cur = null;
    box(full + .1, k === 2 ? .2 : .03, D2 + .08, '', f.x + full / 2, y + F, D2 / 2);
  });
  // roof terraces and street
  const tree = (x, y, z, h) => { cyl(.03, h * .5, '', x, y, z); ball(h * .3, '', x, y + h * .68, z); ball(h * .2, '', x + h * .17, y + h * .52, z + .06); };
  box(2.3, .16, .1, '', 1.2, F + .03, D); box(.1, .16, D, '', .06, F + .03, D / 2);
  tree(.55, F, 1, 1.1); tree(1.2, F, 1.9, .8); tree(1.75, F, .8, 1.3);
  box(2.95, .16, .1, '', 4.0, 2 * F + .03, D); box(.1, .16, D, '', 2.56, 2 * F + .03, D / 2);
  tree(3.2, 2 * F, 1.2, .8); tree(4.5, 2 * F, .9, 1.15);
  const gc = document.createElement('canvas'); gc.width = 1024; gc.height = 512; const gx = gc.getContext('2d');
  gx.filter = 'blur(26px)'; gx.fillStyle = 'rgba(38,52,66,.62)'; gx.fillRect(190, 170, 660, 175);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, 9.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, toneMapped: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(8.4, .004, 1.75); root.add(ground);
  tree(-.9, 0, 2.4, 1.7); tree(-1.9, 0, 1.2, 2.2); tree(17.0, 0, 1.9, 1.9);

  // one lamp for the open room, one for the room fading out
  const lamps = [0, 1].map(() => { const l = new THREE.PointLight(lin('#ffd9a8'), 0, 8, 1.4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.004; l.shadow.normalBias = .03; l.shadow.radius = 4; l.shadow.camera.near = .05; scene.add(l); return l; });
  const owner = [null, null];
  const place = (i, id) => { const r = rooms[id]; owner[i] = id; lamps[i].position.set(r.x + r.w / 2, r.y + H - .32, D * .62); };

  const LAMP = 4.6; // brightness of an open room
  let on = null, yaw = .2, pitch = .13, tyaw = yaw, tpitch = pitch, raf = 0, last = 0, dead = false;
  const paint = (r) => {
    // Colour and cove glow come from `lit`, selection from `r.t`. With
    // `allLit` the two part company: every room stays painted and only the
    // lamp follows the pointer, which is the whole difference between a
    // building of finished rooms and a building of blanks.
    const lit = allLit ? 1 : r.t;
    r.parts.forEach((p) => {
      p.mat.color.copy(PLAIN).lerp(p.real, lit); p.mat.emissive.copy(p.real); p.mat.emissiveIntensity = p.glow * lit;
    });
  };
  Object.values(rooms).forEach(paint);
  const v = new THREE.Vector3();
  const aim = (y, p) => {
    const w = canvas.clientWidth || 1440, h = canvas.clientHeight || 900, a = w / h;
    const narrow = w < 760, spanW = narrow ? 18.6 : 20.4, spanH = narrow ? 11 : 10.9;
    const dist = Math.max(spanH, spanW / a) / 2 / Math.tan(cam.fov * Math.PI / 360) + 1.5;
    const c = v.set(narrow ? 8 : 7.15, narrow ? 4.2 : 4.45, 1.5);
    cam.aspect = a; cam.position.set(c.x + Math.sin(y) * Math.cos(p) * dist, c.y + Math.sin(p) * dist, c.z + Math.cos(y) * Math.cos(p) * dist);
    cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const draw = () => { aim(yaw, pitch); R.render(scene, cam); };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const step = (now) => {
    raf = 0; if (dead) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let busy = false;
    Object.entries(rooms).forEach(([id, r]) => {
      const goal = id === on ? 1 : 0; if (r.t === goal) return;
      r.t = still.matches ? goal : goal ? Math.min(1, r.t + dt / .7) : Math.max(0, r.t - dt / .5); paint(r); busy = true;
    });
    lamps.forEach((l, i) => { l.intensity = owner[i] ? LAMP * rooms[owner[i]].t : 0; });
    if (still.matches) { yaw = tyaw = .2; pitch = tpitch = .13; }
    const dy = tyaw - yaw, dp = tpitch - pitch;
    if (Math.abs(dy) + Math.abs(dp) > .0004) { yaw += dy * Math.min(1, dt * 5); pitch += dp * Math.min(1, dt * 5); busy = true; }
    draw(); if (busy) raf = requestAnimationFrame(step);
  };
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(w, h, false); wake(); };
  return {
    size,
    light(id, now) {
      if (id === on) return;
      const i = owner[0] === id ? 0 : owner[1] === id ? 1 : owner[0] === on ? 1 : 0;
      if (owner[i] && owner[i] !== id) { rooms[owner[i]].t = 0; paint(rooms[owner[i]]); }
      place(i, id); on = id;
      if (now) { Object.entries(rooms).forEach(([k, r]) => { r.t = k === id ? 1 : 0; paint(r); }); }
      wake();
    },
    lean(nx, ny) { tyaw = .2 + nx * .1; tpitch = .13 - ny * .045; wake(); },
    // screen boxes of the rooms at rest, in percent, for the real buttons on top
    rects() {
      aim(.2, .13); const out = {};
      Object.entries(rooms).forEach(([id, r]) => {
        const xs = [], ys = [];
        [[0, -S], [r.w, -S], [0, H], [r.w, H]].forEach(([x, y]) => { const q = new THREE.Vector3(r.x + x, r.y + y, D2).project(cam); xs.push((q.x + 1) * 50); ys.push((1 - q.y) * 50); });
        out[id] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
      });
      return out;
    },
    // which room is under a pointer event, for use without the React buttons
    roomAt(clientX, clientY) {
      const b = canvas.getBoundingClientRect(), x = (clientX - b.left) / b.width * 100, y = (clientY - b.top) / b.height * 100;
      const hit = Object.entries(this.rects()).find(([, [l, t, w, h]]) => x >= l && x <= l + w && y >= t && y <= t + h);
      return hit ? hit[0] : null;
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
      lamps.forEach((l) => l.dispose()); sun.dispose(); R.dispose(); R.forceContextLoss(); canvas.remove();
    }
  };
}
