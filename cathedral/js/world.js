// 3D 공간: 세 성당으로 가는 문이 있는 '하늘 광장'과, 각 성당의 내부
import * as T from '../vendor/three.module.min.js';

export const CATHEDRALS = {
  peter:   { name: '성 베드로 대성당', place: '바티칸', tint: 0xffd9a0, fog: 0x4a3524, img: 'img/peter.webp' },
  sagrada: { name: '사그라다 파밀리아', place: '바르셀로나', tint: 0xfff0d8, fog: 0x5a5148, img: 'img/sagrada.webp' },
  milano:  { name: '밀라노 대성당', place: '밀라노', tint: 0xcfd8ff, fog: 0x1b2032, img: 'img/milano.webp' },
};
// 실제 사진을 성당 모양의 공간에 투영한다. vp: 소실점(왼쪽·위에서의 비율), f: 초점거리/사진 높이,
// w: 신랑 반폭, spring·apex: 벽 끝과 천장 높이, d: 깊이 (모두 촬영 눈높이 대비)
const PHOTO = {
  peter:   { src: 'img/peter-photo.webp', vp: [.503, .706], f: .66, w: 8, spring: 13, apex: 21, d: 62, round: 1 },
  sagrada: { src: 'img/sagrada-photo.webp', vp: [.494, .648], f: .66, w: 5.4, spring: 19, apex: 24, d: 44 },
  milano:  { src: 'img/milano-photo.webp', vp: [.492, .655], f: .66, w: 6, spring: 17, apex: 25, d: 66 },
};
export const AVATARS = [
  { name: '형제', robe: 0x39506e, hair: 0x2a1f1a, size: 1 },
  { name: '자매', robe: 0x7a3b48, hair: 0x2a1f1a, size: .96, veil: 0xffffff },
  { name: '어린이', robe: 0xd99a3a, hair: 0x4a2f1c, size: .74 },
  { name: '어르신', robe: 0x55604a, hair: 0xe4e0da, size: .95 },
];

const L = 66, HALF = 6, AISLE = 11.5, BAY = 6;            // 성당 길이, 신랑 반폭, 측랑 끝, 기둥 간격
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
const canvasTex = (w, h, draw, rx = 1, ry = 1) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return t;
};
const glowTex = canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const beamTex = canvasTex(64, 256, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
    im.data[i + 3] = 255 * Math.sin(Math.PI * x / (w - 1)) ** 2 * (1 - y / h) ** 1.3 * Math.min(1, y / 12);
  }
  g.putImageData(im, 0, 0);
});
const stone = (base, line, rx, ry) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 16, 1 + rnd() * 5); }
  g.strokeStyle = line; g.lineWidth = 1.5;
  for (let y = 0; y < 4; y++) { g.strokeRect(-2, y * 64, w + 4, 64); for (let x = 0; x < 3; x++) { g.beginPath(); g.moveTo(x * 128 + (y % 2) * 64, y * 64); g.lineTo(x * 128 + (y % 2) * 64, y * 64 + 64); g.stroke(); } }
}, rx, ry);
// 스테인드글라스: 납선으로 나뉜 색유리 조각
const glass = (hues, seed = 0) => canvasTex(192, 512, (g, w, h) => {
  g.fillStyle = '#07070c'; g.fillRect(0, 0, w, h);
  const cols = 6, rows = 18, P = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) P.push([x / cols * w + (x % cols ? (rnd() - .5) * 20 : 0), y / rows * h + (y % rows ? (rnd() - .5) * 18 : 0)]);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const a = y * (cols + 1) + x, q = [P[a], P[a + 1], P[a + cols + 2], P[a + cols + 1]];
    const [hu, sp] = hues[(Math.floor(y / rows * hues.length + rnd() * .9) + seed) % hues.length];
    g.fillStyle = `hsl(${hu + (rnd() - .5) * sp},${70 + rnd() * 25}%,${38 + rnd() * 32}%)`;
    g.strokeStyle = '#0b0a10'; g.lineWidth = 3;
    const cut = rnd() > .5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2, 3]];
    for (const c of cut) { g.beginPath(); c.forEach((k, i) => g[i ? 'lineTo' : 'moveTo'](...q[k])); g.closePath(); g.fill(); g.stroke(); }
  }
  g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
});
const roseTex = hue => canvasTex(512, 512, (g, w) => {
  g.translate(w / 2, w / 2); g.fillStyle = '#08070d'; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill();
  for (let r = 0; r < 4; r++) for (let i = 0, n = 8 + r * 8; i < n; i++) {
    const a = i / n * Math.PI * 2, R = 45 + r * 58, s = Math.PI * R / n * .92;
    g.save(); g.rotate(a); g.translate(R, 0); g.fillStyle = `hsl(${hue + (i % 2 ? 0 : 150) + r * 25},85%,${50 + (i % 3) * 7}%)`;
    g.beginPath(); g.ellipse(0, 0, 25, Math.min(26, s), 0, 0, 7); g.fill(); g.restore();
  }
  g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill();
});

const mat = (o) => new T.MeshLambertMaterial(o);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n);
const glow = (color, size, op = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, fog: false })); s.scale.setScalar(size); return s; };

// 아치 윤곽: pointed 면 고딕 첨두, 아니면 반원
function archPath(P, w, spring, pointed) {
  P.moveTo(-w, 0); P.lineTo(-w, spring);
  if (pointed) { P.quadraticCurveTo(-w, spring + w * 1.05, 0, spring + w * 1.75); P.quadraticCurveTo(w, spring + w * 1.05, w, spring); }
  else P.absarc(0, spring, w, Math.PI, 0, true);
  P.lineTo(w, 0); P.closePath(); return P;
}
function windowMesh(w, spring, pointed, tex) {
  const g = new T.ShapeGeometry(archPath(new T.Shape(), w, spring, pointed), 10);
  g.computeBoundingBox(); const b = g.boundingBox, uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w) / (2 * w), p.getY(i) / b.max.y);
  return new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, fog: false }));
}

function makeAvatar(a) {
  const G = new T.Group(), skin = mat({ color: 0xf0c8a4 }), robe = mat({ color: a.robe }), hair = mat({ color: a.hair });
  const prof = [[.02, 0], [.42, 0], [.4, .1], [.3, .7], [.25, 1.1], [.27, 1.32], [.16, 1.46], [.09, 1.5]].map(p => new T.Vector2(...p));
  G.add(mesh(new T.LatheGeometry(prof, 24), robe));
  G.add(mesh(new T.SphereGeometry(.21, 24, 18), skin, 0, 1.68, 0));
  const h = mesh(new T.SphereGeometry(.232, 24, 18, 0, 6.3, 0, 1.75), hair, 0, 1.71, .03); h.rotation.x = .38; G.add(h);
  if (a.veil) { const v = mesh(new T.CylinderGeometry(.2, .36, .62, 24, 1, true, -1.95, 3.9), mat({ color: a.veil, side: T.DoubleSide, transparent: true, opacity: .88 }), 0, 1.5, .02); G.add(v, mesh(new T.SphereGeometry(.25, 20, 12, 0, 6.3, 0, 1.4), v.material, 0, 1.71, .03)); }
  for (const s of [-1, 1]) {           // 가슴 앞에 모은 두 손
    const arm = mesh(cyl(.07, .1, .52, 10), robe, s * .2, 1.13, -.17); arm.rotation.set(.75, 0, s * .55); G.add(arm);
    const hand = mesh(box(.045, .2, .09), skin, s * .026, 1.27, -.36); hand.rotation.x = -.35; G.add(hand);
  }
  const sh = mesh(new T.CircleGeometry(.62, 24), new T.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: .55, depthWrite: false }), 0, .02, 0); sh.rotation.x = -Math.PI / 2; G.add(sh);
  G.scale.setScalar(a.size); return G;
}

function crucifix(gold) {
  const G = new T.Group(), wood = mat({ color: gold ? 0xd9a441 : 0x5b3a22, emissive: gold ? 0x3a2400 : 0x120a04 }), body = mat({ color: 0xf1dfc4, emissive: 0x2a2118 });
  G.add(mesh(box(.2, 3.4, .14), wood), mesh(box(2, .2, .14), wood, 0, .75, 0), mesh(box(.5, .16, .04), body, 0, 1.45, .09));
  G.add(mesh(new T.CapsuleGeometry(.15, .55, 4, 10), body, 0, .25, .17));
  G.add(mesh(new T.SphereGeometry(.13, 14, 10), body, .05, .88, .2));
  for (const s of [-1, 1]) { const a = mesh(cyl(.045, .06, .85, 8), body, s * .45, .72, .15); a.rotation.z = s * 1.35; G.add(a); const l = mesh(cyl(.08, .05, .95, 8), body, s * .06, -.55, .16); G.add(l); }
  return G;
}
function mary() {
  const G = new T.Group(), w = mat({ color: 0xf4efe6, emissive: 0x24221e }), b = mat({ color: 0x5d86c4, emissive: 0x0c1626, side: T.DoubleSide });
  G.add(mesh(box(1.3, 1, 1.3), mat({ color: 0xb9ad9b }), 0, .5, 0));
  G.add(mesh(new T.LatheGeometry([[.4, 0], [.36, .2], [.25, 1], [.24, 1.35], [.08, 1.55]].map(p => new T.Vector2(...p)), 20), w, 0, 1, 0), mesh(new T.SphereGeometry(.17, 16, 12), w, 0, 2.68, 0));
  G.add(mesh(new T.LatheGeometry([[.5, 0], [.43, .5], [.33, 1.3], [.23, 1.62], [.21, 1.82], [.05, 1.92]].map(p => new T.Vector2(...p)), 20, .95, 4.4), b, 0, 1, 0));
  return G;
}
function organ(gold) {
  const G = new T.Group(), m = mat({ color: gold ? 0xe0c070 : 0xc9ccd4, emissive: 0x1c1a14 });
  G.add(mesh(box(4.2, 1.5, 1), mat({ color: 0x4a2d1b }), 0, .75, 0));
  for (let i = -7; i <= 7; i++) { const h = 2 + 1.6 * Math.cos(i / 7 * 3.1) ** 2 + (1 - Math.abs(i) / 7) * .8; G.add(mesh(cyl(.115, .115, h, 10), m, i * .27, 1.5 + h / 2, 0)); }
  return G;
}

function buildCathedral(id) {
  const c = CATHEDRALS[id], S = new T.Scene(), pt = id === 'milano', gaudi = id === 'sagrada', touch = [], flames = [], beams = [];
  const spring = { peter: 11, sagrada: 15, milano: 14 }[id], Z = i => -i * BAY;
  S.background = new T.Color(c.fog); S.fog = new T.Fog(c.fog, 26, 100);
  S.add(new T.HemisphereLight({ peter: 0xffe6bf, sagrada: 0xfff4e2, milano: 0xaab8e6 }[id], { peter: 0x6b4a2c, sagrada: 0x8a745c, milano: 0x3a3340 }[id], { peter: 1.9, sagrada: 2.3, milano: 1.6 }[id]));
  const sun = new T.DirectionalLight(c.tint, pt ? .8 : 1.3); sun.position.set(gaudi ? 10 : 6, 14, 8); S.add(sun);
  const al = new T.PointLight(0xffc070, 90, 34, 1.7); al.position.set(0, 6, -L + 9); S.add(al);

  const wall = { peter: stone('#cdb795', 'rgba(90,60,30,.18)', 8, 3), sagrada: stone('#d9cdb8', 'rgba(120,100,80,.1)', 8, 3), milano: stone('#a59a94', 'rgba(40,30,40,.3)', 8, 3) }[id];
  const wallM = mat({ map: wall, side: T.DoubleSide }), colM = mat({ color: { peter: 0xe6d3b3, sagrada: 0xe2d6c2, milano: 0xb5aaa4 }[id] }), goldM = mat({ color: 0xd8a640, emissive: 0x3a2600 });

  // 바닥
  const tile = canvasTex(256, 256, (g, w) => {
    const [a, b, d] = { peter: ['#c9b08d', '#8a5a44', '#efe2c8'], sagrada: ['#b8a58c', '#a8947a', '#c9b9a2'], milano: ['#8f7f78', '#3c3338', '#b8a49a'] }[id];
    g.fillStyle = a; g.fillRect(0, 0, w, w); g.fillStyle = b;
    g.beginPath(); g.moveTo(128, 10); g.lineTo(246, 128); g.lineTo(128, 246); g.lineTo(10, 128); g.fill();
    g.fillStyle = d; g.beginPath(); g.arc(128, 128, 48, 0, 7); g.fill(); g.strokeStyle = b; g.lineWidth = 4; g.strokeRect(0, 0, w, w);
  }, AISLE * 2 / 2, L / 2);
  const floor = mesh(new T.PlaneGeometry(AISLE * 2, L + 8), new T.MeshPhongMaterial({ map: tile, shininess: 60, specular: 0x554433 }), 0, 0, -L / 2 + 4); floor.rotation.x = -Math.PI / 2; floor.name = 'floor'; S.add(floor);
  const rug = mesh(new T.PlaneGeometry(1.9, L - 12), mat({ color: gaudi ? 0x9a8468 : 0x8a1f2a }), 0, .02, -L / 2 + 6); rug.rotation.x = -Math.PI / 2; S.add(rug);

  // 기둥
  const N = 9, D = new T.Object3D(), cols = [];
  const put = (g, m, list) => { const I = new T.InstancedMesh(g, m, list.length); list.forEach((f, i) => { D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); f(D); D.updateMatrix(); I.setMatrixAt(i, D.matrix); }); I.frustumCulled = false; S.add(I); return I; };
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) cols.push([s, Z(i)]);
  if (id === 'peter') {
    put(box(1.7, spring, 2.1), colM, cols.map(([s, z]) => d => d.position.set(s * (HALF + .6), spring / 2, z)));
    put(box(.3, spring - 1.8, .5), mat({ color: 0xf5e8cf }), cols.flatMap(([s, z]) => [-.55, .55].map(k => d => d.position.set(s * (HALF - .3), spring / 2, z + k))));
    put(box(.5, .9, 1.9), goldM, cols.map(([s, z]) => d => d.position.set(s * (HALF - .35), spring - 1.1, z)));
    for (const s of [-1, 1]) { S.add(mesh(box(1.4, .8, L + 8), mat({ color: 0xf2dfb8 }), s * (HALF + .1), spring, -L / 2 + 4), mesh(box(1.5, .22, L + 8), goldM, s * (HALF + .1), spring + .5, -L / 2 + 4)); }
  } else if (gaudi) {
    put(cyl(.42, .72, 8.4, 10), colM, cols.map(([s, z]) => d => d.position.set(s * HALF, 4.2, z)));
    put(new T.SphereGeometry(.85, 14, 10), mat({ color: 0xf6e6c4, emissive: 0x5a4218 }), cols.map(([s, z]) => d => { d.position.set(s * HALF, 8.6, z); d.scale.y = 1.35; }));
    const tw = [[-2.1, -1.5], [-2.1, 1.5], [2.1, -1.5], [2.1, 1.5]], up = new T.Vector3(0, 1, 0);
    put(cyl(.14, .32, 7.6, 8), colM, cols.flatMap(([s, z]) => tw.map(([x, k]) => d => { d.position.set(s * HALF + x / 2, 12.4, z + k / 2); d.quaternion.setFromUnitVectors(up, new T.Vector3(x, 7.4, k).normalize()); })));
  } else {
    put(cyl(.62, .7, spring, 8), colM, cols.map(([s, z]) => d => d.position.set(s * HALF, spring / 2, z)));
    put(cyl(.17, .17, spring, 8), mat({ color: 0xcabfb8 }), cols.flatMap(([s, z]) => [0, 1, 2, 3, 4, 5, 6, 7].map(k => d => d.position.set(s * HALF + Math.cos(k * .785) * .74, spring / 2, z + Math.sin(k * .785) * .74))));
    put(cyl(1.15, .85, 1.1, 8), mat({ color: 0xd6cac0 }), cols.map(([s, z]) => d => d.position.set(s * HALF, spring - 2.4, z)));
  }
  // 기둥 사이 아치 벽
  if (!gaudi) {
    const top = pt ? spring + 3 : spring, sh = new T.Shape([[-3, 0], [3, 0], [3, top], [-3, top]].map(p => new T.Vector2(...p)));
    sh.holes.push(archPath(new T.Path(), 2.15, pt ? 8.6 : 6.6, pt));
    const g = new T.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: false, curveSegments: 12 });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 30);
    put(g, wallM, cols.filter(c => c[1] > Z(N)).map(([s, z]) => d => { d.position.set(s * HALF + (s > 0 ? 0 : -.7), 0, z - 3); d.rotation.y = Math.PI / 2; }));
  }
  // 천장
  if (!gaudi) {
    const pts = [], n = 24, H = pt ? 8 : HALF + .4;
    for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; pts.push(pt ? [t * HALF, spring + H * (1 - Math.abs(t) ** 1.7) ** .8] : [Math.sin(t * Math.PI / 2) * H, spring + .5 + Math.cos(t * Math.PI / 2) * H]); }
    const pos = [], uv = [], ix = [], z0 = 8, zn = -L;
    pts.forEach(([x, y], i) => { pos.push(x, y, z0, x, y, zn); uv.push(i / n * (pt ? 2 : 8), 0, i / n * (pt ? 2 : 8), (z0 - zn) / (pt ? BAY : 2.4)); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const tex = pt ? canvasTex(256, 256, (g, w) => { g.fillStyle = '#8d837f'; g.fillRect(0, 0, w, w); g.strokeStyle = '#d5c8be'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, w); g.moveTo(w, 0); g.lineTo(0, w); g.moveTo(0, 0); g.lineTo(w, 0); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#b5a89f'; g.beginPath(); g.arc(128, 128, 54, 0, 7); g.stroke(); })
      : canvasTex(128, 128, (g, w) => { g.fillStyle = '#d9a94a'; g.fillRect(0, 0, w, w); g.fillStyle = '#f7e2a6'; g.fillRect(10, 10, 108, 108); g.fillStyle = '#a87428'; g.fillRect(20, 20, 88, 88); g.fillStyle = '#6e4818'; g.fillRect(30, 30, 68, 68); g.fillStyle = '#ffdf8a'; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 11 : 27, a = i / 16 * 6.283; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); });
    S.add(new T.Mesh(g, mat({ map: tex, side: T.DoubleSide, emissive: pt ? 0x0a0a12 : 0x2a1a04 })));
    if (pt) for (let i = 0; i <= N; i++) { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1] - .1, Z(i)))); S.add(new T.Mesh(new T.TubeGeometry(cv, 24, .2, 6), colM)); }
  } else {
    const star = canvasTex(512, 512, (g, w) => {
      g.fillStyle = '#d8cbb4'; g.fillRect(0, 0, w, w);
      for (const [x, y, R] of [[256, 256, 250], [0, 0, 110], [512, 0, 110], [0, 512, 110], [512, 512, 110]]) {
        for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, r = i % 2 ? R * .55 : R; g.fillStyle = i % 4 < 2 ? '#f3e9d4' : '#b9a88c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + .098) * r * .8, y + Math.sin(a + .098) * r * .8); g.fill(); }
        const q = g.createRadialGradient(x, y, 0, x, y, R * .42); q.addColorStop(0, '#fffdf0'); q.addColorStop(.5, '#ffd97a'); q.addColorStop(1, 'rgba(230,180,90,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, R * .42, 0, 7); g.fill();
      }
    }, AISLE * 2 / BAY, (L + 8) / BAY);
    const ce = mesh(new T.PlaneGeometry(AISLE * 2, L + 8), mat({ map: star, emissive: 0x4a4030 }), 0, 16.2, -L / 2 + 4); ce.rotation.x = Math.PI / 2; S.add(ce);
  }
  // 측벽과 창
  const wh = gaudi ? 16.2 : 12;
  for (const s of [-1, 1]) {
    const w = mesh(new T.PlaneGeometry(L + 8, wh), wallM, s * AISLE, wh / 2, -L / 2 + 4); w.rotation.y = -s * Math.PI / 2; S.add(w);
    if (!gaudi) { const r = mesh(new T.PlaneGeometry(AISLE - HALF, L + 8), wallM, s * (AISLE + HALF) / 2, wh, -L / 2 + 4); r.rotation.x = Math.PI / 2; S.add(r); }
    const hues = gaudi ? (s < 0 ? [[210, 50], [185, 40], [150, 50], [95, 40]] : [[48, 20], [32, 24], [14, 20], [352, 24]]) : pt ? [[350, 30], [215, 40], [42, 20], [270, 40], [205, 30]] : [[44, 14], [40, 16], [36, 20]];
    const tx = [0, 1, 2].map(k => glass(hues, k));
    for (let i = 0; i < N; i++) {
      const z = Z(i) - 3, W = windowMesh(gaudi ? 1.9 : pt ? 1.5 : 1.1, gaudi ? 9 : pt ? 6.6 : 4, !id.startsWith('p'), tx[i % 3]);
      W.position.set(s * (AISLE - .06), pt ? 1.8 : gaudi ? 2 : 3.4, z); W.rotation.y = -s * Math.PI / 2; S.add(W);
      if (i % 2 === (s > 0 ? 0 : 1)) {          // 창에서 비껴 드는 빛줄기
        const b = mesh(new T.PlaneGeometry(gaudi ? 4 : 2.6, 17), new T.MeshBasicMaterial({ map: beamTex, color: gaudi ? (s < 0 ? 0x66b8ff : 0xff9a4a) : pt ? 0x9fb4ff : 0xffd890, transparent: true, opacity: pt ? .16 : .2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), s * 5.6, 5.2, z);
        b.rotation.order = 'YZX'; b.rotation.z = -s * .95; S.add(b); beams.push(b);
      }
    }
  }
  // 제단 뒤 벽(앱스)과 입구 벽
  const eh = 26, apse = mesh(new T.PlaneGeometry(AISLE * 2, eh), wallM, 0, eh / 2, -L); S.add(apse);
  const back = mesh(new T.PlaneGeometry(AISLE * 2, eh), wallM, 0, eh / 2, 8); back.rotation.y = Math.PI; S.add(back);
  const rose = mesh(new T.CircleGeometry(3.3, 48), new T.MeshBasicMaterial({ map: roseTex(gaudi ? 30 : 220), fog: false }), 0, 11.5, 7.9); rose.rotation.y = Math.PI; S.add(rose);
  if (id === 'peter') {
    const g = glow(0xffc850, 12, .95); g.position.set(0, 10.5, -L + .8); S.add(g);
    for (let i = 0; i < 36; i++) { const r = mesh(new T.PlaneGeometry(.16, 2.2 + (i % 3) * 1.2), goldM, 0, 0, 0), a = i / 36 * 6.283, d = 2.6 + (i % 3) * .5; r.position.set(Math.cos(a) * d, 10.5 + Math.sin(a) * d, -L + .3); r.rotation.z = a - 1.571; S.add(r); }
    S.add(mesh(new T.CircleGeometry(1.7, 40), new T.MeshBasicMaterial({ color: 0xffe9a6, fog: false }), 0, 10.5, -L + .4));
    // 발다키노
    const br = mat({ color: 0x6b4423, emissive: 0x1c0e04 }), bz = -L + 7;
    for (const x of [-2.6, 2.6]) for (const k of [-1.8, 1.8]) {
      const cv = new T.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new T.Vector3(x + Math.cos(i * .75) * .13, .8 + i * .165, bz + k + Math.sin(i * .75) * .13)));
      S.add(new T.Mesh(new T.TubeGeometry(cv, 90, .26, 10), br), mesh(box(.95, .9, .95), colM, x, .75, bz + k), mesh(box(.8, .35, .8), goldM, x, 7.4, bz + k));
      const rib = new T.QuadraticBezierCurve3(new T.Vector3(x, 8.3, bz + k), new T.Vector3(x * .75, 10, bz + k * .7), new T.Vector3(0, 11, bz)); S.add(new T.Mesh(new T.TubeGeometry(rib, 12, .14, 8), goldM));
    }
    S.add(mesh(box(6.2, .8, 4.6), br, 0, 7.9, bz), mesh(box(6.4, .16, 4.8), goldM, 0, 8.35, bz), mesh(new T.SphereGeometry(.42, 16, 12), goldM, 0, 11.2, bz), mesh(box(.1, 1, .1), goldM, 0, 12, bz), mesh(box(.6, .1, .1), goldM, 0, 12.15, bz));
  } else {
    const hs = gaudi ? [[45, 20], [55, 20], [30, 20]] : [[350, 30], [220, 40], [45, 20], [265, 30]];
    for (const x of [-4, 0, 4]) { const W = windowMesh(1.65, x ? 9 : 11, true, glass(hs)); W.position.set(x, 5.2, -L + .1); S.add(W); }
    const g = glow(gaudi ? 0xffd890 : 0x8ea2ff, 24, .4); g.position.set(0, 12, -L + 1.4); S.add(g);
  }
  // 제대, 계단
  for (let i = 0; i < 3; i++) S.add(mesh(box(15 - i * 1.6, .22, 11 - i * 1.3), mat({ color: 0xd8cbb8 }), 0, .11 + i * .22, -L + 5.5 - i * .2));
  const az = -L + 7; S.add(mesh(box(3.2, 1.05, 1.2), mat({ color: 0xf3eee4 }), 0, 1.2, az), mesh(box(3.5, .1, 1.4), mat({ color: 0xffffff, emissive: 0x333333 }), 0, 1.77, az), mesh(box(.7, .8, .03), goldM, 0, 1.2, az + .62));
  const candle = (x, y, z, h = .5) => { S.add(mesh(cyl(.05, .05, h, 8), mat({ color: 0xfff6e0, emissive: 0x665030 }), x, y + h / 2, z)); const f = glow(0xffb850, .5); f.position.set(x, y + h + .1, z); S.add(f); flames.push(f); };
  for (const x of [-1.4, -1.1, 1.1, 1.4]) candle(x, 1.82, az);
  // 장의자
  const pew = [], pz = []; for (let z = -6; z > -L + 17; z -= 1.75) for (const s of [-1, 1]) pz.push([s * 3.15, z]);
  const wood = mat({ color: gaudi ? 0xa97c4e : 0x5a3820 });
  put(box(3.5, .08, .5), wood, pz.map(([x, z]) => d => d.position.set(x, .5, z))); put(box(3.5, .6, .07), wood, pz.map(([x, z]) => d => d.position.set(x, .78, z + .27)));
  put(box(.08, 1, .6), wood, pz.flatMap(([x, z]) => [-1.75, 1.75].map(k => d => d.position.set(x + k, .5, z + .05))));

  // 만지면 성가가 들리는 성물
  const add = (key, label, obj, x, y, z, hit, gy) => {
    obj.position.set(x, y, z); S.add(obj);
    const h = mesh(new T.SphereGeometry(hit, 10, 8), new T.MeshBasicMaterial({ visible: false }), x, y + gy, z); h.userData = { key, label }; S.add(h);
    const a = glow(0xffe2a0, hit * 2.6, .4); a.position.set(x, y + gy, z + .3); S.add(a); h.userData.aura = a; touch.push(h);
  };
  const X = crucifix(id === 'peter'); X.scale.setScalar(1.8);
  add('cross', '십자가', X, 0, id === 'peter' ? 5.2 : 7.6, id === 'peter' ? -L + 6 : -L + 4.5, 2.2, 0);
  const PC = new T.Group(), pc = crucifix(true); pc.scale.setScalar(.42); pc.position.y = 2.35; PC.add(pc, mesh(cyl(.035, .035, 1.7, 8), goldM, 0, .95, 0), mesh(cyl(.08, .36, .16, 16), goldM, 0, .08, 0));
  add('cross', '십자가', PC, -2.7, 0, -2.4, .95, 2.3);
  const M = mary(); add('mary', '성모상', M, -5, .22, -L + 11.6, 1.6, 1.8);
  const O = organ(id === 'peter'); O.scale.setScalar(.85); O.rotation.y = -.7; add('organ', '파이프오르간', O, 7.2, .1, -L + 11, 2.2, 2.4);
  const CS = new T.Group(); CS.add(mesh(box(1.8, .9, .8), mat({ color: 0x3a2a22 }), 0, .45, 0));
  add('candle', '봉헌초', CS, 2.6, 0, -1.8, 1.1, 1);
  for (let i = 0; i < 12; i++) candle(1.95 + (i % 6) * .26, .9, -2 + (i > 5 ? .35 : 0), .12 + (i * 7 % 5) * .03);

  return { S, touch, flames, beams, floor, minZ: -L + 12.6, startZ: 2.2, walls: 4.9 };
}

const EYE = 2.25, SHOT = 7.6;      // 사진을 찍은 자리 = 처음 카메라가 서는 자리
function buildPhoto(id) {
  const P = PHOTO[id], S = new T.Scene(), touch = [], flames = [], gain = { value: 1 }, tint = CATHEDRALS[id].tint;
  S.background = new T.Color(0x0a0808);
  const tex = new T.TextureLoader().load(P.src, t => { ph.value = t.image.width / t.image.height; });
  const ph = { value: 1 }; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const m = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { map: { value: tex }, eye: { value: new T.Vector3(0, EYE, SHOT) }, vp: { value: new T.Vector2(...P.vp) }, f: { value: P.f }, asp: ph, gain },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 eye; uniform vec2 vp; uniform float f, asp, gain; varying vec3 w;
      void main(){ vec3 d = w - eye; float z = max(-d.z, .001); vec2 u = vec2(vp.x + f * d.x / z / asp, 1. - vp.y + f * d.y / z);
        vec2 o = max(max(-u, u - 1.), 0.); vec2 k = 1. - abs(mod(u, 2.) - 1.);
        gl_FragColor = vec4(textureGrad(map, k, dFdx(u), dFdy(u)).rgb * gain * (1. - .92 * smoothstep(0., .13, max(o.x, o.y))), 1.);
        #include <colorspace_fragment>
      }` });
  const w = P.w * EYE, h0 = P.spring * EYE, h1 = P.apex * EYE, zn = SHOT - .05, zf = SHOT - P.d * EYE, prof = [[-w, 0], [-w, h0]], n = 20;
  for (let i = 1; i < n; i++) { const t = i / n * 2 - 1; prof.push([t * w, h0 + (h1 - h0) * (P.round ? Math.sqrt(1 - t * t) : (1 - Math.abs(t) ** 1.7) ** .8)]); }
  prof.push([w, h0], [w, 0]);
  const pos = [], ix = []; prof.concat([prof[0]]).forEach(([x, y], i) => { pos.push(x, y, zn, x, y, zf); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  const room = new T.Mesh(g, m); room.frustumCulled = false; S.add(room, mesh(new T.PlaneGeometry(w * 2, h1), m, 0, h1 / 2, zf));
  const floor = mesh(new T.PlaneGeometry(w * 2, zn - zf), new T.MeshBasicMaterial({ visible: false }), 0, 0, (zn + zf) / 2); floor.rotation.x = -Math.PI / 2; S.add(floor);
  S.add(new T.HemisphereLight(0xfff0dc, 0x6b5038, 2)); const sun = new T.DirectionalLight(tint, 1.4); sun.position.set(3, 8, 6); S.add(sun);
  const goldM = mat({ color: 0xd8a640, emissive: 0x3a2600 });
  const add = (key, label, obj, x, z, hit, gy) => {
    if (obj) { obj.position.set(x, 0, z); S.add(obj); }
    const sh = mesh(new T.CircleGeometry(hit, 24), new T.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: .6, depthWrite: false }), x, .02, z); sh.rotation.x = -Math.PI / 2; if (obj) S.add(sh);
    const h = mesh(new T.SphereGeometry(hit, 10, 8), new T.MeshBasicMaterial({ visible: false }), x, gy, z); h.userData = { key, label }; S.add(h);
    const a = glow(0xffe2a0, hit * 2.6, .4); a.position.set(x, gy, z - .3); S.add(a); h.userData.aura = a; touch.push(h);
  };
  const PC = new T.Group(), pc = crucifix(true); pc.scale.setScalar(.42); pc.position.y = 2.35; PC.add(pc, mesh(cyl(.035, .035, 1.7, 8), goldM, 0, .95, 0), mesh(cyl(.08, .36, .16, 16), goldM, 0, .08, 0));
  add('cross', '십자가', PC, -1.95, .4, .95, 2.3);
  add('mary', '성모상', mary(), 2.7, -11, 1.5, 2.2);
  const CS = new T.Group(); CS.add(mesh(cyl(.5, .5, .06, 24), goldM, 0, .92, 0), mesh(cyl(.05, .05, .9, 8), goldM, 0, .45, 0), mesh(cyl(.1, .4, .1, 16), goldM, 0, .05, 0));
  add('candle', '봉헌초', CS, 1.95, .6, .9, 1.1);
  add('organ', '제대', null, 0, zf * .8, 9, 9);
  for (let i = 0; i < 9; i++) { const a = i * .785, R = i < 8 ? .37 : 0, x = 1.95 + Math.cos(a) * R, z = .6 + Math.sin(a) * R, h = .14 + (i * 7 % 5) * .03; S.add(mesh(cyl(.04, .04, h, 8), mat({ color: 0xfff6e0, emissive: 0x665030 }), x, .95 + h / 2, z)); const f = glow(0xffb850, .5); f.position.set(x, 1.03 + h, z); S.add(f); flames.push(f); }
  return { S, touch, flames, beams: [], floor, minZ: -9, startZ: 1.9, walls: 1.5, photo: 1, gain };
}

function buildLobby(imgs) {
  const S = new T.Scene(), touch = [], spin = [];
  S.background = canvasTex(8, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); [['0', '#0b1030'], ['.4', '#2a2f63'], ['.62', '#8a6a95'], ['.76', '#f0b48c'], ['1', '#fbe3bd']].forEach(a => q.addColorStop(+a[0], a[1])); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  S.add(new T.HemisphereLight(0xffe8d0, 0x5a4a78, 2.2)); const d = new T.DirectionalLight(0xffd8a8, 1.6); d.position.set(3, 6, 6); S.add(d);
  const p = new Float32Array(1500); for (let i = 0; i < 500; i++) { p[i * 3] = (rnd() - .5) * 120; p[i * 3 + 1] = 6 + rnd() * 50; p[i * 3 + 2] = -50 - rnd() * 20; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(p, 3)); S.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .35, map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  for (let i = 0; i < 34; i++) { const c = glow(0xffd9c4, 7 + rnd() * 10, .2); c.material.blending = T.NormalBlending; c.position.set((rnd() - .5) * 50, -1.6 - rnd() * 2.2, -4 - rnd() * 24); S.add(c); }
  const floor = mesh(new T.CircleGeometry(9, 64), mat({ map: stone('#cfc4c0', 'rgba(80,60,90,.25)', 4, 4) }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; S.add(floor); S.add(mesh(cyl(9, 7, 1.2, 64), mat({ color: 0x8d7f94 }), 0, -.62, 0));
  Object.keys(CATHEDRALS).forEach((id, i) => {
    const G = new T.Group(), k = i - 1, pointed = id !== 'peter', w = 1.25, sp = pointed ? 2.5 : 3.15;
    const o = archPath(new T.Shape(), w + .3, sp, pointed); o.holes.push(archPath(new T.Path(), w, sp, pointed));
    G.add(new T.Mesh(new T.ExtrudeGeometry(o, { depth: .4, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, curveSegments: 20 }), mat({ color: 0xf1e6d6 })));
    const t = new T.TextureLoader().load(imgs[id]); t.colorSpace = T.SRGBColorSpace;
    const W = windowMesh(w, sp, pointed, t); W.position.z = .1; G.add(W);
    const a = glow(CATHEDRALS[id].tint, 7.5, .4); a.position.set(0, 2.4, -.4); G.add(a);
    G.position.set(k * 3.35, 0, -3.4 + Math.abs(k) * 1.1); G.rotation.y = -k * .42; S.add(G);
    W.userData = { portal: id, aura: a }; touch.push(W);
  });
  return { S, touch, flames: [], beams: [], floor, spin };
}

export function createWorld(canvas, cb) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const cam = new T.PerspectiveCamera(55, 1, .1, 220), clock = { t: performance.now(), elapsedTime: 0, getDelta() { const n = performance.now(), d = (n - this.t) / 1000; this.t = n; this.elapsedTime += Math.min(d, .1); return d; } }, ray = new T.Raycaster(), keys = {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur, mode = 'lobby', av, target = null, onArrive = null, yaw = 0, pitch = 0, reading = false, progress = 0, bless = 0, blessOn = false, blessFx = null, walk = 0, lift = 0, running = true, inset = [0, 0], fov = 50, wide = false, lit = 0;
  const cache = {};

  function setAvatar(i) { const old = av; av = makeAvatar(AVATARS[i] || AVATARS[0]); if (old) { av.position.copy(old.position); av.rotation.copy(old.rotation); old.parent?.remove(old); } cur?.S.add(av); }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; wide = w > h;
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h;
    fov = cam.fov = mode === 'lobby' ? 50 : w < h ? 68 : cur?.photo ? Math.min(46, 2 * Math.atan(.6 * h / w) * 57.3 + 4) : 55; 
    const i = mode !== 'lobby' && reading ? inset : [0, 0];
    if (i[0] || i[1]) cam.setViewOffset(w, h, i[0] / 2, i[1] / 2, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  function go(scene, m) {
    cur = scene; mode = m; cur.S.add(av); target = null; yaw = pitch = 0; bless = 0; blessOn = false; progress = 0;
    if (blessFx) { blessFx.parent?.remove(blessFx); blessFx = null; }
    av.rotation.y = 0; av.position.set(0, 0, m === 'lobby' ? 3.4 : cur.startZ); resize(); place(1);
  }
  const lobby = () => go(cache.lobby ||= buildLobby(cb.images), 'lobby');
  const enter = (id, real = true) => go(real ? cache['p' + id] ||= buildPhoto(id) : cache[id] ||= buildCathedral(id), id);

  function place(k) {
    const p = av.position, want = new T.Vector3(), look = new T.Vector3();
    if (mode === 'lobby') { const d = Math.max(9.4, 5.7 / cam.aspect / Math.tan(.436) - 2); want.set(p.x * .2, 2.7, Math.max(9.2, d)); look.set(p.x * .15, 2.15, -3); }
    else {
      if (cur.photo) yaw = T.MathUtils.clamp(yaw, -.45, .45);
      const a = yaw, d = 5.4; want.set(p.x + Math.sin(a) * d, (cur.photo ? EYE : 3.1) + pitch * 1.4, Math.min(7.6, p.z + Math.cos(a) * d));
      want.x = T.MathUtils.clamp(want.x, -5.1, 5.1);
      look.set(p.x - Math.sin(a) * 10, (cur.photo ? (wide ? EYE + .35 : 3.4) : 3.1) - pitch * 7 + lift * 2.4, p.z - Math.cos(a) * 10);
    }
    cam.position.lerp(want, k); place.l = place.l && k < 1 ? place.l.lerp(look, k) : look; cam.lookAt(place.l);
  }

  // 강복: 제대 위에서 내려오는 빛
  function startBless() {
    blessOn = true; if (blessFx) return; blessFx = new T.Group();
    for (let i = 0; i < 11; i++) {
      const b = new T.Mesh(new T.PlaneGeometry(1.5 + i % 3, 22).translate(0, -11, 0), new T.MeshBasicMaterial({ map: beamTex, color: i % 2 ? 0xffe6a8 : 0xfff8e6, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, side: T.DoubleSide, fog: false }));
      b.position.y = 17; b.rotation.z = (i - 5) * .105; b.userData.o = .2 + (i % 3) * .07; blessFx.add(b);
    }
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * 11; p[i * 3 + 1] = Math.random() * 13; p[i * 3 + 2] = (Math.random() - .3) * 9; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    blessFx.add(blessFx.userData.dust = new T.Points(g, new T.PointsMaterial({ map: glowTex, color: 0xffe9b0, size: .24, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })));
    const o = glow(0xfff0c0, 15, 0); o.position.y = 10; blessFx.add(blessFx.userData.orb = o); cur.S.add(blessFx);
  }

  function walkTo(x, z, done) { target = new T.Vector3(x, 0, z); onArrive = done || null; }
  function tap(e) {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const hit = ray.intersectObjects(cur.touch)[0];
    if (hit) { const u = hit.object.userData; if (u.portal) return portal(u.portal); cb.onTouch(u.key, u.label); if (!reading) { const q = hit.object.position; walkTo(T.MathUtils.clamp(q.x, -1, 1), T.MathUtils.clamp(q.z + 5, cur.minZ, cur.startZ)); } return; }
    if (reading) return;
    const f = ray.intersectObject(cur.floor)[0]; if (f) walkTo(f.point.x, f.point.z);
  }
  function portal(id) { const i = Object.keys(CATHEDRALS).indexOf(id) - 1; walkTo(i * 2.7, -1.7 + Math.abs(i) * .9, () => cb.onPortal(id)); }

  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch, m: 0 }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m = Math.max(drag.m, Math.hypot(dx, dy)); if (mode !== 'lobby' && drag.m > 8) { yaw = drag.yaw + dx * .005; pitch = T.MathUtils.clamp(drag.pitch - dy * .003, -.9, .5); } });
  addEventListener('pointerup', e => { if (drag && drag.m <= 8 && e.target === canvas) tap(e); drag = null; });
  addEventListener('pointercancel', () => drag = null);
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]');
  addEventListener('keydown', e => { if (mode === 'lobby' || typing(e)) return; keys[e.code] = 1; if (/^Arrow/.test(e.code) && !reading) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });

  function frame() {
    if (!running) return; requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, p = av.position; let mv = 0;
    if (mode !== 'lobby' && !reading) {
      const f = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0), r = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
      if (f || r) { target = null; yaw -= r * dt * 1.3; p.x -= Math.sin(yaw) * f * dt * 4; p.z -= Math.cos(yaw) * f * dt * 4; av.rotation.y = yaw + (f < 0 ? Math.PI : 0); mv = Math.abs(f); }
    }
    if (reading && !target) {               // 말씀을 읽어 갈수록 제대에 가까워진다
      const z = T.MathUtils.lerp(cur.startZ - (cur.photo ? 0 : 5), cur.minZ, progress), g = z - p.z; yaw *= 1 - dt; pitch *= 1 - dt;
      if (Math.abs(g) > .05) { const s = T.MathUtils.clamp(g * .6, -5, 5); p.z += s * dt; mv = Math.min(1, Math.abs(s) / 1.5); av.rotation.y = g < 0 ? 0 : av.rotation.y; } p.x *= 1 - dt; av.rotation.y *= 1 - Math.min(1, dt * 2);
    }
    if (target) {
      const dx = target.x - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz), st = Math.min(d, dt * (mode === 'lobby' ? 5 : Math.max(4.5, d * .7)));
      if (d < .12) { target = null; const f = onArrive; onArrive = null; f?.(); } else { p.x += dx / d * st; p.z += dz / d * st; const a = Math.atan2(-dx, -dz); av.rotation.y += Math.atan2(Math.sin(a - av.rotation.y), Math.cos(a - av.rotation.y)) * Math.min(1, dt * 9); mv = 1; }
    }
    if (mode !== 'lobby') { p.x = T.MathUtils.clamp(p.x, -cur.walls, cur.walls); p.z = T.MathUtils.clamp(p.z, cur.minZ, cur.startZ); }
    walk += dt * 9 * mv; if (!still) { p.y = Math.abs(Math.sin(walk)) * .05 * mv; av.rotation.z = Math.sin(walk) * .025 * mv; }
    bless += ((blessOn ? 1 : 0) - bless) * dt * .55;
    if (blessFx) {
      blessFx.position.set(p.x, 0, p.z - 3.2);
      for (const b of blessFx.children) if (b.userData.o) b.material.opacity = b.userData.o * bless * (still ? 1 : .8 + .2 * Math.sin(t * .8 + b.rotation.z * 30));
      const d = blessFx.userData.dust; d.material.opacity = bless; blessFx.userData.orb.material.opacity = bless * (cur.photo ? .6 : .95);
      if (!still) { const a = d.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (.35 + (i % 7) * .08); if (y < 0) y = 13; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * .12); } a.needsUpdate = true; }
    }
    R.toneMappingExposure = 1.05 + bless * .2; if (cur.gain) cur.gain.value = 1 - bless * .3;
    lift += (bless * 1.2 - lift) * dt * 1.2;
    if (!still) { cur.flames.forEach((f, i) => f.scale.setScalar(.45 + Math.sin(t * 9 + i * 2.1) * .06 + Math.sin(t * 23 + i) * .04)); cur.beams.forEach((b, i) => b.material.opacity = .17 + Math.sin(t * .5 + i) * .05); }
    cur.touch.forEach((h, i) => h.userData.aura.material.opacity = .32 + (still ? 0 : Math.sin(t * 1.6 + i) * .14));
    if (cur.photo) { const k = fov * (1 - .3 * T.MathUtils.clamp((cur.startZ - p.z) / (cur.startZ - cur.minZ), 0, 1)); cam.fov += (k - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix(); }   // 다가갈수록 제대로 시선이 모인다
    place(1 - Math.exp(-dt * 3.2)); R.render(cur.S, cam);
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => { const v = !document.hidden; if (v && !running) { running = true; clock.getDelta(); frame(); } else if (!v) running = false; });
  setAvatar(cb.avatar || 0); lobby(); frame();
  return {
    lobby, enter, portal, setAvatar, setProgress: v => { progress = v; }, setReading: (v, r = 0, b = 0) => { reading = v; inset = [r, b]; if (v) target = null; resize(); }, bless: startBless, unbless: () => { blessOn = false; },
    light: () => { const n = lit++, a = n * 2.4, R = .16 + (n % 3) * .06, C = cur.photo ? [1.95, .95, .6] : [2.6, .9, -1.35], x = C[0] + Math.cos(a) * R, z = C[2] + Math.sin(a) * R; cur.S.add(mesh(cyl(.045, .045, .3, 8), mat({ color: 0xffe9e0, emissive: 0x7a4030 }), x, C[1] + .15, z)); const f = glow(0xffa040, .6); f.position.set(x, C[1] + .4, z); cur.S.add(f); cur.flames.push(f); },
    debug: { cam, R, get av() { return av; }, get cur() { return cur; } },
  };
}
