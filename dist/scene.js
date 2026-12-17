import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { GLTFExporter } from './lib/GLTFExporter.js';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, mergeGeometries } from './lib/extras.js';
const LAT_B = true; // laterales 5 × 3 horizontales

// Conferencias · Estadio Bicentenario La Granja de Curicó · escenario detrás del arco norte, público hacia el sur · Sonido Mallao
// Todas las rutas de imágenes en un solo lugar (build-offline.cjs las incrusta como data URL)
const ASSETS = { glitch: './assets/pack/glitch.webp', logoMallao: './assets/pack/logo-mallao.png', logoMallaoW: './assets/pack/logo-mallao-blanco.png' };

// ───────────────────────── Escena, render y post-proceso ─────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color('#02040b');
scene.fog = new THREE.Fog('#070b18', 220, 760);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .1, 2200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .06; controls.target.set(0, 6, 0);
controls.maxPolarAngle = Math.PI * .495; controls.minDistance = 4; controls.maxDistance = 460; controls.autoRotateSpeed = .55;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .6, .45, .9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const root = new THREE.Group(); root.name = 'ESTADIO_LA_GRANJA_ESCENARIO'; scene.add(root);
const groups = { deck: new THREE.Group(), structure: new THREE.Group(), fabric: new THREE.Group(), led: new THREE.Group(), scenic: new THREE.Group(), audio: new THREE.Group(), lights: new THREE.Group(), fx: new THREE.Group(), crowd: new THREE.Group(), environment: new THREE.Group() };
for (const [k, g] of Object.entries(groups)) { g.name = k.toUpperCase(); root.add(g); }
const interactive = []; // objetos clicables (llevan userData.info)
const info = (obj, title, detail) => { obj.userData.info = { title, detail }; interactive.push(obj); return obj; };
const fmt = v => String(+(+v).toFixed(2)).replace('.', ',');

const material = (color, metalness = 0, roughness = .6, emissive = '#000000', emissiveIntensity = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity });
const glow = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const M = {
  black: material('#05080d', .5, .35), body: material('#15191f', .55, .4), steel: material('#6b7884', .92, .25), deck: material('#10151d', .3, .82),
  plat: material('#3a4048', .6, .5), skirt: material('#020305', 0, .95), display: glow('#3fa9ff', 1.2),
  red: material('#b3342b', .4, .5), white: material('#e9e6de', .1, .6), concrete: material('#9d998f', .02, .95), seatR: material('#b8433a', .1, .7), seatW: material('#d9d4ca', .1, .7),
  roof: material('#5d646b', .6, .5), tank: material('#e6e8e8', .3, .5), leaf: new THREE.MeshStandardMaterial({ color: '#23462a', roughness: .9, flatShading: true }), leaf2: new THREE.MeshStandardMaterial({ color: '#2f5a2c', roughness: .9, flatShading: true }), trunk: material('#3a2a1c', .05, .9)
};
function box(g, n, p, s, m = M.black) { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.name = n; o.position.set(...p); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
function rod(g, a, b, r = .035, m = M.steel, radial = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), v = B.clone().sub(A), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), radial), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); o.castShadow = true; g.add(o); return o; }
// Une todas las mallas de un grupo en una por material (mucho más liviano para el celular)
function bake(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), byMat = new Map(), rm = [], m4 = new THREE.Matrix4();
  g.traverse(o => { if (!o.isMesh || o.userData.keep) return; const geo = o.geometry.clone().applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(geo.index ? geo.toNonIndexed() : geo); rm.push(o); });
  rm.forEach(o => o.parent.remove(o));
  for (const [m, list] of byMat) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); list.forEach(x => x.dispose()); }
  return g;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ───────────────────────── Medidas base (todo en metros, escala real) ─────────────────────────
// Módulo Layher 2,57 × 2,57 m. Escenario 15,42 × 12,85 m (6 × 5 módulos) a 10 m:
// piso en 3 niveles hacia atrás: cuerpo 1 a 1,5 m · cuerpos 2 y 3 a 2,0 m · cuerpos 4 y 5 a 2,5 m.
// Layher en corchete: 3 torres frontales por lado (Torre 1 = esquina del corchete), columnas laterales hacia atrás y fila de 6 torres de contra.
const LAYHER = 2.57, H = 10, DECK = 1.5;            // altura estructura 10 m · cuerpo 1 (frente) a 1,5 m
const VIS = 1; // escala real (en un estadio importan las distancias)
const SW = 6 * LAYHER, SD = 5 * LAYHER;             // piso 15,42 × 12,85 (6 × 5 cuerpos)
const XS = SW / 2, X1 = XS + LAYHER, X2 = X1 + LAYHER, X3 = X2 + LAYHER;
const ZF = SD / 2, ZB = -SD / 2, BACK_D = LAYHER;   // frente, fondo y profundidad de las torres traseras
const D2 = 2.0, D3 = 2.5, Z12 = ZF - LAYHER, Z23 = ZF - 3 * LAYHER; // cuerpos 2-3 a 1,5 m · cuerpos 4-5 a 2,0 m
const SN_H = D3 - DECK, SN_Z = Z23;                 // nivel trasero (cuerpos 4 y 5) = 'sobrenivel' para batería, teclados y luces de piso
// truss 30×30 en cascada bajo las ménsulas del Layher de 10 m: frontal arriba, cenital al medio, contra (pantalla central) abajo
const TRY = { frontal: 9.15, cenital: 8.75, contra: 8.05 };
const TY = TRY.frontal;
const PA_DX = .4;                                    // line array ~0,4 m por fuera del pilar interior de la Torre 1
const LAT_B0 = true;
const SIDE_W0 = 5, SIDE_H0 = 3;                      // pantallas laterales 5 × 3 m
const SIDE_X0 = X2;                                  // lateral centrada en la cara de las Torres 2 y 3 (5,14 m)
const OUT_DX = .4, OUT_X0 = X3 + OUT_DX + .31;     // outfill por fuera de la Torre 3
const FRONT_HALF = Math.ceil((OUT_X0 + .6) * 2) / 2; // truss frontal continuo de punta a punta
const T_OUT_X = X3;                                  // tecle exterior: pilar exterior de la Torre 3
const T_FRONT = ZF + .75, T_TOP = ZF - LAYHER - 1.3, T_BACK = ZB + .5;
const SCR_W = 12, SCR_H = 5;                         // pantalla central 12 × 5 m
const ST_Z = T_BACK;                                 // pantalla central colgada del truss de contra
const ST_Y = TRY.contra;
const SC_Y = ST_Y - .25 - SCR_H / 2;                 // centro de la pantalla central

// Tela negra (aforado)
const fabricTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const q = c.getContext('2d'); for (let x = 0; x < 256; x++) { const v = 10 + Math.round(6 * Math.sin(x * .35) + 3 * Math.sin(x * 1.7)); q.fillStyle = `rgb(${v},${v},${v + 1})`; q.fillRect(x, 0, 1, 64); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const fabricMat = new THREE.MeshStandardMaterial({ map: fabricTex, color: '#ffffff', roughness: .97, metalness: 0 });
function fabric(n, p, sz, rep = 1) { const m = fabricMat.clone(); m.map = fabricTex.clone(); m.map.needsUpdate = true; m.map.repeat.set(rep, 1); const o = new THREE.Mesh(new THREE.BoxGeometry(...sz), m); o.name = 'Tela negra · ' + n; o.position.set(...p); o.castShadow = o.receiveShadow = true; groups.fabric.add(o); return o; }

// ───────────────────────── Texturas ─────────────────────────
const loader = new THREE.TextureLoader();
const tex = {}, clones = {}; for (const [k, v] of Object.entries(ASSETS)) { clones[k] = []; tex[k] = loader.load(v, () => clones[k].forEach(c => c.needsUpdate = true)); tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 8; }
const cloneOf = k => { const t = new THREE.Texture(); t.source = tex[k].source; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; clones[k].push(t); if (tex[k].image && tex[k].image.width) t.needsUpdate = true; return t; };
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

// ───────────────────────── Cielo (noche en Curicó) ─────────────────────────
function skyTexture() { // cielo de noche: azul profundo, estrellas, luna y un leve resplandor de la ciudad en el horizonte
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const q = c.getContext('2d');
  const g = q.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#01020a'); g.addColorStop(.3, '#040a1c'); g.addColorStop(.44, '#0b1530'); g.addColorStop(.5, '#1a2342'); g.addColorStop(.53, '#0c1122'); g.addColorStop(.6, '#05070e'); g.addColorStop(1, '#020306');
  q.fillStyle = g; q.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 1400; i++) { const y = Math.pow(rnd(), 1.4) * 480, a = (.25 + rnd() * .75) * (1 - y / 560), r = rnd() < .96 ? 1.1 : 2.2; q.fillStyle = `rgba(${220 + rnd() * 35 | 0},${225 + rnd() * 30 | 0},255,${a})`; q.fillRect(rnd() * 2048, y, r, r); }
  for (let i = 0; i < 90; i++) { const y = 470 + rnd() * 70, x = rnd() * 2048, w = 80 + rnd() * 260, rg = q.createRadialGradient(x, y, 0, x, y, w); rg.addColorStop(0, `rgba(60,70,120,${.05 + rnd() * .06})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); q.save(); q.translate(x, y); q.scale(1, .22); q.translate(-x, -y); q.fillStyle = rg; q.fillRect(x - w, y - w, 2 * w, 2 * w); q.restore(); }
  const mx = 1380, my = 190, mg = q.createRadialGradient(mx, my, 0, mx, my, 120); mg.addColorStop(0, 'rgba(210,225,255,.35)'); mg.addColorStop(1, 'rgba(210,225,255,0)'); q.fillStyle = mg; q.fillRect(mx - 120, my - 120, 240, 240);
  q.fillStyle = '#eef3ff'; q.beginPath(); q.arc(mx, my, 20, 0, 7); q.fill(); q.fillStyle = 'rgba(160,175,205,.35)'; q.beginPath(); q.arc(mx - 6, my + 4, 6, 0, 7); q.arc(mx + 7, my - 6, 4, 0, 7); q.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
sky.name = 'Cielo nocturno'; sky.rotation.y = Math.PI * .8; groups.environment.add(sky);
const ground = new THREE.Mesh(new THREE.CircleGeometry(800, 64), material('#141a12', .02, .98)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.06; ground.receiveShadow = true; groups.environment.add(ground);

// ───────────────────────── Estadio Bicentenario La Granja (Curicó) · referencial ─────────────────────────
// Cancha 105 × 68 con pista atlética de 8 carriles (400 m) y graderías continuas en óvalo bajo techo perimetral.
// Escenario detrás del arco norte (frente a 1,5 m de la línea de gol) · público hacia el sur · +x = oriente (Andes) · −x = poniente (Marquesina)
const FIELD = { w: 68, l: 105 };
const GOAL_Z = ZF + 1.5, STAD = { zc: GOAL_Z + FIELD.l / 2, a: 42.195, r0: 36.5, r1: 46.26 };
const ST_X0 = STAD.r1 + 2.4, ROWS = 24, ROW_D = .82, ROW_H = .44, ST_FRONT_H = 1.3, ST_R1 = ST_X0 + ROWS * ROW_D;
function ovalShape(r, hole) { // óvalo de pista: rectas a lo largo de z y semicírculos en los extremos (forma en x, y = z del mundo)
  const s = hole ? new THREE.Path() : new THREE.Shape(), a = STAD.a, c = STAD.zc;
  s.moveTo(r, c - a); s.lineTo(r, c + a); s.absarc(0, c + a, r, 0, Math.PI, false); s.lineTo(-r, c - a); s.absarc(0, c - a, r, Math.PI, 2 * Math.PI, false); return s;
}
const ovalLen = r => 4 * STAD.a + 2 * Math.PI * r;
function ovalRing(r0, r1, y0, h, mat, name) { // anillo ovalado sólido de y0 a y0 + h
  const sh = ovalShape(r1); if (r0 > 0) sh.holes.push(ovalShape(r0, true));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 40 }); g.rotateX(Math.PI / 2); g.translate(0, y0 + h, 0);
  const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; m.castShadow = h > .5; return m;
}
function fieldTexture() {
  const S = 16, c = document.createElement('canvas'); c.width = FIELD.w * S; c.height = FIELD.l * S; const q = c.getContext('2d');
  for (let i = 0; i < FIELD.l / 5; i++) { q.fillStyle = i % 2 ? '#3b7f2e' : '#347228'; q.fillRect(0, i * 5 * S, c.width, 5 * S); }
  for (let i = 0; i < 9000; i++) { q.fillStyle = `rgba(${rnd() < .5 ? '20,40,10' : '120,160,60'},${.08 + rnd() * .1})`; q.fillRect(rnd() * c.width, rnd() * c.height, 2, 2); }
  q.strokeStyle = 'rgba(245,245,235,.92)'; q.lineWidth = 2; const X = x => (x + FIELD.w / 2) * S, Y = z => z * S;
  const rect = (x1, z1, x2, z2) => q.strokeRect(X(x1), Y(z1), X(x2) - X(x1), Y(z2) - Y(z1));
  const L = FIELD.l, hw = FIELD.w / 2 - .3;
  rect(-hw, .3, hw, L - .3);
  q.beginPath(); q.moveTo(X(-hw), Y(L / 2)); q.lineTo(X(hw), Y(L / 2)); q.stroke();
  q.beginPath(); q.arc(X(0), Y(L / 2), 9.15 * S, 0, Math.PI * 2); q.stroke();
  for (const [z0, dir] of [[.3, 1], [L - .3, -1]]) {
    rect(-20.16, z0, 20.16, z0 + dir * 16.5); rect(-9.16, z0, 9.16, z0 + dir * 5.5);
    const spot = z0 + dir * 11; q.fillStyle = '#fff'; q.beginPath(); q.arc(X(0), Y(spot), 3, 0, 7); q.fill();
    const a = Math.acos(5.5 / 9.15); q.beginPath(); q.arc(X(0), Y(spot), 9.15 * S, dir > 0 ? Math.PI / 2 - a : -Math.PI / 2 - a, dir > 0 ? Math.PI / 2 + a : -Math.PI / 2 + a); q.stroke();
  }
  q.fillStyle = '#fff'; q.beginPath(); q.arc(X(0), Y(L / 2), 3, 0, 7); q.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
{
  const env = groups.environment;
  env.add(ovalRing(0, STAD.r0, -.05, .03, material('#2c5a22', 0, .95), 'Pasto interior'));
  const track = ovalRing(STAD.r0, STAD.r1, -.05, .04, material('#a4442f', 0, .9), 'Pista atlética'); env.add(track); info(track, 'Pista atlética', '8 carriles · 400 m · rodea la cancha');
  { const lm = new THREE.LineBasicMaterial({ color: '#f1e9e0', transparent: true, opacity: .55 });
    for (let i = 0; i <= 8; i++) { const r = STAD.r0 + .05 + i * 1.22, pts = ovalShape(r).getSpacedPoints(160).map(p => new THREE.Vector3(p.x, .005, p.y)); env.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lm)); } }
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.w, FIELD.l), new THREE.MeshStandardMaterial({ map: fieldTexture(), roughness: .95 })); pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, -.005, STAD.zc); pitch.receiveShadow = true; pitch.name = 'Cancha'; env.add(pitch);
  info(pitch, 'Cancha · Estadio La Granja', 'Cancha 105 × 68 m · escenario detrás del arco norte · 600 personas en cancha frente al escenario');
  // Arco sur (el del norte se retira para el montaje)
  { const g = new THREE.Group(), zf = STAD.zc + FIELD.l / 2 - .3; for (const x of [-3.66, 3.66]) rod(g, [x, 0, zf], [x, 2.44, zf], .06, M.white); rod(g, [-3.66, 2.44, zf], [3.66, 2.44, zf], .06, M.white); for (const x of [-3.66, 3.66]) rod(g, [x, 2.44, zf], [x, 0, zf + 2], .03, M.white); env.add(bake(g)); }
  // Foso y baranda entre la pista y las graderías
  env.add(ovalRing(STAD.r1, ST_X0 - .25, -.05, .05, material('#8f8b84', .02, .95), 'Pasillo perimetral'));
  { const g = new THREE.Group(), r = ST_X0 - .5, pts = ovalShape(r).getSpacedPoints(220);
    pts.forEach((p, i) => { if (i % 2 === 0) rod(g, [p.x, 0, p.y], [p.x, 1.1, p.y], .03, M.white, 5); }); for (let i = 0; i < pts.length; i++) { const p = pts[i], q2 = pts[(i + 1) % pts.length]; rod(g, [p.x, 1.1, p.y], [q2.x, 1.1, q2.y], .028, M.white, 5); }
    env.add(bake(g)); }
  // Graderías continuas (asientos rojos con sectores grises) · muro de arranque · contrahuella
  { const red = material('#b23a33', .1, .65), gray = material('#c9c6bf', .1, .7);
    env.add(ovalRing(ST_X0 - .25, ST_X0, 0, ST_FRONT_H + .25, M.concrete, 'Muro de arranque'));
    for (let i = 0; i < ROWS; i++) { const r = ST_X0 + i * ROW_D, h = ST_FRONT_H + i * ROW_H; env.add(ovalRing(r, r + ROW_D, 0, h, i === 11 ? M.concrete : (i % 5 === 3 || i > 18 ? gray : red), 'Grada')); }
    env.add(ovalRing(ST_R1, ST_R1 + 3, 0, ST_FRONT_H + ROWS * ROW_H, M.concrete, 'Pasillo superior'));
    const st = ovalRing(ST_R1 + 3, ST_R1 + 3.4, 0, 17, material('#d6d8da', .2, .6), 'Fachada'); env.add(st);
    info(st, 'Graderías · Estadio La Granja', 'Óvalo continuo de graderías bajo techo: tribuna Andes (oriente), Marquesina (poniente) y curvas · abiertas desde los córners norte hacia el sur · curva norte cerrada (detrás del escenario)');
    const roof = ovalRing(ST_X0 + 7, ST_R1 + 3.6, 17, .35, material('#55595e', .5, .5), 'Techo perimetral'); env.add(roof); info(roof, 'Techo perimetral', 'Techo de las graderías · ≈ 17 m');
    const g = new THREE.Group(); for (const p of ovalShape(ST_R1 + 3.2).getSpacedPoints(60)) { const c = new THREE.Vector3(p.x, 0, p.y - STAD.zc), k = c.clone().setY(0).normalize(); rod(g, [p.x, 17, p.y], [p.x - k.x * (ST_R1 - ST_X0 - 4), 17.6, p.y - k.z * (ST_R1 - ST_X0 - 4)], .06, M.roof, 6); } env.add(bake(g)); }
  // Torres de iluminación (4) detrás de las graderías
  const flood = glow('#fff2d6', 1.25);
  for (const s of [-1, 1]) for (const zz of [-1, 1]) {
    const g = new THREE.Group(), r = ST_R1 + 8, ang = Math.atan2(zz * 52, s * r); g.position.set(s * (r * .78), 0, STAD.zc + zz * (STAD.a + r * .55)); env.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .7, 38, 10), M.roof); pole.position.y = 19; g.add(pole);
    const head = new THREE.Group(); head.position.y = 38.6; g.add(head);
    head.rotation.set(0, Math.atan2(-g.position.x, STAD.zc - g.position.z), 0); head.rotateX(.45);
    box(head, 'Marco', [0, 0, -.15], [6, 3.6, .25], M.roof); for (let rr2 = 0; rr2 < 3; rr2++) for (let c = 0; c < 6; c++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), flood); l.position.set(-2.4 + c * .96, -1.1 + rr2 * 1.1, .01); head.add(l); }
    info(g, 'Torre de iluminación del estadio', '≈ 38 m'); }
  // Arboleda alrededor
  { const round = ovalShape(ST_R1 + 16).getSpacedPoints(90).map(p => [p.x + (rnd() - .5) * 6, p.y + (rnd() - .5) * 6, 5 + rnd() * 3]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), ball = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(.15, .22, 1, 5).translate(0, .5, 0);
    const iR = new THREE.InstancedMesh(ball, M.leaf2, round.length), iT = new THREE.InstancedMesh(trunk, M.trunk, round.length);
    round.forEach(([x, z, r], i) => { iR.setMatrixAt(i, m4.compose(v.set(x, r * 1.3, z), q, new THREE.Vector3(r, r * .85, r))); iT.setMatrixAt(i, m4.compose(v.set(x, 0, z), q, new THREE.Vector3(1.4, r * .8, 1.4))); });
    for (const o of [iR, iT]) env.add(o); }
}

// ───────────────────────── Escenario Layher 6 × 5 cuerpos en 3 niveles ─────────────────────────
[[DECK, Z12, ZF, 'Cuerpo 1', 'frente'], [D2, Z23, Z12, 'Cuerpos 2 y 3', 'medio'], [D3, ZB, Z23, 'Cuerpos 4 y 5', 'fondo']].forEach(([h, z0, z1, n, w]) => {
  info(box(groups.deck, 'Escenario · ' + n, [0, h / 2, (z0 + z1) / 2], [SW, h, z1 - z0], M.deck), `Escenario Layher · ${n} (${w})`, `${fmt(SW)} × ${fmt(z1 - z0)} m · piso a ${fmt(h)} m · escenario total 15,42 × 12,85 m (6 × 5 cuerpos de 2,57 m) en 3 niveles: 1,5 / 2,0 / 2,5 m · detrás del arco norte`);
  box(groups.deck, 'Faldón ' + n, [0, h / 2, z1 + .015], [SW, h, .02], M.skirt); });
{ const g = new THREE.Group(); for (let x = -13; x <= 13.01; x += 1.3) box(g, 'Valla pit', [x, .55, ZF + 2.5], [.05, 1.1, .07], M.steel); rod(g, [-13.3, .95, ZF + 2.5], [13.3, .95, ZF + 2.5], .045); groups.deck.add(bake(g)); info(g, 'Valla de contención', 'Pit frente al escenario · 26,6 m'); }

// ───────────────────────── Estructura Layher ─────────────────────────
function layher(cx, cz, nx, nz, h, label, detail, bx = LAYHER, bz = LAYHER) {
  const W = nx * bx, D = nz * bz, g = new THREE.Group(); g.name = label; g.position.set(cx, 0, cz); groups.structure.add(g);
  const xs = Array.from({ length: nx + 1 }, (_, i) => -W / 2 + i * bx), zs = Array.from({ length: nz + 1 }, (_, i) => -D / 2 + i * bz);
  for (const x of xs) for (const z of zs) rod(g, [x, 0, z], [x, h, z], .048);
  const levels = []; for (let y = 0; y < h - .3; y += 2) levels.push(y); levels.push(h);
  levels.forEach((y, k) => {
    for (const z of zs) rod(g, [-W / 2, y, z], [W / 2, y, z], .038); for (const x of xs) rod(g, [x, y, -D / 2], [x, y, D / 2], .038);
    const y2 = levels[k + 1]; if (y2 === undefined) return; const f = k % 2;
    for (let i = 0; i < nx; i++) for (const z of [-D / 2, D / 2]) rod(g, [f ? xs[i] : xs[i + 1], y, z], [f ? xs[i + 1] : xs[i], y2, z], .026);
    for (let j = 0; j < nz; j++) for (const x of [-W / 2, W / 2]) rod(g, [x, y, f ? zs[j] : zs[j + 1]], [x, y2, f ? zs[j + 1] : zs[j]], .026);
  });
  box(g, 'Plataforma', [0, h + .03, 0], [W, .06, D], M.plat);
  bake(g); if (!layher.noFab) fabric(label, [cx, (h + .1) / 2, cz], [W + .16, h + .1, D + .16], Math.max(2, Math.round(W * 1.2)));
  return info(g, label, detail);
}
for (const s of [-1, 1]) {
  const sd = s < 0 ? 'izquierda' : 'derecha';
  layher(s * (XS + LAYHER / 2), ZF - LAYHER / 2, 1, 1, H, `Torre 1 ${sd} · PA`, 'Torre frontal Layher 2,57 × 2,57 m · 10 m · junto al escenario · line array principal colgado al frente');
  layher(s * (X1 + LAYHER / 2), ZF - LAYHER / 2, 1, 1, H, `Torre 2 ${sd}`, 'Torre frontal Layher 2,57 × 2,57 m · 10 m · tecle en el pilar exterior: sostiene la pantalla lateral 5 × 3');
  layher(s * (X2 + LAYHER / 2), ZF - LAYHER / 2, 1, 1, H, `Torre 3 ${sd} · exterior`, 'Torre frontal Layher 2,57 × 2,57 m · 10 m · exterior · outfill colgado al frente');
  // corchete: columna lateral de torres desde la Torre 1 hacia atrás hasta la esquina trasera
  layher(s * (XS + LAYHER / 2), ZF - 3.5 * LAYHER, 1, 5, H, `Corchete lateral ${sd}`, 'Layher 2,57 × 12,85 m · 5 torres por el costado del escenario, desde la Torre 1 hasta la esquina trasera · 10 m · aforado');
}
// 6 torres traseras de contra, detrás del piso: cierran el fondo, sostienen la pantalla central y la viga del truss de contra
for (let i = 0; i < 6; i++) layher(-SW / 2 + LAYHER * (i + .5), ZB - LAYHER / 2, 1, 1, H, `Torre trasera ${i + 1}`, 'Torre de contra Layher 2,57 × 2,57 m · 10 m · aforada · detrás del escenario');

// Rigging: ménsula en voladizo desde el Layher → tecle colgado en la punta → cadena → truss
const hoistMat = material('#3a4a5e', .5, .4), chainMat = material('#9aa3ad', .9, .3);
function bracket(x, faceZ, topY, ty, tz, g = groups.structure, note = 'Colgado de la ménsula en las torres traseras · sostiene el truss 30×30 de la pantalla central') { // ménsula hacia adelante desde la cara de una torre
  box(g, 'Ménsula placa', [x, topY - 1, faceZ + .02], [.22, 2, .04], M.steel); // ménsula Layher: brazo arriba + diagonal que baja 2 m por la cara de la torre
  for (const dx of [-.06, .06]) rod(g, [x + dx, topY, faceZ], [x + dx, topY, tz + .1], .03);
  rod(g, [x, topY - 2, faceZ], [x, topY - .02, tz], .026);
  rod(g, [x, topY - .02, tz], [x, topY - .2, tz], .012, chainMat, 6); // grillete + eslinga
  const hb = box(g, 'Tecle', [x, topY - .37, tz], [.24, .34, .24], hoistMat); info(hb, 'Tecle manual de cadena 1 t', note);
  const top = topY - .55, bot = ty + .15; if (top > bot) rod(g, [x, top, tz], [x, bot, tz], .012, chainMat, 6);
}
function bracket45(s, ty, tz, g = groups.structure) { // ménsula a 45° desde el pilar trasero interior de la Torre 1, apuntando al centro y hacia atrás
  const px = s * XS, pz = ZF - LAYHER, d = pz - tz, hx = px - s * d, top = H;
  box(g, 'Ménsula placa', [px, top - 1, pz], [.06, 2, .06], M.steel);
  for (const dy of [0, -.12]) rod(g, [px, top + dy, pz], [hx, top + dy, tz], .03);
  rod(g, [px, top - 2, pz], [hx, top - .02, tz], .026);
  rod(g, [hx, top - .02, tz], [hx, top - .2, tz], .012, chainMat, 6);
  const hb = box(g, 'Tecle', [hx, top - .37, tz], [.24, .34, .24], hoistMat); info(hb, 'Tecle manual de cadena 1 t', `Ménsula a 45° desde el pilar trasero interior de la Torre 1 ${s < 0 ? 'izq' : 'der'} · brazo ${fmt(Math.SQRT2 * d)} m · sostiene el truss cenital`);
  rod(g, [hx, top - .55, tz], [hx, ty + .15, tz], .012, chainMat, 6);
}
function rectTruss(x1, x2, y, z, hy, hz, label, detail) {
  const g = new THREE.Group(); g.name = label; groups.structure.add(g);
  for (const dy of [-hy, hy]) for (const dz of [-hz, hz]) rod(g, [x1, y + dy, z + dz], [x2, y + dy, z + dz], .03);
  const st = .55; for (let x = x1; x < x2 - .01; x += st) { const nx = Math.min(x + st, x2);
    for (const zz of [-hz, hz]) { rod(g, [x, y - hy, z + zz], [nx, y + hy, z + zz], .017); rod(g, [x, y + hy, z + zz], [nx, y - hy, z + zz], .017); }
    for (const yy of [-hy, hy]) rod(g, [x, y + yy, z - hz], [nx, y + yy, z + hz], .015); }
  return info(bake(g), label, detail);
}
// 3 líneas de truss 30×30: frontal (4 ménsulas en Torre 1 y 2) · cenital (2 ménsulas a 45° desde el pilar trasero de Torre 1) · contra (2 ménsulas en las torres traseras)
const TRUSS_ROWS = [['frontal', T_FRONT], ['cenital', T_TOP], ['contra', T_BACK]];
for (const [n, z] of TRUSS_ROWS) { const TY = TRY[n];
  if (n === 'frontal') { // puente continuo delante de las torres, 4 tecles en pilares
    rectTruss(-FRONT_HALF, FRONT_HALF, TY, z, .15, .15, `Truss 30×30 · frontal (puente ${fmt(2 * FRONT_HALF)} m)`, `Truss 30 × 30 · ${fmt(2 * FRONT_HALF)} m · puente continuo delante de las torres · 4 tecles en pilares: delantero interior de cada Torre 1 (junto al line array) y delantero exterior de cada Torre 2 · vano central ${fmt(2 * XS)} m · voladizo ${fmt(FRONT_HALF - T_OUT_X)} m · sostiene PA, COB, blinders, pantallas laterales, paletas y outfill`);
    for (const s of [-1, 1]) bracket(s * XS, ZF, H, TY, z, groups.structure, 'Tecle 1 t · ménsula en el pilar delantero interior de la Torre 1, justo sobre el line array principal');
    for (const s of [-1, 1]) bracket(s * T_OUT_X, ZF, H, TY, z, groups.structure, `Tecle 1 t · ménsula en el pilar delantero exterior de la Torre 2 · sostiene la pantalla lateral 5 × 3 y el outfill · voladizo ${fmt(FRONT_HALF - T_OUT_X)} m`);
  } else if (n === 'cenital') { rectTruss(-XS + .22, XS - .22, TY, z, .15, .15, 'Truss 30×30 · cenital', `Truss 30 × 30 · ${fmt(SW - .44)} m · a ${fmt(TY)} m · colgado con 2 tecles desde ménsulas a 45° en el pilar trasero de cada Torre 1`); for (const s of [-1, 1]) bracket45(s, TY, z);
  } else { rectTruss(-XS + .22, XS - .22, TY, z, .15, .15, 'Truss 30×30 · contra', `Truss 30 × 30 · ${fmt(SW - .44)} m · a ${fmt(TY)} m · colgado con 2 tecles desde 2 ménsulas en las torres traseras (x ±${fmt(2 * LAYHER)}) · sostiene la pantalla central 12 × 5 y las luces de contra`); for (const s of [-1, 1]) bracket(s * 2 * LAYHER, ZB, H, TY, z, groups.structure, 'Tecle 1 t · ménsula en la cara delantera de las torres traseras · sostiene el truss de contra con la pantalla central'); } }
// La pantalla central cuelga con cadenas del mismo truss 30×30 de contra (luces colgadas adelante y barras arriba)

// Techo: solo tela sombra (sin armazón). Se tensa desde el frente y cae hacia el fondo.
const ROOF_W = 2 * X1, roofFrontY = x => H + 1.25 - .6 * (1 - Math.pow(x / X1, 2)), roofBackY = x => H + .12 - .1 * (1 - Math.pow(x / X1, 2));
{
  const zf = ZF + .05, zb = ZB - BACK_D, nx = 40, nz = 18, geo = new THREE.PlaneGeometry(ROOF_W, zf - zb, nx, nz), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = THREE.MathUtils.clamp((p.getY(i) + (zf - zb) / 2) / (zf - zb), 0, 1), yF = roofFrontY(x), yB = roofBackY(x); p.setXYZ(i, x, yB + (yF - yB) * Math.pow(v, 1.5) - Math.sin(v * Math.PI) * .12, zb + v * (zf - zb)); }
  geo.computeVertexNormals();
  const m = fabricMat.clone(); m.map = fabricTex.clone(); m.map.needsUpdate = true; m.map.repeat.set(10, 1); m.side = THREE.DoubleSide;
  const roof = new THREE.Mesh(geo, m); roof.name = 'Techo tela sombra'; roof.castShadow = roof.receiveShadow = true; groups.fabric.add(roof);
  info(roof, 'Techo · tela sombra', `Solo tela, sin armazón rígido · ${fmt(ROOF_W)} × ${fmt(zf - zb)} m · se tensa desde el frente y cae hacia el fondo`);
  const g = new THREE.Group(); // mástiles de amarre en las torres 1 + cable frontal
  for (const s of [-1, 1]) for (const x of [XS, X1]) rod(g, [s * x, H, ZF], [s * x, roofFrontY(x) + .05, ZF], .045); // mástiles en Torre 1
  for (let i = 0; i < 24; i++) { const a = -X1 + i * ROOF_W / 24, b = a + ROOF_W / 24; rod(g, [a, roofFrontY(a), ZF + .06], [b, roofFrontY(b), ZF + .06], .02); }
  groups.structure.add(bake(g));
}

// ───────────────────────── Pantallas LED ─────────────────────────
const screens = [];
// Show de pantallas: capa aditiva por pantalla con borde, chaser y pulso
const overlays = [], SCR_MODES = { none: 0, border: 1, chase: 2, runner: 3, pulse: 4 };
const overlayVS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const overlayFS = `uniform float uTime,uMode,uPhase,uSpeed;uniform vec2 uSize;uniform vec3 uColor;varying vec2 vUv;
float perim(vec2 p,vec2 s){float L=2.*(s.x+s.y);float db=p.y,dr=s.x-p.x,dt=s.y-p.y,dl=p.x;float m=min(min(db,dr),min(dt,dl));
 if(m==db)return p.x/L; if(m==dr)return (s.x+p.y)/L; if(m==dt)return (s.x+s.y+(s.x-p.x))/L; return (2.*s.x+s.y+(s.y-p.y))/L;}
void main(){vec2 p=vUv*uSize;float d=min(min(p.x,uSize.x-p.x),min(p.y,uSize.y-p.y));
 float bw=.06;float border=1.-step(bw,d);float glow=exp(-d*14.)*.5;
 float s=perim(p,uSize);float head=fract(uTime*uSpeed+uPhase);float dd=fract(head-s);
 float chase=(1.-smoothstep(0.,.22,dd))*step(d,bw*1.3)+exp(-d*10.)*(1.-smoothstep(0.,.22,dd))*.6;
 float head2=fract(head+.5);float dd2=fract(head2-s);float chase2=(1.-smoothstep(0.,.22,dd2))*step(d,bw*1.3);
 float v=0.;
 if(uMode>.5&&uMode<1.5)v=border;
 else if(uMode<2.5&&uMode>1.5)v=(border+glow)*.28+(chase+chase2)*1.6;
 else if(uMode<3.5&&uMode>2.5)v=(chase+chase2)*1.8;
 else if(uMode>3.5)v=border*(.25+.75*pow(.5+.5*sin(uTime*6.+uPhase*6.2832),2.));
 if(v<.002)discard;gl_FragColor=vec4(uColor*min(v,1.)*1.05,1.);}`;
function addScreenOverlay(o, g, s) {
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uMode: { value: 0 }, uPhase: { value: 0 }, uSpeed: { value: .45 }, uSize: { value: new THREE.Vector2(s[0], s[1]) }, uColor: { value: new THREE.Color('#25d0ff') } }, vertexShader: overlayVS, fragmentShader: overlayFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const ov = new THREE.Mesh(new THREE.PlaneGeometry(s[0], s[1]), m); ov.position.z = .16; ov.raycast = () => {}; ov.visible = false; ov.name = 'Borde LED'; g.add(ov);
  overlays.push({ ov, m, screen: o, x: g.position.x });
}
function screen(n, p, s, map, role, meta = {}, rotY = 0) {
  const g = new THREE.Group(); g.name = n; g.position.set(...p); g.rotation.y = rotY; groups.led.add(g);
  const frame = box(g, n + ' marco', [0, 0, 0], [s[0] + .13, s[1] + .13, .24], M.black);
  const o = box(g, n, [0, 0, .135], [s[0], s[1], .025], new THREE.MeshBasicMaterial({ map, toneMapped: false, color: new THREE.Color(.72, .72, .72) }));
  o.userData = { originalMap: map, role, ...meta }; screens.push(o); addScreenOverlay(o, g, s);
  info(frame, n, `Pantalla LED · ${fmt(s[0])} × ${fmt(s[1])} m = ${fmt(s[0] * s[1])} m²${meta.note ? ' · ' + meta.note : ''}`); return o;
}
function refCrop() { return new THREE.Texture(); } // sin render de referencia: el contenido lo pone applyVisual()
screen('Pantalla central', [0, SC_Y, ST_Z - .12], [SCR_W, SCR_H], refCrop(), 'central', { note: 'P3,91 · 3072 × 1280 px · colgada del truss de contra · sobre el sobrenivel' });
for (const x of [-5.1, -1.7, 1.7, 5.1]) rod(groups.led, [x, ST_Y - .15, ST_Z - .12], [x, SC_Y + SCR_H / 2 + .06, ST_Z - .12], .012, chainMat, 6);
// Sin banner aéreo. Pantallas laterales 5 × 3 horizontales colgadas del truss frontal, a 50 cm del line array, frente a la Torre 2
const SIDE_W = SIDE_W0, SIDE_H = SIDE_H0, SIDE_TY = TY, SIDE_TZ = T_FRONT, SIDE_X = SIDE_X0, SIDE_Y = TY - .25 - SIDE_H / 2;
for (const s of [-1, 1]) {
  screen(`Pantalla lateral ${s < 0 ? 'izquierda' : 'derecha'}`, [s * SIDE_X, SIDE_Y, T_FRONT], [SIDE_W, SIDE_H], refCrop(), 'lateral', { side: s, note: 'P3,91 · 1280 × 768 px · colgada del truss frontal, frente a la Torre 2' });
  for (const dx of [-(SIDE_W / 2 - .45), SIDE_W / 2 - .45]) rod(groups.led, [s * SIDE_X + dx, SIDE_TY - .15, SIDE_TZ], [s * SIDE_X + dx, SIDE_Y + SIDE_H / 2 + .06, T_FRONT], .012, chainMat, 6);
}

// ───────────────────────── Visuales (procedurales hasta tener logos y contenidos del evento) ─────────────────────────
const ROLE_SIZE = { central: [1536, 640], lateral: [640, 384] };
let glitchImg = null; const IMG = {}; // imágenes del evento y de la marca
function mountains(q, W, H, hz, layers, amp, rr) {
  layers.forEach((col, li) => { q.fillStyle = col; q.beginPath(); q.moveTo(0, hz); let x = 0; const a = amp * (1 - li * .22);
    while (x <= W + 20) { q.lineTo(x, hz - rr() * a * (li === 0 ? 1 : .7) - (li === 0 ? a * .15 : 0)); x += W * (.03 + rr() * .07); q.lineTo(x, hz - rr() * a * .35); x += W * (.02 + rr() * .05); }
    q.lineTo(W, hz); q.closePath(); q.fill(); });
}
function drawVisual(mode, role) {
  const [W, H] = ROLE_SIZE[role], c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d');
  let sd = 11 + role.length * 7 + mode.length; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647, S = Math.min(W, H), tall = H > W * 1.2;
  if (mode === 'atardecer') {
    const hz = H * (tall ? .6 : .62), g = q.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#2a1a78'); g.addColorStop(.4, '#8a3fb0'); g.addColorStop(.72, '#ff6fa0'); g.addColorStop(1, '#ffb266'); q.fillStyle = g; q.fillRect(0, 0, W, hz);
    for (let i = 0; i < 40; i++) { q.fillStyle = `rgba(255,255,255,${rr() * .6})`; q.fillRect(rr() * W, rr() * hz * .4, 1.5, 1.5); }
    const sx = W * .5, sy = hz - S * .16, sr = S * .09, sg = q.createRadialGradient(sx, sy, 0, sx, sy, sr * 4); sg.addColorStop(0, 'rgba(255,240,200,.9)'); sg.addColorStop(1, 'rgba(255,160,120,0)'); q.fillStyle = sg; q.fillRect(0, 0, W, hz); q.fillStyle = '#fff3d0'; q.beginPath(); q.arc(sx, sy, sr, 0, 7); q.fill();
    mountains(q, W, H, hz, ['#6b4bc0', '#3e3296', '#231f62'], S * .42, rr);
    const lg = q.createLinearGradient(0, hz, 0, H); lg.addColorStop(0, '#4a4fc0'); lg.addColorStop(1, '#120c3a'); q.fillStyle = lg; q.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 60; i++) { const y = hz + rr() * (H - hz), w = (S * .25) * (1 - (y - hz) / (H - hz) * .5) * rr(); q.fillStyle = `rgba(255,${150 + rr() * 80 | 0},120,${.25 + rr() * .5})`; q.fillRect(sx - w / 2 + (rr() - .5) * S * .08, y, w, 1.5 + rr() * 2); }
  } else if (mode === 'nebula') {
    q.fillStyle = '#05061a'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'lighter';
    const cols = ['255,60,180', '60,120,255', '255,140,40', '140,70,255', '40,220,255'];
    for (let i = 0; i < 70; i++) { const x = rr() * W, y = rr() * H, r = S * (.15 + rr() * .45), g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cols[i % 5]},${.12 + rr() * .12})`); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
    q.lineCap = 'round'; for (let b = 0; b < 7; b++) { let x = rr() * W, y = rr() * H; const a0 = rr() * 6.28; q.strokeStyle = b % 2 ? 'rgba(160,220,255,.55)' : 'rgba(255,190,120,.5)'; q.lineWidth = 1 + rr() * 1.5; q.shadowColor = q.strokeStyle; q.shadowBlur = 6; q.beginPath(); q.moveTo(x, y); for (let k = 0; k < 18; k++) { const a = a0 + (rr() - .5) * 1.6; x += Math.cos(a) * S * .06; y += Math.sin(a) * S * .06; q.lineTo(x, y); } q.stroke(); } q.shadowBlur = 0;
    for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(255,255,255,${rr()})`; const r = rr() < .9 ? 1 : 2; q.fillRect(rr() * W, rr() * H, r, r); } q.globalCompositeOperation = 'source-over';
  } else if (mode === 'neon') {
    const hz = H * (tall ? .5 : .55), g = q.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#0b0022'); g.addColorStop(1, '#4a0060'); q.fillStyle = g; q.fillRect(0, 0, W, H);
    const sx = W / 2, sr = S * .3, sy = hz - sr * .15, sg = q.createLinearGradient(0, sy - sr, 0, sy + sr); sg.addColorStop(0, '#ffd23a'); sg.addColorStop(1, '#ff2e88'); q.save(); q.beginPath(); q.arc(sx, sy, sr, 0, 7); q.clip(); q.fillStyle = sg; q.fillRect(sx - sr, sy - sr, 2 * sr, 2 * sr); q.fillStyle = '#12002a'; for (let i = 0; i < 7; i++) { const y = sy + i * sr * .14; q.fillRect(sx - sr, y, 2 * sr, sr * .025 * (i + 1)); } q.restore();
    q.fillStyle = '#12002a'; q.fillRect(0, hz, W, H - hz); q.strokeStyle = '#ff3fd0'; q.lineWidth = Math.max(1, S * .006); q.shadowColor = '#ff3fd0'; q.shadowBlur = 8;
    for (let i = 1; i < 14; i++) { const y = hz + (H - hz) * Math.pow(i / 13, 2); q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); }
    for (let i = -12; i <= 12; i++) { q.beginPath(); q.moveTo(sx + i * W * .02, hz); q.lineTo(sx + i * W * .25, H); q.stroke(); } q.shadowBlur = 0;
  } else if (mode === 'aurora') {
    const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#020818'); g.addColorStop(1, '#0c2a44'); q.fillStyle = g; q.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { q.fillStyle = `rgba(255,255,255,${rr() * .8})`; q.fillRect(rr() * W, rr() * H * .8, 1.3, 1.3); }
    q.globalCompositeOperation = 'lighter'; [['60,255,170', .35], ['120,120,255', .55], ['40,200,255', .7]].forEach(([col, yk], b) => { const ph = rr() * 6; for (let x = 0; x < W; x += 2) { const y = H * yk * .7 + Math.sin(x / W * 6 + ph) * H * .08 + Math.sin(x / W * 17 + ph) * H * .02, h = H * (.18 + .1 * Math.sin(x / W * 9 + b)), ag = q.createLinearGradient(0, y - h, 0, y); ag.addColorStop(0, `rgba(${col},0)`); ag.addColorStop(1, `rgba(${col},.22)`); q.fillStyle = ag; q.fillRect(x, y - h, 2, h); } });
    q.globalCompositeOperation = 'source-over'; mountains(q, W, H, H * .95, ['#040a14'], S * .25, rr); q.fillStyle = '#040a14'; q.fillRect(0, H * .95, W, H * .05);
  } else if (mode === 'fuego') {
    q.fillStyle = '#0a0200'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) { const x = rr() * W, r = S * (.08 + rr() * .2), y = H - rr() * H * .75 * rr(), g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,220,120,.35)'); g.addColorStop(.4, 'rgba(255,110,20,.22)'); g.addColorStop(1, 'rgba(120,10,0,0)'); q.fillStyle = g; q.save(); q.translate(x, y); q.scale(.55, 1.6); q.translate(-x, -y); q.fillRect(x - r, y - r, 2 * r, 2 * r); q.restore(); }
    for (let i = 0; i < 70; i++) { q.fillStyle = `rgba(255,${180 + rr() * 60 | 0},80,${rr()})`; q.fillRect(rr() * W, rr() * H * .7, 2, 2); } q.globalCompositeOperation = 'source-over';
  } else if (mode === 'conferencia') { // gráfica neutra del evento (hasta tener el arte oficial)
    const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1a3a'); g.addColorStop(.55, '#173a74'); g.addColorStop(1, '#04091a'); q.fillStyle = g; q.fillRect(0, 0, W, H);
    q.globalCompositeOperation = 'lighter'; const cx = W / 2, cy = H * .2;
    for (let i = 0; i < 22; i++) { const a = Math.PI * (.08 + .84 * i / 21), len = Math.hypot(W, H); q.strokeStyle = `rgba(255,236,190,${.05 + rr() * .07})`; q.lineWidth = S * (.02 + rr() * .05); q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); q.stroke(); }
    const hg = q.createRadialGradient(cx, cy, 0, cx, cy, S * .9); hg.addColorStop(0, 'rgba(255,240,205,.55)'); hg.addColorStop(1, 'rgba(255,240,205,0)'); q.fillStyle = hg; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over';
    q.fillStyle = '#ffffff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.shadowColor = 'rgba(0,0,0,.45)'; q.shadowBlur = S * .03;
    q.font = `800 ${Math.min(W * .1, H * .2)}px system-ui`; q.fillText('CONFERENCIAS', W / 2, H * .5);
    q.font = `500 ${Math.min(W * .035, H * .075)}px system-ui`; q.fillStyle = '#dfe9ff'; q.fillText('Estadio La Granja · Curicó', W / 2, H * .68); q.shadowBlur = 0;
  } else if (mode === 'mallao') { // Sonido Mallao: fondo de cuadros LED + logo
    q.fillStyle = '#000'; q.fillRect(0, 0, W, H); const cs = S / 7;
    for (let y = 0; y < H; y += cs) for (let x = 0; x < W; x += cs) { const v = 14 + rr() * 50 | 0; q.fillStyle = `rgb(${v * .35 | 0},${v},${v * .45 | 0})`; q.beginPath(); q.roundRect(x + cs * .08, y + cs * .08, cs * .84, cs * .84, cs * .15); q.fill(); }
    const L = IMG.logoMallao, sz = S * .86; if (L) q.drawImage(L, (W - sz) / 2, (H - sz) / 2, sz, sz);
    else { q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = `700 ${S * .14}px system-ui`; q.fillText('SONIDO MALLAO', W / 2, H / 2); }
  } else if (mode === 'cctv') {
    const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2533'); g.addColorStop(1, '#0a0d14'); q.fillStyle = g; q.fillRect(0, 0, W, H);
    if (glitchImg) { q.globalCompositeOperation = 'screen'; q.drawImage(glitchImg, 0, 0, W, H); q.globalCompositeOperation = 'source-over'; }
    for (let y = 0; y < H; y += 3) { q.fillStyle = 'rgba(0,0,0,.18)'; q.fillRect(0, y, W, 1); }
    q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = `700 ${Math.min(W * .12, H * .15)}px system-ui`; q.fillText(role === 'totem' ? 'LIVE' : 'LIVE CAMERA', W / 2, H * .5); q.fillStyle = '#ff3a3a'; q.beginPath(); q.arc(W * .1, H * .1, S * .035, 0, 7); q.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const visCache = {};
const visTex = (mode, role) => visCache[mode + '|' + role] ??= drawVisual(mode, role);
for (const k of ['logoMallao']) loadImg(ASSETS[k]).then(img => { IMG[k] = img; for (const c of Object.keys(visCache)) delete visCache[c]; applyVisual(); });
{ const el = document.getElementById('brandLogo'); if (el) el.src = ASSETS.logoMallao; }
loadImg(ASSETS.glitch).then(img => { glitchImg = img; for (const k of Object.keys(visCache)) if (k.startsWith('cctv')) delete visCache[k]; applyVisual(); });

// ───────────────────────── Moving heads (Beam · Wash · Bibrut) ─────────────────────────
const beamMat = color => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: .38 } },
  vertexShader: 'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'uniform vec3 uColor;uniform float uOpacity;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float d=length(vV);if(d<.05)discard;float f=pow(clamp(abs(dot(normalize(vN+1e-6),vV/d)),0.,1.),1.6);float l=pow(clamp(1.-vUv.y,0.,1.),1.4);float near=smoothstep(1.5,9.,d);gl_FragColor=vec4(uColor*uOpacity*f*l*near,1.);}',
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
});
const washLensTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#111'; q.fillRect(0, 0, 256, 256); const pts = [[0, 0]]; for (let i = 0; i < 6; i++) pts.push([Math.cos(i / 6 * Math.PI * 2) * 52, Math.sin(i / 6 * Math.PI * 2) * 52]); for (let i = 0; i < 12; i++) pts.push([Math.cos((i + .5) / 12 * Math.PI * 2) * 100, Math.sin((i + .5) / 12 * Math.PI * 2) * 100]); for (const [x, y] of pts) { const g = q.createRadialGradient(128 + x, 128 + y, 0, 128 + x, 128 + y, 24); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#cfd8ff'); g.addColorStop(1, '#222'); q.fillStyle = g; q.beginPath(); q.arc(128 + x, 128 + y, 23, 0, Math.PI * 2); q.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const beamFx = [], washFx = [];
function movingHead(type, role, pos, scale, extra = {}) {
  const kind = extra.kind || (type === 'beam' ? 'Beam' : 'Wash');
  const g = new THREE.Group(); g.name = `${kind} · ${role}`; g.position.set(...pos); g.scale.setScalar(scale); if (extra.inv) g.rotation.x = Math.PI; groups.lights.add(g);
  box(g, 'Base', [0, .07, 0], [.44, .14, .32], M.body);
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(.09, .05), M.display); disp.position.set(-.1, .08, .161); g.add(disp);
  const yoke = new THREE.Group(); yoke.position.y = .14; g.add(yoke);
  box(yoke, 'Plato', [0, .015, 0], [.34, .03, .26], M.body); for (const x of [-.2, .2]) box(yoke, 'Brazo', [x, .23, 0], [.05, .42, .2], M.body);
  const head = new THREE.Group(); head.position.y = .36; yoke.add(head);
  let lens, cone;
  if (type === 'beam') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .155, .36, 20), M.body); b.castShadow = true; head.add(b);
    const fins = new THREE.Mesh(new THREE.CylinderGeometry(.165, .165, .12, 20), M.black); fins.position.y = -.06; head.add(fins);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(.12, .016, 8, 24), M.steel); bezel.rotation.x = Math.PI / 2; bezel.position.y = .18; head.add(bezel);
    lens = new THREE.Mesh(new THREE.CircleGeometry(.11, 24), glow('#9fd0ff', 2.2)); lens.rotation.x = -Math.PI / 2; lens.position.y = .182; head.add(lens);
    const len = 60, cg = new THREE.CylinderGeometry(extra.crown ? .5 : .75, .05, len, 24, 1, true); cg.translate(0, len / 2 + .18, 0);
    cone = new THREE.Mesh(cg, beamMat('#5aa8ff')); cone.frustumCulled = false; head.add(cone);
  } else {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.21, .2, .22, 28), M.body); b.castShadow = true; head.add(b);
    lens = new THREE.Mesh(new THREE.CircleGeometry(.19, 32), new THREE.MeshBasicMaterial({ map: washLensTex, color: new THREE.Color(extra.color || '#7fc4ff').multiplyScalar(1.8), toneMapped: false })); lens.rotation.x = -Math.PI / 2; lens.position.y = .111; head.add(lens);
    const len = extra.len || 7, cg = new THREE.CylinderGeometry(2.4, .17, len, 24, 1, true); cg.translate(0, len / 2 + .11, 0);
    cone = new THREE.Mesh(cg, beamMat(extra.color || '#7fc4ff')); cone.material.uniforms.uOpacity.value = .1; cone.frustumCulled = false; head.add(cone);
  }
  const fx = { g, yoke, head, lens, cone, role, kind, dir: new THREE.Vector3(0, 1, 0), ...extra };
  (type === 'beam' ? beamFx : washFx).push(fx);
  info(g, kind === 'Bibrut' ? 'Bibrut · corona del techo' : `Cabeza móvil ${kind}`, `Posición ${role}`);
  return fx;
}
const _ad = new THREE.Vector3(), _pq = new THREE.Quaternion(), _wp = new THREE.Vector3();
function aim(fx, d) { _ad.copy(d); const par = fx.g.parent; if (par && par.userData.pivot) { _ad.applyQuaternion(_pq.copy(par.quaternion).invert()); } if (fx.inv) _ad.set(_ad.x, -_ad.y, -_ad.z); fx.yoke.rotation.y = Math.atan2(_ad.x, _ad.z); fx.head.rotation.x = Math.acos(THREE.MathUtils.clamp(_ad.y, -1, 1)); }

// Truss de contra y cenital (mismo armado en los dos): 8 Beam + 6 Wash 19×15 W colgados en espejo · 6 barras LED pixel arriba
// 14 posiciones equidistantes cada 0,98 m (truss de 15 m), Beam y Wash alternados en espejo
const mirror = a => [...a.map(x => -x).reverse(), ...a];
const HEAD_X = Array.from({ length: 14 }, (_, k) => +(-6.37 + k * .98).toFixed(2));
const HEAD_PAT = ['b', 'w', 'b', 'w', 'b', 'w', 'b', 'b', 'w', 'b', 'w', 'b', 'w', 'b']; // B W B W B W B | B W B W B W B
const LIGHT_ROWS = TRUSS_ROWS.filter(([n]) => n !== 'frontal');
let hi = 0, wk = 0;
// Conferencias: sin cabezas móviles colgadas · 8 Beam de piso al fondo del escenario (detrás del coro y la batería)
const SN_BEAM_X = mirror([.9, 2.7, 4.5, 6.3]);
SN_BEAM_X.forEach(x => movingHead('beam', 'piso · fondo del escenario (cuerpo 5)', [x, D3, ZB + .35], .8, { i: hi++, x, side: Math.sign(x), floor: true }));
{ const count = {}; [...beamFx, ...washFx].forEach(f => { count[f.kind] = (count[f.kind] || 0) + 1; f.n = count[f.kind]; }); [...beamFx, ...washFx].forEach(f => f.g.userData.info.detail += ` · ${f.n} de ${count[f.kind]}`); }

// ───────────────────────── Strobos (40) · panel LED con patrones ─────────────────────────
const strobes = [];
// Barras LED pixel: solo color (sin blanco) · efectos por pixel a lo ancho de todo el escenario
// abanico: dimmer de afuera hacia adentro · pulso · dimmer pixel (chaser) · onda de color · arcoíris · vúmetro
const BAR_MODES = ['abanico', 'pulso', 'pixel', 'onda', 'arcoiris', 'vumetro'];
const barFS = `uniform float uT,uMode,uX,uW,uY,uSeed,uGain;uniform vec3 uC1,uC2;varying vec2 vUv;
vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
void main(){float n=24.;float cell=fract(vUv.y*n);float px=(floor(vUv.y*n)+.5)/n;
 float mask=step(.12,cell)*step(cell,.88)*step(.12,vUv.x)*step(vUv.x,.88);
 float gx=uX+(px-.5)*uW;float d=abs(gx-.5)*2.;float t=uT;vec3 c=uC1;float v=0.;
 if(uMode<.5){float ph=fract(t*.45);float f=1.-ph;v=exp(-pow((d-f)*5.,2.))*1.3+.04;}
 else if(uMode<1.5){v=.06+pow(.5+.5*sin(t*4.),3.)*1.1;c=mix(uC1,uC2,.5+.5*sin(t*.7));}
 else if(uMode<2.5){float k=fract(gx*2.5-t*.9);v=smoothstep(.0,.08,k)*(1.-smoothstep(.08,.45,k))*1.3+.04;}
 else if(uMode<3.5){float w=.5+.5*sin(gx*14.-t*3.);c=mix(uC1,uC2,w);v=.35+.75*w;}
 else if(uMode<4.5){c=hue(fract(gx*1.2-t*.25))*1.1;v=.9;}
 else{float L=.15+.85*(.5+.5*sin(t*4.1+uSeed*9.))*(.6+.4*sin(t*1.7+uX*6.));v=step(abs(px-.5)*2.,L)*1.1+.03;c=mix(uC1,uC2,abs(px-.5)*2.);}
 gl_FragColor=vec4(c*(.03+v*mask)*uGain*3.2,1.);}`;
function barLevel(b, m, t) { const d = Math.abs(b.nx - .5) * 2; switch (m) {
  case 0: { const f = 1 - ((t * .45) % 1); return Math.exp(-Math.pow((d - f) * 5, 2)) * 1.2 + .05; }
  case 1: return .06 + Math.pow(.5 + .5 * Math.sin(t * 4), 3);
  case 2: { const k = ((b.nx * 2.5 - t * .9) % 1 + 1) % 1; return k < .45 ? .9 : .1; }
  case 3: return .6;
  case 4: return .8;
  default: return .5 + .3 * Math.sin(t * 4.1 + b.seed * 9); } }
const haloTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(64, 32, 0, 64, 32, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 64); return new THREE.CanvasTexture(c); })();
function strobo(x, y, z, role, tilt = 0) { // Cabeza móvil strobo: base, lira y cabezal con doble panel LED + franja RGB central
  const g = new THREE.Group(); g.name = `Cabeza strobo · ${role}`; g.position.set(x, y, z); groups.lights.add(g);
  box(g, 'Base', [0, .06, 0], [.42, .12, .3], M.body); const disp = new THREE.Mesh(new THREE.PlaneGeometry(.1, .05), M.display); disp.position.set(-.08, .07, .151); g.add(disp);
  const yoke = new THREE.Group(); yoke.position.y = .12; g.add(yoke); box(yoke, 'Plato', [0, .015, 0], [.3, .03, .24], M.body);
  for (const sx of [-1, 1]) box(yoke, 'Brazo', [sx * .37, .2, 0], [.08, .38, .24], M.body); box(yoke, 'Puente', [0, .035, 0], [.82, .04, .2], M.body);
  const head = new THREE.Group(); head.position.y = .3; head.rotation.x = tilt; yoke.add(head);
  box(head, 'Cabezal', [0, 0, 0], [.66, .33, .16], M.body);
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uMode: { value: 0 }, uX: { value: 0 }, uY: { value: y }, uSeed: { value: Math.random() }, uC1: { value: new THREE.Color('#ffffff') }, uC2: { value: new THREE.Color('#9fd0ff') }, uGain: { value: 1 } }, vertexShader: overlayVS, fragmentShader: barFS, toneMapped: false });
  for (const py of [-.075, .075]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(.11, .6), mat); s.rotation.z = Math.PI / 2; s.position.set(0, py, .081); head.add(s); }
  const strip = new THREE.MeshBasicMaterial({ color: '#5cff7a', toneMapped: false }), st = new THREE.Mesh(new THREE.PlaneGeometry(.6, .028), strip); st.position.z = .082; head.add(st);
  const halo = new THREE.MeshBasicMaterial({ map: haloTex, color: new THREE.Color('#dfe9ff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const h = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .7), halo); h.position.z = .09; h.raycast = () => {}; head.add(h);
  strobes.push({ mat, halo, strip, head, tilt, x, y, seed: mat.uniforms.uSeed.value }); info(g, 'Cabeza móvil strobo LED', `Doble panel LED + franja RGB · posición ${role}`); return g;
}
// Barra LED pixel (1 m, 12 segmentos) sobre el truss: usa el mismo shader de patrones que los strobo
const stripTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 8; const q = c.getContext('2d'); q.fillStyle = '#111'; q.fillRect(0, 0, 256, 8); q.fillStyle = '#d8d8cf'; for (let x = 1; x < 256; x += 4) q.fillRect(x, 2, 2, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function pixelBar(x, y, z, role, tilt = -.25) { // Barra LED pixel tipo strobo: cuerpo negro 1 m, matriz RGB arriba y abajo y franja blanca al centro
  const g = new THREE.Group(); g.name = `Barra LED pixel · ${role}`; g.position.set(x, y, z); groups.lights.add(g);
  for (const sx of [-.38, .38]) box(g, 'Abrazadera', [sx, .04, 0], [.06, .08, .12], M.steel);
  const head = new THREE.Group(); head.position.y = .16; head.rotation.x = tilt; g.add(head);
  box(head, 'Cuerpo barra', [0, 0, -.02], [1.0, .15, .12], M.black); for (const sx of [-1, 1]) { box(head, 'Tapa', [sx * .505, 0, -.02], [.012, .15, .125], M.body); box(head, 'Rejilla', [sx * .512, 0, -.03], [.004, .08, .07], material('#1c2229', .2, .8)); }
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uMode: { value: 0 }, uX: { value: 0 }, uW: { value: .1 }, uY: { value: y }, uSeed: { value: Math.random() }, uC1: { value: new THREE.Color('#ff2fa8') }, uC2: { value: new THREE.Color('#7a3cff') }, uGain: { value: 1 } }, vertexShader: overlayVS, fragmentShader: barFS, toneMapped: false });
  for (const py of [-.042, .042]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.045, .96), mat); f.rotation.z = Math.PI / 2; f.position.set(0, py, .041); head.add(f); } // 2 filas de pixeles RGB
  const strip = new THREE.MeshBasicMaterial({ map: stripTex, color: '#8a8a8a', toneMapped: false }), st = new THREE.Mesh(new THREE.PlaneGeometry(.96, .03), strip); st.position.set(0, 0, .042); head.add(st); // franja blanca (strobo) de la barra: apagada en el show de color
  const halo = new THREE.MeshBasicMaterial({ map: haloTex, color: new THREE.Color('#dfe9ff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const h = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .45), halo); h.position.z = .06; h.raycast = () => {}; head.add(h);
  strobes.push({ mat, halo, strip, head, tilt, x, y, bar: true, seed: mat.uniforms.uSeed.value }); info(g, 'Barra LED pixel (strobo)', `1 m · matriz RGB + franja blanca strobo · ${role.startsWith('piso') || role.startsWith('Torre') ? role : 'sobre el truss ' + role}`); return g;
}
const BAR_X = mirror([.85, 2.55, 4.25, 5.95]);
BAR_X.forEach(x => pixelBar(x, TRY.contra + .15, TRUSS_ROWS.find(([n]) => n === 'contra')[1], 'contra', .22)); // 8 barras LED en el truss de contra // inclinadas hacia el público
// Piso: 4 barras pixel en el borde del sobrenivel · Layher: 3 barras por lado en la cara frontal de la Torre 2 (bajo la pantalla lateral)
const FLOOR_BAR_X = mirror([2.2, 5.3]);
if (0) FLOOR_BAR_X.forEach(x => pixelBar(x, DECK + SN_H, SN_Z - .25, 'piso · borde del sobrenivel', -.6));
// Layher: 2 barras verticales por lado en la Torre 1, lado escenario (como en la Fiesta de la Chilenidad):
// escalera que sube hacia atrás desde el piso del escenario: pilar delantero (2,2 m), pilar trasero (2,95 m) y torre de contra (3,7 m) → 3 por lado
if (0) for (const sd of [-1, 1]) [[sd * (XS + .08), ZF + .1, DECK + .6, 'Torre 1', 'pilar delantero'], [sd * (XS - .16), ZF - LAYHER, DECK + 1.35, 'Torre 1', 'pilar trasero'], [sd * (XS - .16), ZB + .18, DECK + 2.1, 'Torre trasera', 'pilar de la torre de contra']].forEach(([x, z, y, t, n]) => { const b = pixelBar(x, y, z, `${t} ${sd < 0 ? 'izq' : 'der'} · vertical en el ${n}`, 0); b.rotation.z = Math.PI / 2; });
{ const xs = strobes.map(b => b.x), mn = Math.min(...xs), mx = Math.max(...xs); strobes.forEach(b => { b.nx = (b.x - mn) / (mx - mn); b.mat.uniforms.uW.value = (b.head.parent.rotation.z ? .05 : 1 / (mx - mn)); }); }

// ───────────────────────── Luminarias fijas: PAR LED · COB 200 · Blinder · Matrix ─────────────────────────
const staticFx = [], cobCones = [], FIX = { par: 'PAR LED', cob: 'COB 200 W con viseras', blinder: 'Blinder 4×100 W', matrix: 'Matrix 5 ojos', bibrut: 'Blinder 2×100 W', paleta: 'Paleta LED' }, fixCount = {};
const ledTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#0c0c0c'; q.fillRect(0, 0, 128, 128); // frente PAR: 18 LEDs
  const pts = [[64, 64]]; for (let i = 0; i < 6; i++) pts.push([64 + Math.cos(i * 1.047) * 24, 64 + Math.sin(i * 1.047) * 24]); for (let i = 0; i < 11; i++) pts.push([64 + Math.cos(i * .571 + .3) * 48, 64 + Math.sin(i * .571 + .3) * 48]);
  for (const [x, y] of pts) { const g = q.createRadialGradient(x, y, 0, x, y, 11); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#dfe6ff'); g.addColorStop(1, '#303038'); q.fillStyle = g; q.beginPath(); q.arc(x, y, 10.5, 0, 7); q.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const reflTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); // reflector facetado + chip COB
  const g = q.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#d8d8d0'); g.addColorStop(1, '#6c6c68'); q.fillStyle = g; q.fillRect(0, 0, 128, 128);
  q.strokeStyle = 'rgba(0,0,0,.18)'; for (let r = 14; r < 64; r += 5) { q.beginPath(); q.arc(64, 64, r, 0, 7); q.stroke(); } for (let a = 0; a < 48; a++) { q.beginPath(); q.moveTo(64 + Math.cos(a / 7.64) * 16, 64 + Math.sin(a / 7.64) * 16); q.lineTo(64 + Math.cos(a / 7.64) * 62, 64 + Math.sin(a / 7.64) * 62); q.stroke(); }
  q.fillStyle = '#fff6a0'; q.fillRect(52, 52, 24, 24); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const paletaTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#0c0c0c'; q.fillRect(0, 0, 256, 128); // paleta: grilla de 12 × 6 LED
  for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const x = 12 + i * 21.2, y = 11 + j * 21.2, g = q.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#dfe6ff'); g.addColorStop(1, '#303038'); q.fillStyle = g; q.beginPath(); q.arc(x, y, 8, 0, 7); q.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function fixture(kind, p, rx = 0, ry = 0, role = '') {
  const g = new THREE.Group(); g.name = `${FIX[kind]} · ${role}`; g.position.set(...p); g.rotation.set(rx, ry, 0, 'YXZ'); groups.lights.add(g);
  const refl = kind === 'cob' || kind === 'bibrut' || kind === 'blinder' || kind === 'matrix', mat = new THREE.MeshBasicMaterial({ color: '#ffffff', map: refl ? reflTex : kind === 'par' ? ledTex : null, toneMapped: false });
  const lens = (r, x, y, z, bezel = false) => { const l = new THREE.Mesh(new THREE.CircleGeometry(r, 24), mat); l.position.set(x, y, z); g.add(l); if (bezel) { const b = new THREE.Mesh(new THREE.TorusGeometry(r + .012, .014, 6, 24), M.black); b.position.set(x, y, z + .004); g.add(b); } };
  const can = (r1, r2, len) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 18), M.body); b.rotation.x = Math.PI / 2; b.castShadow = true; g.add(b); for (const sx of [-1, 1]) box(g, 'Lira', [sx * (r1 + .03), 0, 0], [.025, .06, .06], M.black); };
  const ubracket = (w, h) => { for (const sx of [-1, 1]) box(g, 'Lira', [sx * (w / 2 + .03), 0, -.02], [.02, h, .05], M.black); box(g, 'Lira base', [0, -h / 2, -.02], [w + .08, .02, .05], M.black); };
  if (kind === 'par') { can(.14, .15, .28); lens(.13, 0, 0, .141, true); ubracket(.34, .42); for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 10), M.black); k.rotation.z = Math.PI / 2; k.position.set(sx * .22, 0, 0); g.add(k); } } // PAR LED 18 LEDs
  else if (kind === 'cob') { // PAR COB 200 W con 4 viseras (barn doors) y lira
    can(.18, .17, .3); lens(.15, 0, 0, .151, true); ubracket(.4, .5);
    for (const sy of [-1, 1]) { const d = box(g, 'Visera', [0, sy * .27, .24], [.38, .012, .22], M.black); d.rotation.x = sy * -.55; }
    for (const sx of [-1, 1]) { const d = box(g, 'Visera', [sx * .26, 0, .22], [.012, .3, .18], M.black); d.rotation.y = sx * .6; }
    const len = 7, cg = new THREE.CylinderGeometry(1.1, .16, len, 20, 1, true); cg.translate(0, len / 2 + .16, 0); cg.rotateX(Math.PI / 2);
    const cone = new THREE.Mesh(cg, beamMat('#ffd9a0')); cone.material.uniforms.uOpacity.value = .07; cone.frustumCulled = false; cone.raycast = () => {}; g.add(cone); cobCones.push(cone); }
  else if (kind === 'paleta') { box(g, 'Cuerpo', [0, 0, -.04], [.62, .34, .1], M.body); const pl = new THREE.Mesh(new THREE.PlaneGeometry(.56, .28), mat); pl.position.z = .011; g.add(pl); ubracket(.62, .4); mat.map = paletaTex; }
  else if (kind === 'bibrut') { box(g, 'Cuerpo', [0, 0, 0], [.78, .38, .2], M.body); for (const x of [-.19, .19]) lens(.15, x, 0, .101, true); ubracket(.78, .3); box(g, 'Barra superior', [0, .22, -.02], [.84, .03, .06], M.black); }
  else if (kind === 'blinder') { box(g, 'Cuerpo', [0, 0, 0], [.58, .58, .18], M.body); for (const x of [-.14, .14]) for (const y of [-.14, .14]) lens(.12, x, y, .091, true); ubracket(.58, .5); }
  else { box(g, 'Chasis', [0, -.02, -.04], [1.02, .2, .12], M.black); for (let i = 0; i < 5; i++) { const x = -.4 + i * .2; box(g, 'Celda', [x, 0, 0], [.19, .19, .16], M.body); lens(.078, x, 0, .081); } for (const sx of [-1, 1]) { const f = box(g, 'Pata', [sx * .42, -.14, -.02], [.05, .14, .12], M.black); f.rotation.z = sx * .5; } } // Matrix 5 celdas con reflector
  fixCount[kind] = (fixCount[kind] || 0) + 1; staticFx.push({ kind, mat, x: p[0], k: fixCount[kind] - 1, g });
  info(g, FIX[kind], `Posición ${role}`);
}
// Truss frontal: 8 COB 200 W colgados mirando al escenario (luz frontal de los artistas) + 8 Blinder 2×100 W arriba hacia el público
const FRONT_X = mirror([.9, 2.7, 4.5, 6.3]);
FRONT_X.forEach(x => fixture('cob', [x, TY - .4, T_FRONT - .12], 1.04, Math.PI, 'truss frontal · luz frontal artistas'));
// COB lateral: 1 por lado en el pilar delantero de la Torre 1 (sobre la primera barra), mirando hacia el centro del escenario
// → luz de relleno a la altura de la cara, para que el sombrero no les tape la cara
if (0) for (const sd of [-1, 1]) fixture('cob', [sd * (XS - .2), DECK + 1.55, ZF - .15], .18, -sd * (Math.PI / 2 + .25), `pilar delantero Torre 1 ${sd < 0 ? 'izq' : 'der'} · relleno lateral de caras`);
if (0) FRONT_X.forEach(x => fixture('bibrut', [x, TY + .4, T_FRONT - .05], .1, 0, 'sobre el truss frontal · hacia el público'));
// Sobre cada pantalla lateral: 4 paletas LED en el truss frontal, hacia el público
if (0) for (const sd of [-1, 1]) [-1.95, -.65, .65, 1.95].forEach(dx => fixture('paleta', [sd * SIDE_X + dx, SIDE_TY + .42, SIDE_TZ], -.25, 0, `sobre la pantalla lateral ${sd < 0 ? 'izq' : 'der'} · hacia el público`));
// Truss cenital: solo COB y blinders apuntando al fondo del escenario (coro, orquesta y tela)
{ const zc = TRUSS_ROWS.find(([n]) => n === 'cenital')[1], yc = TRY.cenital;
  mirror([.7, 2.1, 3.5, 4.9, 6.3]).forEach(x => fixture('cob', [x, yc - .4, zc - .12], .75, Math.PI, 'truss cenital · ilumina el fondo (coro y orquesta)'));
  mirror([1.4, 4.2, 6.6]).forEach(x => fixture('blinder', [x, yc - .4, zc + .12], .55, Math.PI, 'truss cenital · blinder hacia el fondo del escenario')); }
{ const count = {}; staticFx.forEach(f => count[f.kind] = (count[f.kind] || 0) + 1); staticFx.forEach(f => f.g.userData.info.detail += ` · ${f.k + 1} de ${count[f.kind]}`); }

const grilleMat = material('#ffffff', .3, .7); // rejilla perforada del line array
grilleMat.map = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 84; const q = c.getContext('2d'); q.fillStyle = '#0b0c0e'; q.fillRect(0, 0, 256, 84); q.fillStyle = '#2a2d33'; for (let y = 3; y < 84; y += 4) for (let x = (y % 8 ? 2 : 4); x < 256; x += 4) q.fillRect(x, y, 2, 2); q.strokeStyle = '#18191c'; q.lineWidth = 4; q.strokeRect(2, 2, 252, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
// ───────────────────────── Audio: PA 8 + 8 · outfill 5 + 5 · 2 torres de delay con 5 T8 · 14 subs en línea con arco virtual ─────────────────────────
// IDEA EVO20-M: 2 × 10" + motor · 626 × 278 × 570 mm · gabinete trapezoidal 10° · rejilla hexagonal · herraje de 4 puntos
const EVO = { W: .626, H: .278, D: .57, Hb: .278 - 2 * .57 * Math.tan(THREE.MathUtils.degToRad(5)) };
const hexTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 228; const q = c.getContext('2d'); q.fillStyle = '#16181b'; q.fillRect(0, 0, 512, 228); q.fillStyle = '#050506';
  const r = 4.2; for (let row = 0, y = 4; y < 228; row++, y += r * 1.5) for (let x = (row % 2 ? r * .87 : 0) + 3; x < 512; x += r * 1.74) { q.beginPath(); for (let k = 0; k < 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3; q.lineTo(x + Math.cos(an) * r * .78, y + Math.sin(an) * r * .78); } q.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const evoGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(EVO.D / 2, 0); sh.lineTo(EVO.D / 2, -EVO.H); sh.lineTo(-EVO.D / 2, -(EVO.H + EVO.Hb) / 2); sh.lineTo(-EVO.D / 2, -(EVO.H - EVO.Hb) / 2); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: EVO.W - .03, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate((EVO.W - .03) / 2, 0, 0); return g; })();
const evoMat = material('#2c2f33', .3, .7), evoGrille = new THREE.MeshStandardMaterial({ map: hexTex, roughness: .8, metalness: .35, color: '#c8ccd2' }), evoPlate = material('#0b0c0d', .7, .4);
function evoBox(g) { // caja con origen en la arista superior delantera
  const b = new THREE.Mesh(evoGeo, evoMat); b.position.z = -EVO.D / 2; b.castShadow = true; g.add(b); // perfil trapezoidal (frente arriba en z = 0)
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(EVO.W - .05, EVO.H - .012), evoGrille); gr.position.set(0, -EVO.H / 2, .003); g.add(gr);
  for (const sx of [-1, 1]) { const x = sx * (EVO.W / 2 - .008);
    box(g, 'Herraje EVO20-M', [x, -EVO.H / 2, -.08], [.016, EVO.H + .01, .16], evoPlate);
    box(g, 'Herraje trasero', [x, -EVO.H / 2 + .01, -EVO.D + .12], [.016, EVO.Hb + .02, .1], evoPlate);
    for (const y of [-.04, -.24]) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .05, 8), M.steel); pin.rotation.z = Math.PI / 2; pin.position.set(x + sx * .02, y, -.05); g.add(pin); } }
  box(g, 'Módulo DSP/amp', [0, -(EVO.H) / 2, -EVO.D + .02], [.42, EVO.Hb - .04, .04], material('#2a2d31', .6, .4));
}
function lineArray(name, cx, topY, zc, n, rotY, detail, splay = .05, flat = 3) {
  const g = new THREE.Group(); g.name = name; g.position.set(cx, topY, zc); g.rotation.y = rotY; groups.audio.add(g);
  box(g, 'Bumper RF-EVO20', [0, .1, -EVO.D / 2 + .05], [EVO.W + .08, .07, EVO.D * .8], M.steel); rod(g, [-.25, .14, -.25], [0, .55, -.2], .02); rod(g, [.25, .14, -.25], [0, .55, -.2], .02);
  let ang = 0; const piv = new THREE.Vector3(0, 0, 0), ax = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) { if (i > flat) ang += splay; const b = new THREE.Group(); b.position.copy(piv); b.rotation.x = ang; g.add(b); evoBox(b);
    piv.add(new THREE.Vector3(0, -EVO.H, 0).applyAxisAngle(ax, ang)); }
  return info(g, name, detail);
}
for (const s of [-1, 1]) {
  const sd = s < 0 ? 'izquierdo' : 'derecho', trib = s < 0 ? 'Marquesina (poniente)' : 'Andes (oriente)';
  // PA principal: 8 cajas colgadas del truss frontal, por fuera del pilar interior de la Torre 1
  const cx = s * (XS + PA_DX), zc = T_FRONT + .3, top = TRY.frontal - .65;
  lineArray(`Line array ${sd}`, cx, top, zc, 8, -s * .03, `8 cajas IDEA EVO20-M (2 × 10" + motor, 626 × 278 × 570 mm) · PA principal · colgado del truss frontal junto a la Torre 1 · cubre la cancha, la mitad central de la tribuna ${trib} y la curva sur (caja superior apuntada a la curva)`, THREE.MathUtils.degToRad(2.5), 3);
  for (const dx of [-.25, .25]) rod(groups.audio, [cx + dx, TRY.frontal - .15, T_FRONT], [cx + dx * .3, top + .55, zc - .2], .012, chainMat, 6);
  // Outfill: 5 cajas por fuera de la pantalla lateral, abiertas ≈ 45° hacia la tribuna lateral
  const ox = s * OUT_X0, oz = T_FRONT + .3, otop = TY - .6;
  lineArray(`Outfill ${sd}`, ox, otop, oz, 5, s * .8, `5 cajas IDEA EVO20-M · outfill abierto ≈ 45° hacia la tribuna ${trib} · cubre el córner norte y el primer tercio de la tribuna`, THREE.MathUtils.degToRad(3), 2);
  rod(groups.audio, [ox, SIDE_TY - .15, SIDE_TZ], [ox, otop + .5, oz], .012, chainMat, 6);
}
// Torres de delay: Layher 1 × 1 módulo de 9 m sobre la cancha, a ≈ 88 m del escenario y x ±20 m (fuera de la línea de los postes del arco sur)
// 5 dB Technologies T8 por torre, abiertas ≈ 30° hacia su córner sur y la curva sur
const DLY_Z = ZF + 58, DLY_X = 26, DLY_H = 7, T8S = [.53 / EVO.W, .245 / EVO.H, .41 / EVO.D];
for (const s of [-1, 1]) {
  const sd = s < 0 ? 'izquierda' : 'derecha';
  layher.noFab = true; // torres de delay sin aforo
  layher(s * DLY_X, DLY_Z, 1, 1, DLY_H, `Torre de delay ${sd}`, `Layher 2,57 × 2,57 m · ${DLY_H} m · sin aforo · sobre la cancha a ${fmt(DLY_Z - ZF)} m del frente del escenario · x ${s < 0 ? '−' : '+'}${DLY_X} m`);
  layher.noFab = false;
  const ax = s * DLY_X + s * .6, az = DLY_Z + LAYHER / 2 + .55, ay = DLY_H - .35;
  rod(groups.structure, [s * DLY_X, DLY_H, DLY_Z + LAYHER / 2], [ax, DLY_H, az], .045); rod(groups.structure, [s * DLY_X, DLY_H - 1.6, DLY_Z + LAYHER / 2], [ax, DLY_H - .02, az], .03);
  const g = new THREE.Group(); g.name = `Delay ${sd}`; g.position.set(ax, ay, az); g.rotation.y = s * .57; groups.audio.add(g);
  box(g, 'Bumper T8', [0, .08, -.15], [.6, .06, .35], M.steel);
  let ang = 0; const piv = new THREE.Vector3(), axv = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < 5; i++) { if (i > 1) ang += THREE.MathUtils.degToRad(3); const b = new THREE.Group(); b.position.copy(piv); b.rotation.x = ang; g.add(b); const sc = new THREE.Group(); sc.scale.set(...T8S); b.add(sc); evoBox(sc); piv.add(new THREE.Vector3(0, -.245, 0).applyAxisAngle(axv, ang)); }
  const mainX = s * (XS + PA_DX), dist = Math.hypot(ax - mainX, az - (T_FRONT + .3)), ms = Math.round(dist / 343 * 1000 + 10);
  info(g, `Torre de delay ${sd} · 5 × dB Technologies T8`, `Line array de 5 T8 · a ${fmt(dist)} m del PA principal · abierta ≈ 33° · cubre el tercio sur de la tribuna ${s < 0 ? 'Marquesina' : 'Andes'} y entrega directo a la galería sur · delay de partida ≈ ${ms} ms (distancia / 343 + 10 ms) · ajustar con Smaart`);
}
// 14 subs dobles en LÍNEA RECTA con ARCO VIRTUAL de 8° (delays en el procesador de subs), todos mirando al frente
// 1,50 m de cono a cono (centro a centro) · traseras a 5 cm del borde del escenario · orden desde el centro:
// 2 dB Technologies DVA KS20 · por lado 2 AudioCenter K-LA218 · 2 IDEA Basso 36 · 2 MRS H218
const SUB = [1.25, .62, .85], SUB_SP = 1.5, SUB_Z0 = ZF + .05 + SUB[2] / 2;
const SUB_TYPES = ['dB Technologies DVA KS20', 'AudioCenter K-LA218 DSP', 'IDEA Basso 36', 'MRS H218'];
const SUB_DELAY = [0, .3, 1.2, 2.7]; // ms · arco virtual 8° por stack
const SUB_X = [];
for (let k = -3; k <= 3; k++) {
  const x = k * SUB_SP, z = SUB_Z0, type = SUB_TYPES[Math.abs(k)];
  SUB_X.push(x);
  for (let i = 0; i < 2; i++) {
    const o = box(groups.audio, 'Sub 2×18', [x, SUB[1] / 2 + i * SUB[1], z], SUB, M.black);
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .54), grilleMat); gr.position.z = SUB[2] / 2 + .002; o.add(gr);
    info(o, `Subwoofer · ${type}`, `Línea recta con arco virtual 8° · stack ${k + 4} de 7 (${k === 0 ? 'centro' : k < 0 ? 'izq' : 'der'}) · ${fmt(Math.abs(x))} m del eje · delay de arco ${fmt(SUB_DELAY[Math.abs(k)])} ms · 1,50 m de cono a cono · caja ${i + 1} de 2`);
  }
}

// ───────────────────────── FX: solo chispa fría (8 máquinas en el pit) ─────────────────────────
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), g = q.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,220,160,.9)'); g.addColorStop(1, 'rgba(255,160,60,0)'); q.fillStyle = g; q.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const sparkMat = new THREE.PointsMaterial({ map: dotTex, color: new THREE.Color('#ffe2b0').multiplyScalar(2.6), size: .2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
const sparkUnits = [], N_SPARK = 6;
function coldSpark(x, y, z, n) { // Máquina de chispa fría: caja negra, boquilla arriba, asa lateral y rejilla
  const g = new THREE.Group(); g.name = 'Máquina chispa fría'; g.position.set(x, y, z); groups.fx.add(g);
  box(g, 'Cuerpo', [0, .21, 0], [.3, .42, .3], M.body); box(g, 'Tapa', [0, .425, 0], [.292, .012, .292], material('#262a30', .6, .35));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, .014, 20), glow('#fff1d6', 1.3)); ring.position.set(.07, .434, .07); g.add(ring);
  for (const sx of [-1, 1]) { box(g, 'Asa', [sx * .151, .345, 0], [.006, .045, .15], M.black); box(g, 'Rejilla', [sx * .151, .15, .02], [.005, .2, .13], material('#0b0d10', .3, .9)); }
  const N = 180, pos = new Float32Array(N * 3).fill(-50), vel = Array.from({ length: N }, () => new THREE.Vector3()), life = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, sparkMat); pts.frustumCulled = false; pts.position.set(.07, .44, .07); g.add(pts);
  sparkUnits.push({ g, geo, pos, vel, life }); info(g, 'Máquina de chispa fría', `Chispa fría · ${n} de ${N_SPARK} · chorro de 2 a 4 m`);
}
// Láser 10 W RGB × 4: en la línea de cabezas del borde del sobrenivel (B · L · barra · L · B por lado), verticales hacia arriba entre los truss cenital y contra; el haz termina en la tela del techo
// (abanico que gira sobre la vertical, nunca bajo ~60° → no barre al público ni quema sensores de cámara)
const laserUnits = [], LASER_COLS = ['#19ff5a', '#ff2a4a', '#2f7bff', '#ff2fd0'];
function laser(x, y, z, n, side, len = 6.4) {
  const g = new THREE.Group(); g.name = 'Láser 10 W'; g.position.set(x, y, z); groups.lights.add(g);
  box(g, 'Cuerpo láser', [0, .12, 0], [.34, .22, .4], M.black); box(g, 'Base', [0, .01, 0], [.42, .02, .46], M.steel); box(g, 'Lira', [0, .05, 0], [.4, .1, .44], M.body);
  const ap = new THREE.Mesh(new THREE.CircleGeometry(.03, 12), glow('#7dff9a', 2)); ap.rotation.x = -Math.PI / 2; ap.position.set(0, .232, .08); g.add(ap);
  const fan = new THREE.Group(); fan.position.set(0, .24, .08); g.add(fan); const mats = [];
  for (let i = 0; i < 9; i++) { const m = new THREE.MeshBasicMaterial({ color: '#19ff5a', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const l = new THREE.Mesh(new THREE.CylinderGeometry(.006, .012, len, 4, 1, true), m); l.geometry.translate(0, len / 2, 0); l.rotation.z = (i - 4) * .1; l.raycast = () => {}; l.frustumCulled = false; fan.add(l); mats.push(m); }
  laserUnits.push({ fan, mats, ap, side, k: n }); info(g, 'Láser 10 W RGB', `${n} de 4 · línea de cabezas del sobrenivel ${side < 0 ? 'izq' : 'der'} · vertical hacia el techo, abanico hacia los lados · nunca al público ni a las cámaras`);
}
if (0) mirror([2.95, 5.0]).forEach((x, j) => laser(x, DECK + SN_H, SN_Z - .3, j + 1, Math.sign(x), H + .15 - (DECK + SN_H + .24)));
// FX delante de los monitores, en el borde del escenario: S C S | S C S (6 chispas frías + 4 jet CO₂ LED, en espejo)
const LIP_Z = ZF - .25, SPARK_X = [], CO2_X = []; // sin máquinas de efectos (evento evangélico)
SPARK_X.forEach((x, j) => coldSpark(x, DECK, LIP_Z, j + 1));
const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(235,240,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const co2Mat = new THREE.PointsMaterial({ map: smokeTex, color: new THREE.Color('#eef3ff'), size: .9, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
const co2Units = [], N_CO2 = 4, co2Led = new THREE.MeshBasicMaterial({ color: '#b04cff', toneMapped: false });
function co2Jet(x, y, z, n) { // Jet CO₂ LED: base negra, cabezal inclinado con 12 LEDs y cañón apuntando arriba
  const g = new THREE.Group(); g.name = 'Jet CO₂ LED'; g.position.set(x, y, z); groups.fx.add(g);
  box(g, 'Base', [0, .02, 0], [.34, .04, .3], M.black); for (const sx of [-1, 1]) box(g, 'Lateral', [sx * .15, .2, 0], [.03, .34, .28], M.body);
  const hd = new THREE.Group(); hd.position.set(0, .36, 0); hd.rotation.x = -.55; g.add(hd);
  box(hd, 'Cabezal', [0, 0, 0], [.3, .26, .3], M.body);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.022, 12), co2Led); l.position.set(-.1 + c * .066, -.08 + r * .07, .151); hd.add(l); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .4, 14), M.black); tube.position.set(0, .3, -.02); hd.add(tube);
  const conn = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .08, 12), M.steel); conn.rotation.z = Math.PI / 2; conn.position.set(.19, .14, 0); g.add(conn);
  const N = 220, pos = new Float32Array(N * 3).fill(-50), vel = Array.from({ length: N }, () => new THREE.Vector3()), life = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, co2Mat); pts.frustumCulled = false; pts.position.set(0, .82, .2); g.add(pts);
  co2Units.push({ g, geo, pos, vel, life }); info(g, 'Jet CO₂ LED', `Cañón de CO₂ con 12 LED RGB · ${n} de ${N_CO2} · chorro vertical de 6 a 8 m`);
}
CO2_X.forEach((x, j) => co2Jet(x, DECK, LIP_Z, j + 1));

// ───────────────────────── Banda en vivo (silueta) ─────────────────────────
const bandG = new THREE.Group(); bandG.name = 'BANDA'; root.add(bandG);
const skin = material('#0d1016', .1, .7), gearMat = material('#1a1d22', .45, .45), cymMat = material('#b8953e', .9, .25), drumShell = material('#23262c', .5, .35), headMat = material('#d8d4c8', .1, .6);
const band = [];
function musician(x, z, rotY = 0, opts = {}) { // silueta de músico parado (o sentado)
  const g = new THREE.Group(); g.position.set(x, opts.y ?? DECK, z); g.rotation.y = rotY; bandG.add(g);
  const legH = opts.seated ? .45 : .88;
  if (opts.seated) { for (const sx of [-1, 1]) { rod(g, [sx * .1, .45, 0], [sx * .1, .45, .38], .06, skin, 8); rod(g, [sx * .1, .45, .38], [sx * .12, 0, .42], .055, skin, 8); } box(g, 'Banqueta', [0, .22, -.02], [.36, .44, .36], gearMat); }
  else for (const sx of [-1, 1]) rod(g, [sx * .1, 0, 0], [sx * .09, legH, 0], .065, skin, 10);
  const body = new THREE.Group(); body.position.y = legH; g.add(body);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.19, .42, 6, 14), skin); torso.position.y = .32; torso.scale.z = .7; body.add(torso);
  const neck = new THREE.Group(); neck.position.y = .64; body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 20, 14), skin); head.position.y = .14; neck.add(head);
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-.2, .5, 0); armR.position.set(.2, .5, 0); body.add(armL, armR);
  const r = { g, body, neck, armL, armR, ph: rnd() * 6, kind: opts.kind, baseY: g.position.y };
  band.push(r); return r;
}
function arm(pivot, a, b) { rod(pivot, [0, 0, 0], a, .04, skin); rod(pivot, a, b, .035, skin); const h = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), skin); h.position.set(...b); pivot.add(h); }
function guitar(r, bass = false) {
  const gt = new THREE.Group(); gt.position.set(.02, .2, .2); gt.rotation.z = .95; r.body.add(gt);
  box(gt, 'Cuerpo guitarra', [0, -.08, 0], [.34, .44, .07], gearMat); rod(gt, [0, .12, 0], [0, bass ? .98 : .82, 0], .025, material('#3a2a1c', .1, .7), 6); box(gt, 'Clavijero', [0, bass ? 1.02 : .86, 0], [.08, .14, .04], gearMat);
  rod(r.body, [-.18, .55, .02], [.2, .1, .14], .012, M.black, 4); // correa
  arm(r.armL, [-.08, -.2, .2], [-.22, -.12, .5]); arm(r.armR, [.04, -.25, .12], [-.02, -.36, .26]);
}
function keyboard(x, z, y = DECK) { const g = new THREE.Group(); g.position.set(x, y, z); bandG.add(g); for (const dx of [-.38, .38]) { rod(g, [dx - .15, 0, -.15], [dx + .15, .9, .15], .018, M.steel); rod(g, [dx + .15, 0, -.15], [dx - .15, .9, .15], .018, M.steel); }
  box(g, 'Teclado', [0, .95, 0], [1.25, .1, .36], gearMat); const keys = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .16), material('#e8e6e0', .1, .5)); keys.rotation.x = -Math.PI / 2; keys.position.set(0, 1.005, .07); g.add(keys); info(g, 'Teclado', 'Teclado sobre soporte en X'); }
function amp(x, z, y = DECK) { const o = box(bandG, 'Amplificador', [x, y + .38, z], [.75, .76, .36], M.black); box(bandG, 'Rejilla amp', [x, y + .32, z + .185], [.66, .5, .01], material('#1c2229', .2, .8)); info(o, 'Amplificador', 'Cabezal + caja de guitarra'); }
function wedge(x, z) { const o = box(bandG, 'Monitor de piso', [x, DECK + .17, z], [.6, .34, .45], M.black); o.rotation.x = -.45; info(o, 'Monitor de piso', 'Retorno para la banda'); }
function micStand(x, z, h = 1.55) { const g = new THREE.Group(); g.position.set(x, DECK, z); bandG.add(g); for (let i = 0; i < 3; i++) { const a = i * 2.09; rod(g, [0, .05, 0], [Math.cos(a) * .25, 0, Math.sin(a) * .25], .01, M.black, 4); } rod(g, [0, 0, 0], [0, h, 0], .012, M.black, 5); rod(g, [0, h, 0], [0, h + .06, .22], .01, M.black, 4); box(g, 'Micrófono', [0, h + .08, .26], [.04, .04, .14], M.steel); }
// ───────────────────────── Distribución del escenario (coro 80 aniversario) ─────────────────────────
// Cuerpo 1 (1,5 m): altar/púlpito al centro y sillones a los lados · Cuerpos 2-3 (1,5 m): director, orquesta de cuerdas, vientos y solistas
// Cuerpos 4-5 (2,0 m): coro en gradas a los lados, batería, congas, teclados, guitarra y bajo al centro
const woodMat = material('#a0703a', .1, .55), redSeat = material('#9e1b22', .1, .55), goldMat = material('#c9a04a', .85, .3);
function armchair(x, z, y = DECK) { const g = new THREE.Group(); g.position.set(x, y, z); bandG.add(g);
  box(g, 'Asiento', [0, .45, 0], [.62, .14, .58], redSeat); box(g, 'Respaldo', [0, .95, -.26], [.62, .9, .12], redSeat); for (const sx of [-1, 1]) box(g, 'Brazo', [sx * .33, .62, 0], [.08, .34, .56], goldMat);
  for (const sx of [-.26, .26]) for (const sz of [-.24, .24]) box(g, 'Pata', [sx, .19, sz], [.05, .38, .05], goldMat); info(g, 'Sillón', 'Cuerpo 1 (1,5 m) · autoridades / pastores'); }
{ const g = new THREE.Group(); g.position.set(0, DECK, ZF - 1.4); bandG.add(g); box(g, 'Púlpito', [0, .58, 0], [.7, 1.16, .5], woodMat); box(g, 'Atril', [0, 1.2, .05], [.78, .08, .62], woodMat); box(g, 'Base', [0, .04, 0], [.9, .08, .7], woodMat);
  rod(g, [0, 1.24, .2], [0, 1.45, .32], .008, M.black, 4); info(g, 'Altar / púlpito', 'Cuerpo 1 · 1,5 m · al centro del escenario'); }
for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) armchair(sd * (2.0 + i * .7), ZF - 1.6);
// Cuerpos 2-3 (1,5 m)
{ const m = musician(0, Z12 - .9, Math.PI, { y: D2, kind: 'voice' }); arm(m.armL, [-.12, .2, .15], [-.25, .45, .2]); arm(m.armR, [.12, .2, .15], [.25, .45, .2]); info(m.g, 'Director', 'Cuerpos 2-3 · 2,0 m · dirige al coro y la orquesta'); }
function seatedGuitar(x, z) { const m = musician(x, z, 0, { y: D2, seated: true, kind: 'keys' }); const gt = new THREE.Group(); gt.position.set(.02, .2, .22); gt.rotation.z = 1.2; m.body.add(gt); box(gt, 'Guitarra acústica', [0, -.06, 0], [.34, .44, .09], woodMat); rod(gt, [0, .16, 0], [0, .7, 0], .022, material('#3a2a1c', .1, .7), 6);
  arm(m.armL, [-.08, -.2, .2], [-.22, -.12, .45]); arm(m.armR, [.04, -.25, .12], [-.02, -.36, .26]); info(m.g, 'Orquesta de cuerdas', 'Guitarras y mandolinas · cuerpos 2-3 (2,0 m)'); }
for (const sd of [-1, 1]) for (const [zz, n] of [[Z12 - .8, 5], [Z12 - 1.8, 5]]) for (let i = 0; i < n; i++) seatedGuitar(sd * (3.0 + i * .95), zz);
function brass(x, z, k) { const m = musician(x, z, 0, { y: D2, kind: 'voice' }); arm(m.armL, [-.1, .05, .22], [-.04, .18, .36]); arm(m.armR, [.1, .05, .22], [.04, .18, .36]);
  const h = new THREE.Group(); h.position.set(0, .82, .38); m.body.add(h); const bell = new THREE.Mesh(new THREE.CylinderGeometry(k === 'trombón' ? .1 : .07, .02, k === 'trombón' ? .7 : .45, 12), goldMat); bell.rotation.x = Math.PI / 2; bell.position.z = .2; h.add(bell); info(m.g, k, 'Vientos · cuerpos 2-3 (2,0 m)'); }
[-3.4, -2.4, -1.4, -.45, .45, 1.4, 2.4, 3.4].forEach((x, i) => brass(x, Z23 + 1.55, ['saxo', 'saxo', 'trompeta', 'trombón', 'trombón', 'trompeta', 'saxo', 'saxo'][i]));
for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const x = sd * (3.4 + i * 1.15), m = musician(x, Z23 + .55, 0, { y: D2, kind: 'voice' }); arm(m.armL, [-.12, -.05, .2], [-.05, .12, .3]); arm(m.armR, [.1, .3, .05], [.16, .62, .08]); info(m.g, sd < 0 ? 'Solista (voz)' : 'Solista (voz)', 'Cuerpos 2-3 · 2,0 m · con acordeón y micrófono'); }
// Cuerpos 4-5 (2,0 m): coro en gradas (3 escalones de 0,3 m) a ambos lados
for (const sd of [-1, 1]) { const x0 = sd * 5.0;
  for (let r = 0; r < 3; r++) box(bandG, 'Grada coro', [x0, D3 + (r + 1) * .3 / 2, Z23 - 1.0 - r * 1.0 - .5], [5.4, (r + 1) * .3, 1.0], M.deck);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { const ry = D3 + Math.min(r, 3) * .3, m = musician(x0 - 2.3 + i * .62 + (r % 2) * .25, Z23 - .5 - r * 1.0, 0, { y: ry, kind: 'keys' }); m.g.scale.setScalar(.92); if (r === 0 && i === 4) info(m.g, 'Coro', `Coro ${sd < 0 ? 'izquierdo' : 'derecho'} · 4 filas × 8 · gradas de 0,3 m sobre los cuerpos 4-5 (2,5 m)`); } }
// Centro de los cuerpos 4-5: batería, congas, teclados, guitarra eléctrica y bajo
const DR_Z = ZB + 1.6;
{ const g = new THREE.Group(); g.position.set(-.9, D3, DR_Z + .45); bandG.add(g);
  const drum = (r, h, p, rx = 0) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), drumShell); d.position.set(...p); d.rotation.x = rx; g.add(d); const hd = new THREE.Mesh(new THREE.CircleGeometry(r * .96, 24), headMat); if (rx) { hd.position.set(p[0], p[1], p[2] + h / 2 + .002); } else { hd.rotation.x = -Math.PI / 2; hd.position.set(p[0], p[1] + h / 2 + .002, p[2]); } g.add(hd); };
  drum(.28, .4, [0, .3, .35], Math.PI / 2); drum(.18, .15, [-.35, .62, .25]); drum(.13, .18, [-.12, .82, .28]); drum(.14, .18, [.16, .82, .28]); drum(.2, .35, [.45, .45, .1]);
  const cym = (x, y, z, r = .22) => { rod(g, [x, 0, z], [x, y, z], .012, M.steel, 5); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .96, .01, 24), cymMat); c.position.set(x, y, z); c.rotation.x = .25; g.add(c); };
  cym(-.62, .92, .2, .17); cym(-.55, 1.35, .4); cym(.6, 1.4, .35, .25); info(g, 'Batería', 'Cuerpos 4-5 · 2,5 m'); }
const drummer = musician(-.9, DR_Z - .1, 0, { y: D3, seated: true, kind: 'drums' });
arm(drummer.armL, [-.06, -.22, .2], [-.12, -.12, .42]); arm(drummer.armR, [.06, -.22, .2], [.14, -.12, .42]);
{ const g = new THREE.Group(); g.position.set(1.2, D3, DR_Z + .3); bandG.add(g); for (const [x, h] of [[-.2, .8], [.2, .75]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.15, .12, h, 16), woodMat); c.position.set(x, h / 2, 0); g.add(c); } info(g, 'Congas', 'Cuerpos 4-5 · 2,5 m'); }
for (const x of [-1.6, 1.6]) { keyboard(x, Z23 - .7, D3); const m = musician(x, Z23 - 1.3, 0, { kind: 'keys', y: D3 }); arm(m.armL, [-.05, -.2, .25], [-.2, -.05, .5]); arm(m.armR, [.05, -.2, .25], [.2, -.05, .5]); info(m.g, 'Tecladista', 'Cuerpos 4-5 · 2,5 m'); }
for (const [x, bass] of [[-2.4, false], [-1.5, true], [2.6, false]]) { const m = musician(x, Z23 - 2.2, 0, { kind: 'guitar', y: D3 }); guitar(m, bass); info(m.g, bass ? 'Bajista' : 'Guitarrista', 'Cuerpos 4-5 · 2,5 m'); }
for (const x of [-4.5, -1.5, 1.5, 4.5]) wedge(x, ZF - .45);
const dynLights = []; const addLight = (l, parent = scene) => { l.userData.base = l.intensity; dynLights.push(l); parent.add(l); if (l.target) parent.add(l.target); return l; };
{ const sp = new THREE.SpotLight('#ffcf9a', 45, 16, .6, .6, 1.3); sp.position.set(0, 8.5, 5); sp.position.multiplyScalar(VIS); sp.target.position.set(0, (DECK + .8) * VIS, .5); addLight(sp); }

// ───────────────────────── FOH (Layher 2 × 2 módulos, aforado) + pasillo técnico ─────────────────────────
// Escala real (fuera del ×VIS del escenario): el frente del FOH queda a 20 m del borde del escenario
const FOH_W = 2 * LAYHER, FOH_D = 2 * LAYHER, FOH_DECK = .6, FOH_H = 3.0, FOH_DIST = 25;
const FOH_ZF = ZF * VIS + FOH_DIST, FOH_ZB = FOH_ZF + FOH_D, FOH_ZC = FOH_ZF + FOH_D / 2;
const PAS_W = 2.0, PAS_Z0 = (ZF + 2.5) * VIS;                       // pasillo técnico: de la valla del pit al FOH, 2 m de ancho
const fohG = new THREE.Group(); fohG.name = 'FOH'; root.add(fohG);
{
  const g = new THREE.Group(); fohG.add(g); const xs = [-FOH_W / 2, 0, FOH_W / 2], zs = [FOH_ZF, FOH_ZC, FOH_ZB];
  for (const x of xs) for (const z of zs) rod(g, [x, 0, z], [x, FOH_H, z], .048);
  for (const y of [.1, FOH_DECK - .05, 2.1, FOH_H]) { for (const z of zs) rod(g, [-FOH_W / 2, y, z], [FOH_W / 2, y, z], .038); for (const x of xs) rod(g, [x, y, FOH_ZF], [x, y, FOH_ZB], .038); }
  for (const x of [-FOH_W / 2, FOH_W / 2]) for (let j = 0; j < 2; j++) rod(g, [x, FOH_DECK, zs[j]], [x, FOH_H, zs[j + 1]], .026);
  for (let i = 0; i < 2; i++) rod(g, [xs[i], FOH_DECK, FOH_ZB], [xs[i + 1], FOH_H, FOH_ZB], .026);
  box(g, 'Piso FOH', [0, FOH_DECK, FOH_ZC], [FOH_W, .06, FOH_D], M.deck);
  box(g, 'Techo FOH', [0, FOH_H + .04, FOH_ZC], [FOH_W + .3, .08, FOH_D + .3], M.black);
  bake(g); info(g, 'FOH · Layher', `Layher 2 × 2 módulos = ${fmt(FOH_W)} × ${fmt(FOH_D)} m · piso a ${fmt(FOH_DECK)} m · ${fmt(FOH_H)} m de alto · aforado en costados y atrás · a ${FOH_DIST} m del escenario`);
  const fm = fabricMat.clone(); fm.map = fabricTex.clone(); fm.map.needsUpdate = true; fm.map.repeat.set(5, 1); fm.side = THREE.DoubleSide;
  const cloth = (n, p, sz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...sz), fm); o.name = 'Aforado FOH · ' + n; o.position.set(...p); o.castShadow = o.receiveShadow = true; fohG.add(o); return o; };
  for (const sd of [-1, 1]) cloth(sd < 0 ? 'izq' : 'der', [sd * (FOH_W / 2 + .06), FOH_H / 2, FOH_ZC], [.02, FOH_H, FOH_D + .1]);
  cloth('atrás', [0, FOH_H / 2, FOH_ZB + .06], [FOH_W + .14, FOH_H, .02]);
  cloth('faldón frente', [0, FOH_DECK / 2, FOH_ZF - .06], [FOH_W + .14, FOH_DECK, .02]);
  cloth('baranda frente', [0, FOH_DECK + .55, FOH_ZF - .06], [FOH_W + .14, 1.1, .02]);
  // escalera de acceso atrás
  const st = new THREE.Group(); fohG.add(st); for (let k = 0; k < 3; k++) box(st, 'Peldaño', [FOH_W / 2 - .7, (k + 1) * .19, FOH_ZB + .3 + (2 - k) * .28], [.9, .05, .28], M.steel);
  // mesas, consolas y operadores
  const desk = (x, w, label, detail, scr) => { const z = FOH_ZF + 1.0; box(fohG, 'Mesa', [x, FOH_DECK + .72, z], [w, .05, .8], M.plat);
    for (const dx of [-w / 2 + .05, w / 2 - .05]) for (const dz of [-.35, .35]) box(fohG, 'Pata', [x + dx, FOH_DECK + .36, z + dz], [.04, .72, .04], M.steel);
    const c = box(fohG, label, [x, FOH_DECK + .8, z], [w - .2, .1, .6], M.body); c.rotation.x = -.12; info(c, label, detail);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(w - .4, .25), M.display); d.rotation.x = -Math.PI / 2 + .3; d.position.set(x, FOH_DECK + .86, z - .05); fohG.add(d);
    if (scr) { const m = box(fohG, 'Monitor', [x + w / 2 - .35, FOH_DECK + 1.05, z + .2], [.55, .35, .04], M.black); const sc = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), glow('#3fa9ff', .9)); sc.position.set(x + w / 2 - .35, FOH_DECK + 1.05, z + .175); sc.rotation.y = Math.PI; fohG.add(sc); } };
  desk(-1.25, 1.9, 'Consola de audio', 'FOH · mezcla de sala y retornos', true);
  desk(1.25, 1.6, 'Consola de iluminación', 'FOH · control DMX / Art-Net de 7 universos', true);
  for (const x of [-1.25, 1.25]) { const m = musician(x, FOH_ZF + 1.75, Math.PI, { y: FOH_DECK, kind: 'keys' }); bandG.remove(m.g); fohG.add(m.g); band.splice(band.indexOf(m), 1); info(m.g, 'Operador FOH', x < 0 ? 'Sonidista' : 'Iluminador'); }
  // rack y tótem de luz de trabajo
  box(fohG, 'Rack', [-FOH_W / 2 + .4, FOH_DECK + .45, FOH_ZB - .5], [.6, .9, .6], M.black);
}
{ // pasillo técnico vallado (2 m) de la valla del pit al FOH + bandeja de cables
  const g = new THREE.Group(); fohG.add(g);
  for (const sd of [-1, 1]) { const x = sd * (PAS_W / 2 + .05);
    for (let z = PAS_Z0; z <= FOH_ZF + .01; z += 1.25) box(g, 'Valla pasillo', [x, .55, z], [.07, 1.1, .05], M.steel);
    rod(g, [x, .95, PAS_Z0], [x, .95, FOH_ZF], .045); rod(g, [x, .2, PAS_Z0], [x, .2, FOH_ZF], .03); }
  box(g, 'Bandeja de cables', [0, .05, (PAS_Z0 + FOH_ZF) / 2], [.5, .1, FOH_ZF - PAS_Z0], material('#d8b21c', .3, .6));
  fohG.add(bake(g)); info(g, 'Pasillo técnico', `Vallado a ambos lados · ${fmt(PAS_W)} m de ancho · ${fmt(FOH_ZF - PAS_Z0)} m desde la valla del pit hasta el FOH · bandeja de cables (multipar audio + DMX)`);
  const mesh = new THREE.MeshBasicMaterial({ color: '#9aa6ab', transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false });
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(FOH_ZF - PAS_Z0, 1.0), mesh); p.rotation.y = Math.PI / 2; p.position.set(sd * (PAS_W / 2 + .05), .6, (PAS_Z0 + FOH_ZF) / 2); fohG.add(p); }
}

// ───────────────────────── Público: 600 personas en la cancha + tribunas abiertas desde los córners norte hacia el sur ─────────────────────────
{
  const person = arms => { const parts = [new THREE.CapsuleGeometry(.21, .85, 3, 8).translate(0, .7, 0), new THREE.SphereGeometry(.13, 10, 8).translate(0, 1.47, 0)]; if (arms) for (const s of [-1, 1]) { const a = new THREE.CylinderGeometry(.045, .045, .72, 6); a.rotateZ(s * -.35); a.translate(s * .32, 1.62, 0); parts.push(a); } return mergeGeometries(parts.map(p => p.toNonIndexed())); };
  const mat = material('#0b0f18', .1, .75), N = 600, instA = new THREE.InstancedMesh(person(false), mat, N), instB = new THREE.InstancedMesh(person(true), mat, N);
  let a = 0, b = 0, n = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), phones = [];
  for (let i = 0; n < N && i < 40000; i++) {
    const z = ZF + 3.6 + Math.pow(rnd(), 1.1) * 26, spread = Math.min(17, 12 + (z - ZF) * .25), x = (rnd() * 2 - 1) * spread, s = .82 + rnd() * .2;
    if ((Math.abs(x) < PAS_W / 2 + .45 && z < FOH_ZF) || (Math.abs(x) < FOH_W / 2 + .8 && z > FOH_ZF - .8 && z < FOH_ZB + 1.6)) continue; // pasillo técnico y FOH libres
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - .5) * .6); m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s)); n++;
    if (rnd() < .42) { instB.setMatrixAt(b++, m4); if (rnd() < .07) phones.push([x + .3 * s, 1.95 * s, z - .05]); } else instA.setMatrixAt(a++, m4);
  }
  instA.count = a; instB.count = b; groups.crowd.add(instA, instB); info(instA, 'Público en cancha', '≈ 600 personas frente al escenario'); info(instB, 'Público en cancha', '≈ 600 personas frente al escenario');
  const ph = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .09, .02), glow('#dfe9ff', 1.2), phones.length); phones.forEach((p, i) => ph.setMatrixAt(i, m4.makeTranslation(...p))); groups.crowd.add(ph);
  // Tribunas: público sentado fila por fila (curva norte, detrás del escenario, cerrada)
  const seated = mergeGeometries([new THREE.CapsuleGeometry(.2, .4, 2, 6).translate(0, .5, 0), new THREE.SphereGeometry(.12, 7, 5).translate(0, .98, 0)].map(p => p.toNonIndexed()));
  const pts = []; for (let i = 1; i < ROWS; i++) { const r = ST_X0 + i * ROW_D + ROW_D * .4, y = ST_FRONT_H + (i - 1) * ROW_H; if (i === 11) continue;
    for (const p of ovalShape(r).getSpacedPoints(Math.round(ovalLen(r) / .62))) if (p.y > GOAL_Z - 4 && rnd() < .5) pts.push([p.x, y, p.y]); }
  const st = new THREE.InstancedMesh(seated, material('#141a26', .1, .8), pts.length); pts.forEach(([x, y, z], i) => st.setMatrixAt(i, m4.makeTranslation(x, y, z))); groups.crowd.add(st);
  info(st, 'Público en tribunas', `≈ ${Math.round(pts.length / 100) * 100} personas en Andes, Marquesina y curva sur (referencial) · curva norte cerrada`);
}

// ───────────────────────── Iluminación general ─────────────────────────
scene.add(new THREE.HemisphereLight('#3a4a80', '#0a100a', .38));
const moon = new THREE.DirectionalLight('#9fb6ff', .55); moon.position.set(-14, 24, 20); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -34, right: 34, top: 28, bottom: -16 }); scene.add(moon);
const sunset = new THREE.DirectionalLight('#3a4f8a', .25); sunset.position.set(30, 8, -40); scene.add(sunset);
addLight(new THREE.PointLight('#21bfff', 80, 28)).position.set(0, 8, 6); addLight(new THREE.PointLight('#ff8b3c', 90, 25)).position.set(0, 5, 3);
{ const sp = new THREE.SpotLight('#dfe8ff', 60, 50, .45, .6, 1.2); sp.position.set(0, 10, 26); sp.target.position.set(0, 5, -3); addLight(sp); }
for (const s of [-1, 1]) addLight(new THREE.PointLight('#ff9a4a', 50, 14), groups.lights).position.set(s * (X1 + LAYHER), 5, ZF + 2);

// ───────────────────────── Programas de show ─────────────────────────
const programs = [
  { name: 'Abanico', color: ['#5aa8ff'], wash: ['#39b6ff', '#6a5cff'] },
  { name: 'Barrido', color: ['#dfeaff'], wash: ['#e8f0ff', '#9fd0ff'] },
  { name: 'Tijera', color: ['#6a5cff', '#3fb4ff'], wash: ['#7a4dff', '#23d2ff'] },
  { name: 'Al público', color: ['#46d6ff'], wash: ['#00e0ff', '#ff3fd0'] },
  { name: 'Ámbar', color: ['#ffb04a'], wash: ['#ffb04a', '#ff7a2a'] },
  { name: 'Profundidad', color: ['#ff3fd0', '#46d6ff'], wash: ['#ff3fd0', '#8a5cff'] },
  { name: 'Apertura', color: ['#ffffff', '#46d6ff'], wash: ['#39b6ff', '#2fb34a'] },
  { name: 'Tijera lateral', color: ['#2fb34a', '#46d6ff'], wash: ['#2fb34a', '#39b6ff'] },
  { name: 'Foto · tijera', color: ['#5aa8ff', '#8a6bff'], wash: ['#39b6ff', '#7a4dff'], still: true }
];
let program = 3; // por defecto: "Al público"
const ROW_ORDER = { piso: 0, cenital: 1, contra: 2, frontal: 3 }; // drop: piso → cenital → contra → frontal → público
const wT = new THREE.Vector3(), wP = new THREE.Vector3(), clock = new THREE.Clock(); let lastT = 0; const fxState = { spark: { until: -1, hold: false }, co2: { until: -1, hold: false } };
const tgt = new THREE.Vector3();
function beamTarget(fx, t, out) {
  const p = programs[program].name, i = fx.i, par = i % 2 ? 1 : -1, x0 = fx.x || 0, g = fx.g.getWorldPosition(_wp); let tx, tz, ty = fx.floor ? 7 : 1.3;
  if (fx.crown) { tx = x0 * 2.2 + Math.sin(t * .6 + i * .4) * 8; tz = 28 + Math.cos(t * .5 + i) * 6; ty = 12; if (p === 'Foto · tijera') { tx = x0 * 2 + par * 10; tz = 30; } return out.set(tx - g.x, ty - g.y, tz - g.z); }
  if (fx.step) { // bandejas laterales: abanico (orillas afuera, centrales al centro) + pan sinusoidal que abre, cierra y cruza
    const sd = fx.side, k = fx.k, fan = sd * (1.5 - k); // k 0 = orilla exterior … 3 = orilla interior → +1,5 … -1,5
    if (p === 'Tijera lateral' || p === 'Tijera') { const sw = Math.sin(t * 1.2 + k * .35); tx = g.x - sd * (6 + k * 3) * sw; tz = 16; ty = 5 + k; }
    else { const pan = p === 'Foto · tijera' ? 1 : Math.sin(t * (p === 'Apertura' ? .9 : .7) + (p === 'Barrido' ? g.x * .05 : 0)); tx = g.x + fan * 7 * pan; tz = 16; ty = 6; }
    return out.set(tx - g.x, ty - g.y, tz - g.z);
  }
  if (p === 'Foto · tijera') { tx = x0 * .5 + par * 9; tz = 18; }
  else if (p === 'Tijera') { tx = x0 * .4 + par * Math.sin(t * 1.3) * 12; tz = 18; }
  else if (p === 'Barrido') { tx = x0 * .3 + Math.sin(t * .9) * 16; tz = 18 + Math.cos(t * .45) * 3; }
  else if (p === 'Al público') { tx = x0 * .5 + Math.sin(t * .8 + i * .45) * 8; tz = 16 + Math.sin(t * 1.1 + i) * 6; }
  else if (p === 'Profundidad') { const r = fx.floor ? 0 : ROW_ORDER[fx.row] ?? 1, ph = ((t * .5 - r * .22) % 1 + 1) % 1; tx = x0 * 1.3; tz = 6 + ph * 26; ty = fx.floor ? 14 - ph * 8 : 1.3; }
  else { tx = x0 * 1.25 + Math.sin(t * .5 + i * .7) * 3; tz = 20 + Math.sin(t * .6 + i) * 3; } // Abanico / Ámbar
  return out.set(tx - g.x, ty - g.y, tz - g.z);
}
function washTarget(fx, t, out) {
  const p = programs[program].name, k = fx.k, bx = THREE.MathUtils.clamp(fx.bx * 1.6, -24, 24), par = k % 2 ? 1 : -1;
  if (fx.floor) { const s = p === 'Foto · tijera' ? 0 : Math.sin(t * .9 + k * .5); return out.set(fx.bx * 2.2 + s * 4 + (p === 'Foto · tijera' ? par * 4 : 0), 16, 10 + Math.cos(t * .7 + k) * 3); }
  if (p === 'Foto · tijera') return out.set(bx * .55 + par * 7, 1, 18);
  if (p === 'Barrido') return out.set(Math.sin(t * .8 + k * .08) * 20, 1, 17 + Math.cos(t * .4) * 3);
  if (p === 'Tijera') return out.set(par * Math.sin(t * 1.1) * 16, 1, 16 + Math.cos(t * 1.1) * 4);
  if (p === 'Al público') return out.set(bx * .6 + Math.cos(t * 1.4 + k) * 5, 1, 18 + Math.sin(t * 1.4 + k) * 5);
  if (p === 'Ámbar') return out.set(bx * .9, 1, 15 + Math.sin(t * .4 + k) * 3);
  if (p === 'Profundidad') { const r = fx.row ? ROW_ORDER[fx.row] : 0, ph = ((t * .5 - r * .22) % 1 + 1) % 1; return out.set(bx, 1, 8 + ph * 26); }
  return out.set(bx + Math.sin(t * .5 + k * .6) * 5, 1, 16 + Math.sin(t * .35 + k) * 6);
}
function applyProgramColors() {
  const cols = programs[program].color;
  beamFx.forEach((fx, k) => { const c = new THREE.Color(fx.crown ? '#ffc680' : cols[k % cols.length]); if (programs[program].name === 'Ámbar') c.set('#ffb04a'); fx.cone.material.uniforms.uColor.value.copy(c); fx.lens.material.color.copy(c).multiplyScalar(2.4); });
  const wc = programs[program].wash; washFx.forEach((fx, k) => { const c = new THREE.Color(wc[k % wc.length]); fx.cone.material.uniforms.uColor.value.copy(c); fx.lens.material.color.copy(c).multiplyScalar(1.9); });
  document.getElementById('show').textContent = `Show: ${programs[program].name}`;
}

function setGroupVisible(key, v) { groups[key].visible = v; }
// Escala de visualización: el escenario crece ×VIS; equipos, parlantes, músicos y máquinas conservan su tamaño real
for (const g of [groups.deck, groups.structure, groups.fabric, groups.led, groups.lights, groups.audio, groups.fx, groups.scenic, bandG]) g.scale.setScalar(VIS);
for (const g of [groups.lights, groups.fx]) g.children.forEach(o => { if (o.isGroup) o.scale.multiplyScalar(1 / VIS); });
groups.audio.children.forEach(o => { if (o.isGroup) o.scale.multiplyScalar(1 / VIS); });
bandG.children.forEach(o => { if (o.isGroup) o.scale.multiplyScalar(1 / VIS); });
window.__stage = { camera, controls, scene, renderer };

// ───────────────────────── Vistas y UI ─────────────────────────
const views = {
  frontal: [[0, 9.5, 58], [0, 7, 0], `Vista frontal · ${fmt(2 * FRONT_HALF)} m de truss frontal`],
  aerea: [[42, 32, 52], [0, 6, 0], 'Vista aérea · estructura y profundidad'],
  lateral: [[52, 11, 2], [0, 6.5, -2], 'Vista lateral · escenario 12,85 m de fondo en 3 niveles · Layher de 10 m'],
  planta: [[0, 66, .5], [0, 0, -2], 'Vista en planta · escenario 15,42 × 12,85 m'],
  altar: [[8, 5.5, 17], [0, 2.2, 0], 'Distribución del escenario · altar, orquesta y coro'],
  publico: [[3, 1.75, 22], [0, 7, 0], 'Vista público en cancha · altura de los ojos'],
  tribuna: [[-(ST_X0 + 9), 8.5, STAD.zc + 8], [0, 6.5, 0], 'Vista desde la tribuna Marquesina · mitad de cancha'],
  sur: [[0, 11, STAD.zc + STAD.a + ST_X0 + 7], [0, 6, 0], 'Vista desde la curva sur · ≈ 140 m del escenario'],
  estadio: [[-150, 120, STAD.zc + 150], [0, 0, STAD.zc - 10], 'Estadio La Granja · escenario detrás del arco norte'],
  foh: [[0, FOH_DECK + 1.7, FOH_ZF + 2.6], [0, 5.5, 0], `Vista FOH · desde la mesa, a ${FOH_DIST} m del escenario`]
}; let currentView = 'frontal';
function setView(n) { currentView = n; const [base, t, label] = views[n], p = [...base];
  camera.fov = camera.aspect < 1 ? 52 : 38; camera.updateProjectionMatrix(); // en celular vertical se abre el lente en vez de alejar la cámara
  if (n === 'frontal') { const d = 17.5 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect); p[2] = THREE.MathUtils.clamp(d, base[2], 110); p[1] = base[1] + (p[2] - base[2]) * .06; }
  camera.position.set(...p); controls.target.set(...t); controls.update(); document.getElementById('viewLabel').textContent = label; document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === n)); groups.crowd.visible = n !== 'planta'; }
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
const qs = new URLSearchParams(location.search); (qs.get('hide') || '').split(',').filter(Boolean).forEach(k => { if (groups[k]) setGroupVisible(k, false); }); setView(views[qs.get('view')] ? qs.get('view') : 'frontal');
{ const b = document.getElementById('latprop'); if (b) b.remove(); }
const visualModes = [['conferencia', 'Conferencias'], ['mallao', 'Sonido Mallao'], ['cctv', 'CCTV'], ['aurora', 'Aurora'], ['atardecer', 'Atardecer']];
function visualMap(sc, mode) { return mode === 'reference' ? sc.userData.originalMap : visTex(mode, sc.userData.role); }
const reqVisual = visualModes.findIndex(v => v[0] === qs.get('visual'));
let lit = true, visualIndex = reqVisual >= 0 ? reqVisual : 0;
function applyVisual() { const [mode, label] = visualModes[visualIndex]; screens.forEach(s => { s.material.map = visualMap(s, mode); s.material.needsUpdate = true; }); document.getElementById('screens').textContent = `Visual: ${label}`;  document.getElementById('modeLabel').textContent = mode === 'reference' ? 'Look del render de referencia' : `Contenido · ${label}`; }
{ const n = k => [...beamFx, ...washFx].filter(f => f.kind === k).length; document.getElementById('nBeam').textContent = n('Beam'); document.getElementById('nWash').textContent = n('Wash'); document.getElementById('nStrobe').textContent = strobes.length; }
applyVisual(); const reqShow = programs.findIndex(p => p.name.toLowerCase().startsWith((qs.get('show') || '#').toLowerCase())); if (reqShow >= 0) program = reqShow; applyProgramColors();
document.getElementById('lights').onclick = e => { lit = !lit; [...beamFx, ...washFx].forEach(f => f.cone.visible = lit); cobCones.forEach(c => c.visible = lit); dynLights.forEach(l => l.intensity = lit ? l.userData.base : l.userData.base * .08); bloom.strength = lit ? .6 : .3; e.currentTarget.textContent = `Iluminación: ${lit ? 'ON' : 'OFF'}`; };
document.getElementById('fabric').onclick = e => { setGroupVisible('fabric', !groups.fabric.visible); e.currentTarget.textContent = `Tela negra: ${groups.fabric.visible ? 'ON' : 'OFF'}`; };
document.getElementById('structure').onclick = e => { setGroupVisible('structure', !groups.structure.visible); e.currentTarget.textContent = `Estructura: ${groups.structure.visible ? 'ON' : 'OFF'}`; };
document.getElementById('screens').onclick = () => { visualIndex = (visualIndex + 1) % visualModes.length; applyVisual(); };
document.getElementById('show').onclick = () => { program = (program + 1) % programs.length; applyProgramColors(); };
// Panel de efectos: clic = ráfaga de 3 s · mantener presionado = disparo continuo · teclas 1 (chispas), 2 (CO₂), 3 (ambos)
const fxKinds = k => [k];
function fxPress(k) { const t = clock.getElapsedTime(); fxKinds(k).forEach(f => { const st = fxState[f]; st.hold = true; st.until = Math.max(st.until, t + 3); }); }
function fxRelease(k) { fxKinds(k).forEach(f => fxState[f].hold = false); }
document.querySelector('.eyebrow').textContent = 'Modelo técnico conceptual · Estadio La Granja · Curicó';
document.querySelectorAll('[data-fx]').forEach(b => { const k = b.dataset.fx; b.addEventListener('pointerdown', e => { e.preventDefault(); fxPress(k); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => fxRelease(k)); });
const keyFx = { '1': 'spark', '2': 'co2' };
addEventListener('keydown', e => { if (keyFx[e.key] && !e.repeat) fxPress(keyFx[e.key]); });
addEventListener('keyup', e => { if (keyFx[e.key]) fxRelease(keyFx[e.key]); });
const scr = { bars: qs.get('bars') || 'auto', border: qs.get('border') || 'border', content: qs.get('content') || 'fijo', color: qs.get('color') || '#25d0ff' };
const scrColor = new THREE.Color(), scrOrder = () => overlays.filter(o => o.screen.userData.role !== 'banner').sort((a, b) => a.x - b.x);
function applyScreenShow() {
  const order = scrOrder(); order.forEach((o, k) => o.order = k); const n = order.length;
  overlays.forEach(o => { o.ov.visible = scr.border !== 'none'; o.m.uniforms.uMode.value = SCR_MODES[scr.border]; o.m.uniforms.uPhase.value = o.screen.userData.role === 'banner' ? 0 : (o.order || 0) / n; });
  document.querySelectorAll('.seg [data-v]').forEach(b => b.classList.toggle('active', scr[b.parentElement.dataset.group] === b.dataset.v));
}
document.querySelectorAll('.seg [data-v]').forEach(b => b.onclick = () => { scr[b.parentElement.dataset.group] = b.dataset.v; applyScreenShow(); });
const isMobile = () => matchMedia('(max-width:720px),(max-height:520px)').matches;
function openSheet(name) { document.querySelectorAll('.fxpanel,.scrpanel,.specs').forEach(p => p.classList.toggle('open', p.classList.contains(name) && !p.classList.contains('open'))); document.querySelectorAll('[data-sheet]').forEach(b => b.classList.toggle('active', !!document.querySelector('.' + b.dataset.sheet + '.open'))); }
document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => openSheet(b.dataset.sheet));
document.querySelectorAll('[data-collapse]').forEach(h => h.onclick = () => { if (isMobile()) { const p = h.parentElement; p.classList.remove('open'); document.querySelectorAll('[data-sheet]').forEach(b => b.classList.remove('active')); } else h.parentElement.classList.toggle('collapsed'); });
applyScreenShow();
document.getElementById('pose').onclick = () => { program = programs.findIndex(p => p.still); applyProgramColors(); };
if (qs.get('fx')) setTimeout(() => { fxPress('spark'); fxRelease('spark'); }, +qs.get('fx'));
document.getElementById('tour').onclick = e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.textContent = `Recorrido: ${controls.autoRotate ? 'ON' : 'OFF'}`; e.currentTarget.classList.toggle('active', controls.autoRotate); };
function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
document.getElementById('png').onclick = () => { composer.render(); renderer.domElement.toBlob(b => save(b, 'Conferencias-La-Granja-3D.png')); };
document.getElementById('glb').onclick = () => { const cones = [...[...beamFx, ...washFx].map(f => f.cone), ...cobCones], hide = [groups.environment, ...cones]; hide.forEach(o => o.visible = false); const restore = () => { groups.environment.visible = true; cones.forEach(c => c.visible = lit); }; new GLTFExporter().parse(root, b => { restore(); save(new Blob([b], { type: 'model/gltf-binary' }), 'Conferencias-La-Granja-3D.glb'); }, e => { restore(); console.error(e); }, { binary: true, onlyVisible: true, maxTextureSize: 2048 }); };

// Clic en un equipo → ficha + recuadro de selección
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), panel = document.getElementById('info'); let down = null, helper = null;
renderer.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ptr.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(interactive, true).find(h => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return !(h.object.material && h.object.material.blending === THREE.AdditiveBlending); });
  if (helper) { scene.remove(helper); helper = null; }
  let o = hit && hit.object; while (o && !o.userData.info) o = o.parent;
  if (!o) { panel.hidden = true; return; }
  helper = new THREE.BoxHelper(o, '#56dcff'); scene.add(helper);
  panel.querySelector('h3').textContent = o.userData.info.title; panel.querySelector('p').textContent = o.userData.info.detail; panel.hidden = false;
});
panel.querySelector('button').onclick = () => { panel.hidden = true; if (helper) { scene.remove(helper); helper = null; } };

window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); setView(currentView); });
const _c = new THREE.Color();
function animate() {
  requestAnimationFrame(animate); const t = clock.getElapsedTime();
  const dt = Math.min(.1, t - lastT); lastT = t; const still = programs[program].still, tl = still ? 0 : t, ease = 1 - Math.exp(-dt * 6), pname = programs[program].name;
  beamFx.forEach((fx, k) => { beamTarget(fx, tl, tgt).normalize(); if (still) fx.dir.copy(tgt); else fx.dir.lerp(tgt, ease).normalize(); aim(fx, fx.dir); fx.cone.material.uniforms.uOpacity.value = (fx.floor ? .16 : fx.crown ? .22 : .38) * (still ? .9 : .8 + Math.sin(t * 1.6 + k * 1.3) * .2); });
  washFx.forEach(fx => { washTarget(fx, tl, wT); fx.g.getWorldPosition(wP); wP.y += fx.inv ? -.45 * fx.s : .45 * fx.s; wT.sub(wP); const L = wT.length(); fx.cone.scale.setScalar(L / 24); if (still) fx.dir.copy(wT.normalize()); else fx.dir.lerp(wT.normalize(), ease).normalize(); aim(fx, fx.dir); });
  laserUnits.forEach(L => { const c = LASER_COLS[(Math.floor(t / 4) + L.k) % LASER_COLS.length], still = programs[program].still;
    L.fan.rotation.set(still ? 0 : .04 * Math.sin(t * .7 + L.k), 0, still ? L.side * .12 : .22 * Math.sin(t * .8 + L.k * 1.7), 'YXZ'); // vertical, barrido lateral
    L.fan.children.forEach((l, i) => l.rotation.z = (i - 4) * (.03 + .03 * (.5 + .5 * Math.sin(t * 1.3 + L.k))));
    L.mats.forEach(m => { m.color.set(c); m.opacity = lit ? .5 : 0; }); L.ap.material.color.set(c).multiplyScalar(lit ? 2 : .1); L.fan.visible = lit; });
  const sparkOn = fxState.spark.hold || t < fxState.spark.until;
  const co2On = fxState.co2.hold || t < fxState.co2.until;
  document.querySelectorAll('[data-fx]').forEach(b => b.classList.toggle('firing', b.dataset.fx === 'co2' ? co2On : sparkOn));
  co2Led.color.set(co2On ? '#ffffff' : programs[program].wash[0]).multiplyScalar(co2On ? 2.2 : (lit ? .9 : .1));
  co2Units.forEach(u => { for (let i = 0; i < u.life.length; i++) { if (u.life[i] <= 0) { if (co2On && Math.random() < .55) { u.life[i] = .7 + Math.random() * .6; u.pos.set([0, 0, 0], i * 3); u.vel[i].set((Math.random() - .5) * .9, 11 + Math.random() * 3, 1.2 + (Math.random() - .5) * .8); } else { u.pos[i * 3 + 1] = -50; continue; } }
    u.life[i] -= dt; u.vel[i].multiplyScalar(1 - 1.6 * dt); u.vel[i].x += (Math.random() - .5) * 4 * dt; u.pos[i * 3] += u.vel[i].x * dt; u.pos[i * 3 + 1] += u.vel[i].y * dt; u.pos[i * 3 + 2] += u.vel[i].z * dt; }
    u.geo.attributes.position.needsUpdate = true; });
  sparkUnits.forEach(u => { for (let i = 0; i < u.life.length; i++) { if (u.life[i] <= 0) { if (sparkOn && Math.random() < .7) { u.life[i] = .9 + Math.random() * .6; u.pos.set([0, 0, 0], i * 3); u.vel[i].set((Math.random() - .5) * .45, 5.2 + Math.random() * 2, (Math.random() - .5) * .45); } else { u.pos[i * 3 + 1] = -50; continue; } }
    u.life[i] -= dt; u.vel[i].y -= 3.2 * dt; u.pos[i * 3] += u.vel[i].x * dt; u.pos[i * 3 + 1] += u.vel[i].y * dt; u.pos[i * 3 + 2] += u.vel[i].z * dt; }
    u.geo.attributes.position.needsUpdate = true; });
  scrColor.set(scr.color === 'auto' ? programs[program].wash[0] : scr.color);
  const nS = overlays.length, seqK = Math.floor(t * 5) % Math.max(1, nS - 1);
  overlays.forEach(o => { o.m.uniforms.uTime.value = t; o.m.uniforms.uColor.value.copy(scrColor).multiplyScalar(lit ? 1 : .2);
    let f = 1; if (scr.content === 'seq' && o.order !== undefined && o.screen.userData.role !== 'banner') { const dk = (seqK - o.order + nS) % (nS - 1); f = dk === 0 ? 1.15 : dk === 1 ? .55 : .12; }
    else if (scr.content === 'wave') f = .3 + .75 * (.5 + .5 * Math.sin(t * 3 - o.x * .35));
    else if (scr.content === 'strobe') f = Math.sin(t * 22) > .2 ? 1.1 : .05;
    o.screen.material.color.setScalar(.72 * f); });
  const bm = scr.bars === 'auto' ? Math.floor(t / 6) % BAR_MODES.length : BAR_MODES.indexOf(scr.bars), amb = pname === 'Ámbar';
  const barC1 = amb ? '#ffb04a' : (scr.color === 'auto' ? programs[program].wash[0] : scr.color === '#9b2fae' ? '#ff2fa8' : scr.color), barC2 = amb ? '#ff7a2a' : '#7a3cff';
  strobes.forEach(b => { const u = b.mat.uniforms; u.uT.value = t; u.uMode.value = bm; u.uX.value = b.nx; u.uC1.value.set(barC1); u.uC2.value.set(barC2); u.uGain.value = lit ? 1 : .08;
    const L = barLevel(b, bm, t); b.halo.color.copy(u.uC1.value).multiplyScalar(lit ? Math.min(1.2, L) * .45 : 0);
    if (!b.bar) b.head.rotation.x = b.tilt + (programs[program].still ? 0 : Math.sin(t * .8 + b.nx * 4) * .22); });
  const dim = lit ? 1 : .08, wc = programs[program].wash;
  staticFx.forEach(f => {
    if (f.kind === 'par' || f.kind === 'paleta') f.mat.color.set(wc[f.k % wc.length]).multiplyScalar((1 + .9 * (.5 + .5 * Math.sin(t * 2.2 - f.x * .5))) * dim);
    else if (f.kind === 'cob') f.mat.color.set('#ffd9a0').multiplyScalar((1.3 + .3 * Math.sin(t * 1.3 + f.k)) * dim);
    else if (f.kind === 'bibrut') f.mat.color.set('#ffe2b0').multiplyScalar((amb ? 1.8 : .35 + 1.6 * Math.pow(.5 + .5 * Math.sin(t * 2 - f.k * .5), 6)) * dim);
    else if (f.kind === 'blinder') f.mat.color.set('#ffb45a').multiplyScalar((amb ? 2.2 : .5 + 1.8 * Math.pow(.5 + .5 * Math.sin(t * 1.4 + f.k * .8), 10)) * dim);
    else f.mat.color.set('#ffb04a').multiplyScalar((.35 + 1.8 * (Math.floor(t * 5) % 8 === f.k % 8 ? 1 : 0)) * dim);
  });
  { const beat = t * 2.1 * Math.PI; band.forEach(m => { const b = beat + m.ph;
    m.neck.rotation.x = .12 + Math.sin(b) * (m.kind === 'drums' ? .15 : .1); m.g.position.y = m.baseY + (m.kind === 'drums' ? 0 : Math.abs(Math.sin(b)) * .03);
    if (m.kind === 'drums') { m.armL.rotation.x = -.3 + Math.max(0, Math.sin(beat * 2)) * .5; m.armR.rotation.x = -.3 + Math.max(0, Math.sin(beat * 2 + 1.6)) * .5; }
    else if (m.kind === 'voice') { m.armR.rotation.z = -.15 + Math.sin(t * .9) * .35; m.body.rotation.y = Math.sin(t * .5) * .25; }
    else if (m.kind === 'guitar') { m.armR.rotation.x = Math.sin(beat * 2) * .12; m.body.rotation.z = Math.sin(b * .5) * .05; }
    else { m.armL.rotation.x = Math.sin(beat + 1) * .06; m.armR.rotation.x = Math.sin(beat) * .06; } }); }
  if (helper) helper.update();
  controls.update(); composer.render();
}
animate();
