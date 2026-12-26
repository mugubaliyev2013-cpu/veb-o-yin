import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

/* =====================================================================
   Brick Soldiers — o'yin dvigateli (Three.js)
   Rejimlar:
     solo  — yolg'iz (tarmoqsiz)
     host  — xona egasi: dushmanlar, to'lqinlar, zarar — hammasini shu hisoblaydi
     guest — qo'shilgan o'yinchi: o'zini boshqaradi, qolganini host'dan oladi
   STL modellar: Z yuqoriga, old tomon -Y (mm). "ms" guruhida -90° burilib, S ga kichraytiriladi.
   ===================================================================== */

const S = 0.007;
const FEET = 183;
const ARENA = 30;
const PLAYER_SPEED = 9;
const FIRE_DT = 0.11;
const MAG = 30;
const RELOAD_T = 1.4;
const INPUT_HZ = 10;   // o'yinchi holatini yuborish chastotasi
const SNAP_HZ = 10;    // host'ning dunyo holatini yuborish chastotasi

const TEAM = [
  { top: 0x5b7a3a, legs: 0x3d4f2a, helm: 0x4a5d32 },
  { top: 0x2f5f9a, legs: 0x23364f, helm: 0x2c4a73 },
  { top: 0xc9751f, legs: 0x5a3a1c, helm: 0x8a5418 },
  { top: 0x7a3fa0, legs: 0x3c2250, helm: 0x57307a },
];
export const TEAM_CSS = ['#8fd16a', '#5aa0ff', '#ffa43a', '#c58bff'];
const ZOMBIE_TOPS = [0x8a3b3b, 0x3b5f8a, 0x6d4b8a, 0x8a7a3b, 0x3b8a7a];

const MODEL_FILES = {
  headM: 'Head_Male_Whole', headF: 'Head_Female_Whole', helmet: 'Helmet_Whole',
  torsoM: 'Torso_Male', torsoF: 'Torso_Female', pelvis: 'Pelvis',
  armL: 'Arm_Left', armR: 'Arm_Right', handL: 'Hand_Left', handR: 'Hand_Right',
  legL: 'Leg_Left', legR: 'Leg_Right', rifle: 'Rifle_Whole', pistol: 'Pistol_Whole',
};

// Qurol modellari: ushlash nuqtasi (g, mm) va burilish
const GUN_KIND = {
  pistol: { g: [0, -5, -73], rotX: -0.785, y: -80, z: 26 },
  rifle: { g: [0, -85, -60], rotX: -Math.PI / 2, y: -82, z: 30 },
};

/** Do'kondagi qurollar. dmg — bitta o'q zarari, rate — otishlar orasidagi soniya. */
export const WEAPONS = [
  { id: 0, name: 'Glock 17', model: 'pistol', price: 0, dmg: 1.5, rate: 0.26, mag: 15, reload: 1.1, pellets: 1, spread: 0.02, auto: false, color: 0x1f2125, sc: [1, 1, 1], muz: 1.7, snd: [0.07, 0.2, 3200], kick: 0.08 },
  { id: 1, name: 'Mikro avtomat', model: 'pistol', price: 400, dmg: 1, rate: 0.07, mag: 32, reload: 1.4, pellets: 1, spread: 0.07, auto: true, color: 0x4a5160, sc: [1.15, 1.15, 1.3], muz: 1.9, snd: [0.06, 0.16, 3600], kick: 0.1 },
  { id: 2, name: 'AK avtomat', model: 'rifle', price: 900, dmg: 1.5, rate: 0.1, mag: 30, reload: 1.6, pellets: 1, spread: 0.035, auto: true, color: 0x5a4630, sc: [1, 1, 1], muz: 2.05, snd: [0.09, 0.22, 2600], kick: 0.14 },
  { id: 3, name: 'Pompa miltiq', model: 'rifle', price: 1400, dmg: 1.1, rate: 0.75, mag: 6, reload: 2.0, pellets: 8, spread: 0.17, auto: false, color: 0x7a5530, sc: [1.5, 1.5, 0.8], muz: 1.8, snd: [0.2, 0.36, 1500], kick: 0.3 },
  { id: 4, name: 'Snayper', model: 'rifle', price: 2200, dmg: 8, rate: 1.0, mag: 5, reload: 2.2, pellets: 1, spread: 0, auto: false, color: 0x2f4a38, sc: [0.9, 0.9, 1.3], muz: 2.5, pierce: 3, speed: 110, life: 1.3, snd: [0.25, 0.34, 1200], kick: 0.28 },
  { id: 5, name: 'Pulemyot', model: 'rifle', price: 3800, dmg: 1.3, rate: 0.05, mag: 120, reload: 3.0, pellets: 1, spread: 0.08, auto: true, color: 0xb8741a, sc: [1.7, 1.7, 0.9], muz: 2.0, snd: [0.05, 0.14, 2800], kick: 0.1 },
  // "1 o'q = 1 o'lim": oddiy zombi 1 o'qda, boss 2 o'qda o'ladi
  { id: 6, name: 'RPG', admin: true, model: 'rifle', price: 5000, dmg: 0, rate: 1.2, mag: 3, reload: 2.4, pellets: 1, spread: 0.01, auto: false, color: 0x4a5a2c, sc: [2, 2, 1.15], muz: 2.2, speed: 40, life: 1.6, rocket: true, oneShot: true, snd: [0.3, 0.5, 900], kick: 0.45 },
  { id: 7, name: 'Super avtomat', admin: true, model: 'rifle', price: 6500, dmg: 0, rate: 0.11, mag: 40, reload: 1.6, pellets: 1, spread: 0.03, auto: true, color: 0xd4a017, sc: [1.15, 1.15, 1.15], muz: 2.1, oneShot: true, snd: [0.08, 0.22, 2600], kick: 0.14 },
];
const ROCKET_R = 4.5;
export const ADMIN_CODE = 'supermen';   // admin qurollarini ochadigan kod
export const MEDKIT = { id: 'med', name: "Dori qutisi (to'liq davolanish)", price: 120 };

/** Zombi turlari. ty >= 10 — bosslar. speed = [min, max]. */
export const ZT = {
  0: { name: 'Zombi', hp: 3, speed: [2.4, 3.4], scale: 1, dmg: 10, coin: 12, score: 10, skin: 0x86b565, top: -1, from: 1, wt: 10 },
  1: { name: 'Yuguruvchi', hp: 2, speed: [5, 6], scale: 0.88, dmg: 8, coin: 15, score: 15, skin: 0xd9a05b, top: 0xd48a1a, from: 2, wt: 5 },
  2: { name: 'Zirhli', hp: 12, speed: [2.1, 2.5], scale: 1.3, dmg: 18, coin: 35, score: 50, skin: 0x5f8f4a, top: 0x555a66, helmet: true, from: 3, wt: 4 },
  3: { name: 'Portlovchi', hp: 4, speed: [3.8, 4.4], scale: 1.05, dmg: 0, coin: 30, score: 30, skin: 0xd04a3a, top: 0xb02a22, from: 4, wt: 3 },
  4: { name: 'Tupuruvchi', hp: 5, speed: [2.2, 2.6], scale: 1, dmg: 0, coin: 30, score: 35, skin: 0x9b59b6, top: 0x5b2d82, from: 4, wt: 3 },
  5: { name: 'Gigant', hp: 45, speed: [1.7, 2.0], scale: 1.9, dmg: 30, coin: 120, score: 200, skin: 0x4e7a3c, top: 0x3a3a42, helmet: true, from: 6, wt: 1.5 },
  10: { name: 'TITAN', hp: 260, speed: [2.3, 2.3], scale: 2.7, dmg: 30, coin: 700, score: 1500, skin: 0x4e7a3c, top: 0x7a2b2b, helmet: true, boss: true },
  11: { name: 'ZAHAR MALIKASI', hp: 360, speed: [2.5, 2.5], scale: 2.3, dmg: 20, coin: 800, score: 2000, skin: 0x8e44ad, top: 0x3d1f57, female: true, boss: true },
  12: { name: 'BOMBA QIROLI', hp: 520, speed: [2.4, 2.4], scale: 2.5, dmg: 28, coin: 900, score: 2500, skin: 0xd04a3a, top: 0x8a1f1a, helmet: true, boss: true },
};
const BOSS_ORDER = [10, 11, 12];
const STOMP_R = { 10: 7.5, 12: 8.5 };
const BREAK_T = 15;
const START_COINS = 150;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
};

export function createGame(container, cb = {}) {
  const call = (name, ...args) => { try { cb[name] && cb[name](...args); } catch (e) { console.error(e); } };

  // ---------- renderer / sahna ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x182030);
  scene.fog = new THREE.Fog(0x182030, 40, 90);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 200);
  camera.position.set(0, 17, 13);

  scene.add(new THREE.HemisphereLight(0xdbe8ff, 0x3a4a3a, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(10, 25, 8);
  scene.add(sun);
  const muzzleLight = new THREE.PointLight(0xffa640, 0, 10);
  scene.add(muzzleLight);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  // ---------- arena ----------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA * 2 + 6, ARENA * 2 + 6),
    new THREE.MeshStandardMaterial({ color: 0x3b8c4e, roughness: 0.6 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  {
    const n = ARENA;
    const studs = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.28, 14),
      new THREE.MeshStandardMaterial({ color: 0x45a05a, roughness: 0.5 }), n * n);
    const m = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      m.setPosition(-ARENA + 1 + i * 2, 0.14, -ARENA + 1 + j * 2);
      studs.setMatrixAt(k++, m);
    }
    scene.add(studs);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 1 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.05;
    scene.add(outer);
  }
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb83a33, roughness: 0.4 });
  [[0, -ARENA - 1, ARENA * 2 + 6, 2], [0, ARENA + 1, ARENA * 2 + 6, 2],
   [-ARENA - 1, 0, 2, ARENA * 2], [ARENA + 1, 0, 2, ARENA * 2]].forEach(([x, z, w, d]) => {
    const w3 = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), wallMat);
    w3.position.set(x, 1.1, z);
    scene.add(w3);
  });

  const obstacles = [];
  const studGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.28, 12);
  function addBrick(x, z, w, d, h, color) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, h / 2, z);
    scene.add(b);
    for (let i = 0; i < Math.floor(w / 2); i++) for (let j = 0; j < Math.floor(d / 2); j++) {
      const s = new THREE.Mesh(studGeo, mat);
      s.position.set(x - w / 2 + 1 + i * 2, h + 0.14, z - d / 2 + 1 + j * 2);
      scene.add(s);
    }
    obstacles.push({ x, z, hx: w / 2, hz: d / 2 });
  }
  [[-10, -6, 6, 4, 2, 0xe3b505], [12, -10, 4, 6, 2.4, 0x2a6fdb], [0, 10, 8, 4, 1.6, 0xd1342c],
   [-18, 12, 4, 4, 3.2, 0x2ca25f], [18, 14, 6, 4, 1.6, 0xf08a24], [-4, -18, 4, 6, 2, 0x8e44ad],
   [22, -2, 4, 4, 2.4, 0x16a0a0]].forEach(a => addBrick(...a));

  function resolve(p, r) {
    for (const o of obstacles) {
      const cx = clamp(p.x, o.x - o.hx, o.x + o.hx);
      const cz = clamp(p.z, o.z - o.hz, o.z + o.hz);
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        p.x += (dx / d) * (r - d);
        p.z += (dz / d) * (r - d);
      } else {
        const l = p.x - (o.x - o.hx), rt = o.x + o.hx - p.x, t = p.z - (o.z - o.hz), b = o.z + o.hz - p.z;
        const mn = Math.min(l, rt, t, b);
        if (mn === l) p.x = o.x - o.hx - r;
        else if (mn === rt) p.x = o.x + o.hx + r;
        else if (mn === t) p.z = o.z - o.hz - r;
        else p.z = o.z + o.hz + r;
      }
    }
    p.x = clamp(p.x, -ARENA + r, ARENA - r);
    p.z = clamp(p.z, -ARENA + r, ARENA - r);
  }

  // ---------- modellar ----------
  const geo = {};
  async function loadModels(onProgress) {
    const loader = new STLLoader();
    const keys = Object.keys(MODEL_FILES);
    let done = 0;
    await Promise.all(keys.map(k => new Promise((res, rej) => {
      loader.load(`${import.meta.env.BASE_URL}models/${MODEL_FILES[k]}.stl`, g => {
        g.computeBoundingSphere();
        geo[k] = g;
        done++;
        onProgress && onProgress(done / keys.length);
        res();
      }, undefined, rej);
    })));
    idleFig = buildFigure({ head: 'headM', torso: 'torsoM', helmet: true, gun: true, skin: 0xf2c230, ...TEAM[0] });
    setWeapon(idleFig, 0);
    scene.add(idleFig.root);
  }

  function limb(parent, px, py, pz, parts) {
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    parent.add(g);
    for (const [key, mat] of parts) {
      const m = new THREE.Mesh(geo[key], mat);
      m.position.set(-px, -py, -pz);
      g.add(m);
    }
    return g;
  }

  function buildFigure(o) {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    const ms = new THREE.Group();
    ms.rotation.x = -Math.PI / 2;
    ms.scale.setScalar(S);
    ms.position.y = FEET * S;
    root.add(ms);

    const mats = [];
    const M = c => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.05, emissive: 0xff2200, emissiveIntensity: 0 });
      mats.push(m);
      return m;
    };
    const skin = M(o.skin), top = M(o.top), legsM = M(o.legs);
    const add = (key, mat) => { const m = new THREE.Mesh(geo[key], mat); ms.add(m); return m; };
    add(o.torso, top);
    add('pelvis', legsM);
    add(o.head, skin);
    if (o.helmet) add('helmet', M(o.helm));

    const legL = limb(ms, 30, 0, -64, [['legL', legsM]]);
    const legR = limb(ms, -30, 0, -64, [['legR', legsM]]);
    const armL = limb(ms, 66, 7, 30, [['armL', top], ['handL', skin]]);
    const armR = limb(ms, -66, 7, 30, [['armR', top], ['handR', skin]]);
    armL.rotation.order = 'ZXY';
    armR.rotation.order = 'ZXY';

    let gunG = null;
    if (o.gun) { gunG = new THREE.Group(); ms.add(gunG); }

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.32;
    shadow.scale.setScalar(1.1);
    root.add(shadow);

    const fig = { root, ms, legL, legR, armL, armR, gunG, gunBaseY: -82, wid: -1, mats, shadow, phase: 0, zombie: !!o.zombie, recoil: 0 };
    poseArms(fig, 0);
    return fig;
  }

  /** Figuradagi qurolni almashtirish */
  function setWeapon(fig, id) {
    if (!fig.gunG) return;
    const w = WEAPONS[id] || WEAPONS[0];
    const kind = GUN_KIND[w.model];
    while (fig.gunG.children.length) fig.gunG.remove(fig.gunG.children[0]);
    fig.gunG.rotation.x = kind.rotX;
    fig.gunG.position.set(0, kind.y, kind.z);
    fig.gunBaseY = kind.y;
    const mesh = new THREE.Mesh(geo[w.model], new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.4, metalness: 0.3 }));
    mesh.scale.set(...w.sc);
    mesh.position.set(-kind.g[0] * w.sc[0], -kind.g[1] * w.sc[1], -kind.g[2] * w.sc[2]);
    fig.gunG.add(mesh);
    fig.wid = id;
  }

  function poseArms(fig, t) {
    if (fig.zombie) {
      fig.armL.rotation.set(-1.5 + Math.sin(t * 2) * 0.12, 0, -0.08);
      fig.armR.rotation.set(-1.5 + Math.cos(t * 2) * 0.12, 0, 0.08);
    } else {
      fig.armL.rotation.set(-1.45, 0, -0.68);
      fig.armR.rotation.set(-1.45, 0, 0.68);
    }
  }

  function animateFigure(fig, dt, moveAmt) {
    fig.phase += dt * (3 + moveAmt * 7);
    const sw = Math.sin(fig.phase) * 0.7 * moveAmt;
    fig.legL.rotation.x = sw;
    fig.legR.rotation.x = -sw;
    fig.ms.position.y = FEET * S + Math.abs(Math.sin(fig.phase)) * 0.07 * moveAmt;
    if (fig.zombie) poseArms(fig, fig.phase);
    if (fig.gunG) {
      fig.recoil = Math.max(0, fig.recoil - dt * 9);
      fig.gunG.position.y = fig.gunBaseY + fig.recoil * 14;
    }
  }
  const flash = (fig, v) => fig.mats.forEach(m => (m.emissiveIntensity = v));

  function makeLabel(text, color) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.font = 'bold 34px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.85)';
    g.strokeText(text, 128, 34);
    g.fillStyle = color;
    g.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(3.2, 0.8, 1);
    sp.position.y = 3.2;
    sp.renderOrder = 10;
    return sp;
  }

  // ---------- ovoz ----------
  let ac;
  const audio = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
  function noise(dur, vol, freq) {
    try {
      const a = audio();
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = a.createBufferSource(); s.buffer = buf;
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
      const g = a.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(a.destination); s.start();
    } catch (e) { /* ovoz ixtiyoriy */ }
  }
  function blip(freq, dur, vol, type = 'square', slide = 0) {
    try {
      const a = audio();
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
      if (slide) o.frequency.linearRampToValueAtTime(freq + slide, a.currentTime + dur);
      g.gain.setValueAtTime(vol, a.currentTime);
      g.gain.linearRampToValueAtTime(0, a.currentTime + dur);
      o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + dur);
    } catch (e) { /* ovoz ixtiyoriy */ }
  }

  // ---------- umumiy holat ----------
  let idleFig = null;
  let mode = 'idle';            // idle | solo | host | guest
  let state = 'idle';           // idle | play | paused | over
  let room = null, unsubMsg = null, unsubPl = null;
  let myId = 'solo', myName = 'Askar';
  const players = new Map();
  let me = null;

  let enemies = [];             // host/solo: simulyatsiya; (guest: ishlatilmaydi)
  const guestEnemies = new Map();
  let nextEnemyId = 1;
  let bullets = [], particles = [];
  const pickups = new Map();
  let nextPickupId = 1;
  const eprojs = new Map();     // dushman (kislota) o'qlari
  let nextProjId = 1;

  let wave = 0, toSpawn = 0, spawnT = 0, breakT = 0, inBreak = false, score = 0, best = 0;
  let lastBr = 0, lastWave = 0, breakLeft = 0;
  let shake = 0, muzzleT = 0, overT = 1.2, now = 0;
  let inputT = 0, snapT = 0, hudT = 0;
  let shopOpen = false;
  let admin = false;           // admin qurollari (RPG, Super avtomat) ochiqmi
  let codeBuf = '';
  let freeMode = false;        // true: hamma qurol boshidan ochiq (bepul versiya)
  try { best = +localStorage.getItem('brickSoldiersBest') || 0; } catch (e) { /* ixtiyoriy */ }

  const keys = {};
  let mouseDown = false;
  const mouse = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.4);
  const aimPoint = new THREE.Vector3();

  // ---------- o'yinchilar ----------
  const spawnPos = idx => ({ x: (idx - 1.5) * 2.6, z: 0 });
  const maskOf = owned => owned.reduce((m, v, i) => m | (v ? 1 << i : 0), 0);
  const ownedFrom = mask => WEAPONS.map((_, i) => !!(mask & (1 << i)));

  function makeP(id, name, idx, isMe) {
    const t = TEAM[idx % TEAM.length];
    const fig = buildFigure({ head: 'headM', torso: 'torsoM', helmet: true, gun: true, skin: 0xf2c230, top: t.top, legs: t.legs, helm: t.helm });
    setWeapon(fig, 0);
    const label = makeLabel((name || 'Askar').slice(0, 12), TEAM_CSS[idx % TEAM_CSS.length]);
    fig.root.add(label);
    scene.add(fig.root);
    const sp = spawnPos(idx);
    const P = {
      id, name, colorIdx: idx % TEAM.length, isMe, fig,
      x: sp.x, z: sp.z, tx: sp.x, tz: sp.z, dx: 0, dz: -1, mv: 0, firing: false, held: false,
      hp: 100, dead: false, reload: 0, cd: 0, fcd: 0, r: 0.9,
      coins: START_COINS, weapon: 0, owned: WEAPONS.map((_, i) => i === 0), mags: WEAPONS.map(w => w.mag),
    };
    fig.root.position.set(P.x, 0, P.z);
    return P;
  }

  function removeP(P) { scene.remove(P.fig.root); players.delete(P.id); }

  function revive(P, hp) {
    P.dead = false;
    P.hp = hp;
    P.fig.root.rotation.x = 0;
    P.fig.shadow.visible = true;
    if (P.isMe) P.reload = 0;
  }

  function killVisual(P, dt) {
    P.fig.root.rotation.x = Math.max(-Math.PI / 2, P.fig.root.rotation.x - dt * 3);
    P.fig.shadow.visible = false;
  }

  function alivePlayers() { return [...players.values()].filter(p => !p.dead); }
  function nearestAlive(x, z) {
    let bestP = null, bd = Infinity;
    for (const p of players.values()) {
      if (p.dead) continue;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; bestP = p; }
    }
    return bestP;
  }

  function syncPlayers(list) {
    const ids = new Set(list.map(p => p.id));
    list.forEach((p, i) => {
      if (!players.has(p.id)) {
        const P = makeP(p.id, p.name, i, p.id === myId);
        players.set(p.id, P);
        if (mode === 'host' && state === 'play' && room) room.send({ t: 'start', r: 0 });
      }
    });
    for (const P of [...players.values()]) {
      if (!ids.has(P.id) && !P.isMe) removeP(P);
    }
    if (mode === 'guest' && room && !list.some(p => p.host)) call('onHostLeft');
  }

  // ---------- effektlar ----------
  const bulletGeo = new THREE.BoxGeometry(0.1, 0.1, 0.9);
  const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
  const rocketGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.1, 8);
  rocketGeo.rotateX(Math.PI / 2);
  const rocketMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const brickGeo = new THREE.BoxGeometry(0.4, 0.25, 0.4);
  const brickMats = {};

  function burst(x, y, z, colors, n) {
    for (let i = 0; i < n && particles.length < 200; i++) {
      const c = colors[Math.floor(Math.random() * colors.length)];
      const mat = (brickMats[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
      const m = new THREE.Mesh(brickGeo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      scene.add(m);
      particles.push({ m, vx: rand(-5, 5), vy: rand(3, 9), vz: rand(-5, 5), life: rand(0.8, 1.4) });
    }
  }
  const BOOM = [0xff8a00, 0xffd200, 0xe04b3a, 0x333333];

  const dangerGeo = new THREE.CircleGeometry(1, 40);
  const dangerMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.3, depthWrite: false });
  function setDanger(e, r) {
    if (r) {
      if (!e.danger) {
        e.danger = new THREE.Mesh(dangerGeo, dangerMat);
        e.danger.rotation.x = -Math.PI / 2;
        e.danger.position.y = 0.07;
        scene.add(e.danger);
      }
      e.danger.scale.setScalar(r);
      e.danger.position.x = e.x; e.danger.position.z = e.z;
    } else if (e.danger) { scene.remove(e.danger); e.danger = null; }
  }

  // ---------- qurol / otish ----------
  function equip(id) {
    if (!me || !me.owned[id] || me.weapon === id) return;
    me.weapon = id;
    me.reload = 0;
    setWeapon(me.fig, id);
    blip(520, 0.06, 0.06, 'square');
  }

  function cycleWeapon(dir) {
    if (!me) return;
    const n = WEAPONS.length;
    for (let k = 1; k <= n; k++) {
      const id = (me.weapon + dir * k + n * 10) % n;
      if (me.owned[id]) { equip(id); return; }
    }
  }

  function startReload() {
    if (!me || me.reload > 0) return;
    const w = WEAPONS[me.weapon];
    if (me.mags[me.weapon] >= w.mag) return;
    me.reload = w.reload;
    blip(300, 0.15, 0.08, 'square', -100);
  }

  function fireWeapon(P, isMe) {
    const w = WEAPONS[P.weapon] || WEAPONS[0];
    const base = Math.atan2(P.dx, P.dz);
    let ox = 0, oz = 0;
    for (let i = 0; i < w.pellets; i++) {
      const a = base + rand(-w.spread, w.spread);
      const dx = Math.sin(a), dz = Math.cos(a);
      const origin = new THREE.Vector3(P.x + dx * w.muz, 1.5, P.z + dz * w.muz);
      ox = origin.x; oz = origin.z;
      const mesh = new THREE.Mesh(w.rocket ? rocketGeo : bulletGeo, w.rocket ? rocketMat : bulletMat);
      mesh.position.copy(origin);
      mesh.lookAt(origin.x + dx, origin.y, origin.z + dz);
      scene.add(mesh);
      bullets.push({
        mesh, dx, dz, life: w.life || 1.1, speed: w.speed || 70, dmg: w.dmg, pierce: w.pierce || 0,
        rocket: !!w.rocket, oneShot: !!w.oneShot,
        hits: new Set(), auth: mode !== 'guest', owner: P.id,
      });
    }
    P.fig.recoil = 1;
    if (isMe) {
      P.mags[P.weapon]--;
      P.cd = w.rate;
      shake = Math.max(shake, w.kick);
      muzzleLight.position.set(ox, 1.5, oz);
      muzzleLight.intensity = 45;
      muzzleT = 0.045;
      noise(...w.snd);
      if (P.mags[P.weapon] <= 0) startReload();
    } else if (me && Math.hypot(P.x - me.x, P.z - me.z) < 30) {
      noise(w.snd[0], w.snd[1] * 0.35, w.snd[2]);
    }
  }

  function hurtFx() {
    shake = Math.max(shake, 0.3);
    call('onHurt');
    blip(140, 0.18, 0.2, 'sawtooth', -60);
  }

  function damagePlayer(P, n) {
    if (P.dead) return;
    P.hp -= n;
    if (P.isMe) hurtFx();
    if (P.hp <= 0) { P.hp = 0; P.dead = true; P.fig.shadow.visible = false; }
  }

  // ---------- do'kon ----------
  function processBuy(P, k) {
    if (!P || P.dead || !inBreak) return false;
    if (k === 'med') {
      if (P.coins < MEDKIT.price || P.hp >= 100) return false;
      P.coins -= MEDKIT.price; P.hp = 100;
      return true;
    }
    const m = /^w(\d)$/.exec(k);
    if (!m) return false;
    const w = WEAPONS[+m[1]];
    if (!w || w.admin || P.owned[w.id] || P.coins < w.price) return false;
    P.coins -= w.price;
    P.owned[w.id] = true;
    return true;
  }

  function buy(k) {
    if (!me || state !== 'play') return;
    if (mode === 'guest') { if (room) room.send({ t: 'buy', i: myId, k }); return; }
    if (processBuy(me, k)) {
      blip(700, 0.12, 0.12, 'sine', 300);
      const m = /^w(\d)$/.exec(k);
      if (m) equip(+m[1]);
    }
  }

  // ---------- dushmanlar ----------
  function makeEnemyFig(ty, female, pal) {
    const d = ZT[ty] || ZT[0];
    const fem = d.female ?? !!female;
    const fig = buildFigure({
      head: fem ? 'headF' : 'headM', torso: fem ? 'torsoF' : 'torsoM', helmet: !!d.helmet, zombie: true,
      skin: d.skin, top: d.top < 0 ? ZOMBIE_TOPS[pal % ZOMBIE_TOPS.length] : d.top, legs: 0x2f3440, helm: 0x2b2b33,
    });
    fig.root.scale.setScalar(d.scale);
    return { fig, sc: d.scale };
  }

  function pickType() {
    const pool = Object.entries(ZT).filter(([, d]) => !d.boss && d.from <= wave);
    const total = pool.reduce((s, [, d]) => s + d.wt, 0);
    let r = Math.random() * total;
    for (const [k, d] of pool) { r -= d.wt; if (r <= 0) return +k; }
    return 0;
  }

  function spawnEnemyOfType(ty, px, pz) {
    const d = ZT[ty];
    const female = Math.random() < 0.5;
    const pal = Math.floor(Math.random() * ZOMBIE_TOPS.length);
    const { fig, sc } = makeEnemyFig(ty, female, pal);
    let x = px, z = pz;
    if (x === undefined) {
      const ref = me || { x: 0, z: 0 };
      let tries = 0;
      do {
        x = rand(-ARENA + 2, ARENA - 2);
        z = rand(-ARENA + 2, ARENA - 2);
        if (Math.random() < 0.8) { if (Math.random() < 0.5) x = Math.sign(x || 1) * (ARENA - 2); else z = Math.sign(z || 1) * (ARENA - 2); }
        tries++;
      } while (Math.hypot(x - ref.x, z - ref.z) < 18 && tries < 30);
    }
    x = clamp(x, -ARENA + 2, ARENA - 2); z = clamp(z, -ARENA + 2, ARENA - 2);
    const k = Math.max(1, Math.floor(wave / 5));
    const hp = Math.round(d.hp * (d.boss ? 1 + 0.55 * (k - 1) : 1 + 0.1 * (wave - 1)));
    const e = {
      id: nextEnemyId++, ty, fig, x, z, sc, r: 0.85 * sc, female: female ? 1 : 0, pal, boss: !!d.boss,
      hp, maxHp: hp, speed: rand(d.speed[0], d.speed[1]) + (d.boss ? 0 : Math.min(wave * 0.05, 0.8)),
      hitCd: 0.4, hitFlash: 0, dying: false, t: 0, ang: 0, fx: 0,
      st: 'idle', stT: 0, kind: 0, dashHit: false, dirx: 0, dirz: 1, summoned: false,
      t1: rand(2, 4), t2: rand(4, 7), danger: null,
    };
    fig.root.position.set(x, 0, z);
    scene.add(fig.root);
    enemies.push(e);
    return e;
  }

  function dropChance(e) { return e.boss ? 1 : e.ty === 5 ? 0.6 : 0.13; }

  function killEnemy(e, ownerId, noReward = false) {
    if (e.dying) return;
    e.dying = true;
    e.t = 0;
    e.fx = 0;
    setDanger(e, 0);
    e.fig.shadow.visible = false;
    flash(e.fig, 0);
    const d = ZT[e.ty];
    burst(e.x, 1.2 * e.sc, e.z, [0xffc928, 0xe04b3a, 0x2a6fdb, 0x45a05a, 0xffffff], e.boss ? 40 : e.sc > 1.2 ? 14 : 8);
    blip(220, 0.12, 0.12, 'square', -120);
    if (!noReward) {
      score += d.score;
      if (e.boss) players.forEach(P => { P.coins += Math.round(d.coin * 0.6); });
      else { const o = players.get(ownerId); if (o) o.coins += d.coin; }
      if (Math.random() < dropChance(e)) addPickup(nextPickupId++, e.x, e.z, 12);
    }
    if (e.ty === 3 || e.ty === 12) explode(e.x, e.z, e.ty === 12 ? 7 : 4.8, e.ty === 12 ? 30 : 28, 8);
  }

  function explode(x, z, r, dmgP, dmgE) {
    for (const P of players.values()) {
      if (P.dead) continue;
      const d = Math.hypot(P.x - x, P.z - z);
      if (d < r) damagePlayer(P, Math.round(dmgP * (1 - 0.5 * d / r)));
    }
    for (const e of [...enemies]) {
      if (e.dying) continue;
      if (Math.hypot(e.x - x, e.z - z) < r + e.r) {
        e.hp -= dmgE; e.hitFlash = 1;
        if (e.hp <= 0) killEnemy(e, null, false);
      }
    }
    burst(x, 1, z, BOOM, 22);
    noise(0.5, 0.5, 500);
    blip(80, 0.3, 0.3, 'sawtooth', -40);
    if (me && Math.hypot(me.x - x, me.z - z) < 20) shake = Math.max(shake, 0.5);
  }

  function stomp(e, R, dmg) {
    for (const P of players.values()) {
      if (!P.dead && Math.hypot(P.x - e.x, P.z - e.z) < R) damagePlayer(P, dmg);
    }
    burst(e.x, 0.4, e.z, [0x8a6a3a, 0x6b5030, 0xb59a6a], 26);
    noise(0.45, 0.45, 400);
    shake = Math.max(shake, 0.55);
  }

  // ---------- kislota o'qlari ----------
  const acidGeo = new THREE.SphereGeometry(0.3, 10, 8);
  const acidMat = new THREE.MeshBasicMaterial({ color: 0x8dff4a });
  function addEProjMesh(id, x, z) {
    const mesh = new THREE.Mesh(acidGeo, acidMat);
    mesh.position.set(x, 1.4, z);
    scene.add(mesh);
    return mesh;
  }
  function fireAcid(x, z, dx, dz, dmg, speed) {
    const id = nextProjId++;
    const px = x + dx * 1.2, pz = z + dz * 1.2;
    eprojs.set(id, { id, mesh: addEProjMesh(id, px, pz), x: px, z: pz, tx: px, tz: pz, dx, dz, speed, dmg, life: 3.2 });
  }
  function updateEProjHost(dt) {
    for (const [id, p] of [...eprojs]) {
      p.x += p.dx * p.speed * dt; p.z += p.dz * p.speed * dt;
      p.mesh.position.set(p.x, 1.4, p.z);
      p.life -= dt;
      let gone = p.life <= 0 || Math.abs(p.x) > ARENA || Math.abs(p.z) > ARENA;
      if (!gone) for (const o of obstacles) if (Math.abs(p.x - o.x) < o.hx && Math.abs(p.z - o.z) < o.hz) { gone = true; break; }
      if (!gone) for (const P of players.values()) {
        if (!P.dead && Math.hypot(P.x - p.x, P.z - p.z) < 1.0) { damagePlayer(P, p.dmg); gone = true; break; }
      }
      if (gone) { scene.remove(p.mesh); eprojs.delete(id); }
    }
  }
  function updateEProjGuest(dt) {
    const k = 1 - Math.exp(-16 * dt);
    for (const p of eprojs.values()) {
      p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
      p.mesh.position.set(p.x, 1.4, p.z);
    }
  }

  // ---------- sog'liq paketi ----------
  const packGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  const packMat = new THREE.MeshStandardMaterial({ color: 0xe03030, roughness: 0.3 });
  const crossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  function addPickup(id, x, z, t) {
    if (pickups.has(id)) return;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(packGeo, packMat));
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.18), crossMat); c1.position.y = 0.47;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.6), crossMat); c2.position.y = 0.47;
    g.add(c1, c2);
    g.position.set(x, 0.7, z);
    scene.add(g);
    pickups.set(id, { id, g, x, z, t });
  }

  // ---------- to'lqinlar ----------
  function banner(text, ms = 2000) { call('onBanner', text, ms); }

  function startWave() {
    wave++;
    inBreak = false;
    spawnT = 0.5;
    toSpawn = Math.min(40, 4 + wave * 3);
    if (wave % 5 === 0) {
      const ty = BOSS_ORDER[(wave / 5 - 1) % BOSS_ORDER.length];
      spawnEnemyOfType(ty);
      toSpawn = 6 + wave;
      banner(`BOSS: ${ZT[ty].name}`, 3200);
    } else banner(`${wave}-TO'LQIN`);
  }

  // ---------- dunyoni boshlash / tugatish ----------
  function clearWorld() {
    enemies.forEach(e => { scene.remove(e.fig.root); setDanger(e, 0); });
    guestEnemies.forEach(e => { scene.remove(e.fig.root); setDanger(e, 0); });
    bullets.forEach(b => scene.remove(b.mesh));
    particles.forEach(p => scene.remove(p.m));
    pickups.forEach(p => scene.remove(p.g));
    eprojs.forEach(p => scene.remove(p.mesh));
    enemies = []; bullets = []; particles = [];
    guestEnemies.clear(); pickups.clear(); eprojs.clear();
  }

  function resetWorld() {
    clearWorld();
    let i = 0;
    for (const P of players.values()) {
      const sp = spawnPos(i++);
      P.x = P.tx = sp.x; P.z = P.tz = sp.z;
      P.fcd = 0; P.firing = false; P.held = false; P.cd = 0;
      P.coins = START_COINS;
      P.owned = WEAPONS.map((w, k) => k === 0 || (w.admin ? admin : freeMode));
      P.mags = WEAPONS.map(w => w.mag);
      P.weapon = 0;
      setWeapon(P.fig, 0);
      revive(P, 100);
      P.fig.root.position.set(P.x, 0, P.z);
    }
    wave = 0; score = 0; inBreak = false; lastBr = 0; lastWave = 0; breakLeft = 0; overT = 1.2;
    shopOpen = false;
    if (mode !== 'guest') startWave();
  }

  function beginSession(m, rm, name, free = false) {
    stopSession(false);
    freeMode = !!free;
    try { audio().resume(); } catch (e) { /* ixtiyoriy */ }
    mode = m; room = rm; myName = name || 'Askar';
    myId = rm ? rm.id : 'solo';
    if (idleFig) scene.remove(idleFig.root);

    const list = rm ? [...rm.players] : [{ id: 'solo', name: myName }];
    if (!list.some(p => p.id === myId)) list.push({ id: myId, name: myName });
    list.forEach((p, i) => players.set(p.id, makeP(p.id, p.name, i, p.id === myId)));
    me = players.get(myId);

    if (rm) {
      unsubMsg = rm.onMsg(onNetMsg);
      unsubPl = rm.onPlayers(syncPlayers);
    }
    resetWorld();
    state = 'play';
    call('onState', 'play');
  }

  function stopSession(showIdle = true) {
    if (unsubMsg) unsubMsg();
    if (unsubPl) unsubPl();
    unsubMsg = unsubPl = null;
    clearWorld();
    players.forEach(P => scene.remove(P.fig.root));
    players.clear();
    me = null; room = null;
    mode = 'idle'; state = 'idle';
    muzzleLight.intensity = 0;
    touch.mx = touch.mz = 0; touch.fire = false;
    if (showIdle && idleFig) scene.add(idleFig.root);
  }

  function doOver(info) {
    if (state === 'over') return;
    state = 'over';
    if (mode === 'guest' && info) { wave = info.w; score = info.sc; }
    if (score > best) {
      best = score;
      try { localStorage.setItem('brickSoldiersBest', best); } catch (e) { /* ixtiyoriy */ }
    }
    if (mode !== 'guest' && room) room.send({ t: 'over', w: wave, sc: score });
    call('onOver', { wave, score, best, canRestart: mode !== 'guest' });
    call('onState', 'over');
  }

  // ---------- tarmoq ----------
  function onNetMsg(m) {
    if (!m || !m.t) return;
    if (m.t === 'in') {
      const P = players.get(m.i);
      if (!P || P.isMe) return;
      P.tx = m.x; P.tz = m.z; P.dx = m.dx; P.dz = m.dz; P.mv = m.m; P.firing = !!m.f;
      if (typeof m.w === 'number' && m.w !== P.weapon && WEAPONS[m.w] && (mode === 'guest' || P.owned[m.w] || (m.a && WEAPONS[m.w].admin))) {
        P.weapon = m.w;
        setWeapon(P.fig, m.w);
      }
    } else if (m.t === 'buy') {
      if (mode === 'host') processBuy(players.get(m.i), m.k);
    } else if (m.t === 'snap') {
      if (mode === 'guest' && state !== 'idle') applySnapshot(m);
    } else if (m.t === 'start') {
      if (mode !== 'guest') return;
      if (state === 'play' && !m.r) return;
      resetWorld();
      state = 'play';
      call('onState', 'play');
    } else if (m.t === 'over') {
      if (mode === 'guest') doOver(m);
    }
  }

  function sendInput(dt) {
    if (!room || !me) return;
    inputT += dt;
    if (inputT < 1 / INPUT_HZ) return;
    inputT = 0;
    room.send({ t: 'in', i: myId, x: r2(me.x), z: r2(me.z), dx: r2(me.dx), dz: r2(me.dz), m: me.mv ? 1 : 0, f: me.firing && !me.dead ? 1 : 0, w: me.weapon, a: admin ? 1 : 0 });
  }

  function sendSnapshot(dt) {
    if (!room || mode !== 'host') return;
    snapT += dt;
    if (snapT < 1 / SNAP_HZ) return;
    snapT = 0;
    room.send({
      t: 'snap', w: wave, sc: score, br: inBreak ? 1 : 0, bt: Math.ceil(Math.max(0, breakT)),
      pl: [...players.values()].map(p => [p.id, Math.ceil(p.hp), p.coins, maskOf(p.owned)]),
      en: enemies.map(e => [e.id, r2(e.x), r2(e.z), e.ty, e.female, e.pal, e.dying ? 1 : 0, e.hitFlash > 0.4 ? 1 : 0, r2(e.ang), Math.max(0, Math.round(e.hp / e.maxHp * 100)), e.fx]),
      pk: [...pickups.values()].map(k => [k.id, r2(k.x), r2(k.z)]),
      ep: [...eprojs.values()].map(p => [p.id, r2(p.x), r2(p.z)]),
    });
  }

  function applySnapshot(m) {
    if (m.w !== lastWave) {
      lastWave = m.w;
      if (m.w > 0) banner(m.w % 5 === 0 ? 'BOSS TO\'LQINI!' : `${m.w}-TO'LQIN`, m.w % 5 === 0 ? 3200 : 2000);
    }
    wave = m.w; score = m.sc; breakLeft = m.bt;
    if (m.br && !lastBr) banner("To'lqin tugadi! Do'kon ochiq", 2500);
    lastBr = m.br;

    for (const [id, hp, coins, mask] of m.pl) {
      const P = players.get(id);
      if (!P) continue;
      if (P.isMe && hp < P.hp) hurtFx();
      P.hp = hp;
      P.coins = coins;
      const newOwned = ownedFrom(mask);
      if (P.isMe && admin) WEAPONS.forEach(w => { if (w.admin) newOwned[w.id] = true; });
      if (P.isMe) {
        let gained = -1;
        newOwned.forEach((v, i) => { if (v && !P.owned[i]) gained = i; });
        P.owned = newOwned;
        if (gained >= 0) equip(gained);
      } else P.owned = newOwned;
      if (hp <= 0 && !P.dead) { P.dead = true; P.fig.shadow.visible = false; }
      else if (hp > 0 && P.dead) revive(P, hp);
    }

    const seen = new Set();
    for (const [id, x, z, ty, fem, pal, dying, fl, ang, pct, fx] of m.en) {
      seen.add(id);
      let e = guestEnemies.get(id);
      if (!e) {
        const { fig, sc } = makeEnemyFig(ty, !!fem, pal);
        fig.root.position.set(x, 0, z);
        scene.add(fig.root);
        e = { id, ty, fig, sc, boss: !!ZT[ty].boss, x, z, tx: x, tz: z, ang, tang: ang, dying: false, t: 0, hitFlash: 0, pct: 100, fx: 0, danger: null };
        guestEnemies.set(id, e);
      }
      e.tx = x; e.tz = z; e.tang = ang; e.pct = pct; e.fx = fx;
      if (fl && e.hitFlash < 0.5) { e.hitFlash = 1; blip(120, 0.05, 0.06, 'square'); }
      if (dying && !e.dying) {
        e.dying = true; e.t = 0; e.fx = 0; setDanger(e, 0); e.fig.shadow.visible = false; flash(e.fig, 0);
        burst(e.x, 1.2 * e.sc, e.z, [0xffc928, 0xe04b3a, 0x2a6fdb, 0x45a05a, 0xffffff], e.boss ? 40 : 10);
        blip(220, 0.12, 0.12, 'square', -120);
        if (e.ty === 3 || e.ty === 12) {
          burst(e.x, 1, e.z, BOOM, 22);
          noise(0.5, 0.5, 500);
          if (me && Math.hypot(me.x - e.x, me.z - e.z) < 20) shake = Math.max(shake, 0.5);
        }
      }
    }
    for (const [id, e] of [...guestEnemies]) {
      if (!seen.has(id)) { scene.remove(e.fig.root); setDanger(e, 0); guestEnemies.delete(id); }
    }

    const seenPk = new Set();
    for (const [id, x, z] of m.pk) { seenPk.add(id); addPickup(id, x, z, 99); }
    for (const [id, k] of [...pickups]) {
      if (!seenPk.has(id)) { scene.remove(k.g); pickups.delete(id); }
    }

    const seenEp = new Set();
    for (const [id, x, z] of m.ep) {
      seenEp.add(id);
      const p = eprojs.get(id);
      if (p) { p.tx = x; p.tz = z; }
      else eprojs.set(id, { id, mesh: addEProjMesh(id, x, z), x, z, tx: x, tz: z });
    }
    for (const [id, p] of [...eprojs]) {
      if (!seenEp.has(id)) { scene.remove(p.mesh); eprojs.delete(id); }
    }
  }

  // ---------- yangilash ----------
  const touch = { mx: 0, mz: 0, fire: false, aimAt: -99, active: false };

  function nearestEnemy(x, z, maxD) {
    let bestE = null, bd = maxD * maxD;
    const list = mode === 'guest' ? [...guestEnemies.values()] : enemies;
    for (const e of list) {
      if (e.dying) continue;
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d < bd) { bd = d; bestE = e; }
    }
    return bestE;
  }

  function updateMe(dt) {
    const p = me;
    if (p.dead) { killVisual(p, dt); p.firing = false; return; }

    // harakat: klaviatura yoki joystik
    const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const kz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    let vx = 0, vz = 0;
    const kl = Math.hypot(kx, kz);
    if (kl > 0) { vx = kx / kl; vz = kz / kl; }
    else {
      const tl = Math.hypot(touch.mx, touch.mz);
      if (tl > 0.1) { const mg = Math.min(1, tl); vx = (touch.mx / tl) * mg; vz = (touch.mz / tl) * mg; }
    }
    const sp = Math.hypot(vx, vz);
    p.mv = sp > 0.05 ? 1 : 0;
    if (sp > 0) {
      p.x += vx * PLAYER_SPEED * dt;
      p.z += vz * PLAYER_SPEED * dt;
      resolve(p, p.r);
    }

    // nishon: sichqoncha / ekranga barmoq / avto-nishon
    const wantFire = (mouseDown || keys.Space || touch.fire) && !shopOpen;
    const touchAimRecent = now - touch.aimAt < 1.2;
    if (touch.active && !touchAimRecent && (touch.fire || sp > 0.2)) {
      const t = touch.fire ? nearestEnemy(p.x, p.z, 18) : null;
      if (t) {
        const ax = t.x - p.x, az = t.z - p.z, d = Math.hypot(ax, az) || 1;
        p.dx = ax / d; p.dz = az / d;
      } else if (sp > 0.2) { p.dx = vx / sp; p.dz = vz / sp; }
    } else {
      raycaster.setFromCamera(mouse, camera);
      if (raycaster.ray.intersectPlane(aimPlane, aimPoint)) {
        const ax = aimPoint.x - p.x, az = aimPoint.z - p.z;
        const d = Math.hypot(ax, az);
        if (d > 0.6) { p.dx = ax / d; p.dz = az / d; }
      }
    }
    p.fig.root.rotation.y = Math.atan2(p.dx, p.dz);
    p.fig.root.position.set(p.x, 0, p.z);
    animateFigure(p.fig, dt, p.mv);

    // otish / qayta to'ldirish
    const w = WEAPONS[p.weapon];
    p.cd -= dt;
    if (p.reload > 0) {
      p.reload -= dt;
      if (p.reload <= 0) { p.mags[p.weapon] = w.mag; p.reload = 0; }
    } else if (p.mags[p.weapon] <= 0) startReload();
    p.firing = wantFire && p.reload <= 0 && p.mags[p.weapon] > 0;
    if (p.firing && p.cd <= 0 && (w.auto || !p.held)) fireWeapon(p, true);
    p.held = wantFire;
  }

  function updateRemotes(dt) {
    const k = Math.min(1, dt * 12);
    for (const P of players.values()) {
      if (P.isMe) continue;
      if (P.dead) { killVisual(P, dt); continue; }
      const ox = P.x, oz = P.z;
      P.x += (P.tx - P.x) * k;
      P.z += (P.tz - P.z) * k;
      P.fig.root.position.set(P.x, 0, P.z);
      P.fig.root.rotation.y = lerpAngle(P.fig.root.rotation.y, Math.atan2(P.dx, P.dz), k);
      const moving = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-3) > 0.8;
      animateFigure(P.fig, dt, P.mv || moving ? 1 : 0);
      const w = WEAPONS[P.weapon] || WEAPONS[0];
      P.fcd -= dt;
      if (P.firing && P.fcd <= 0) { fireWeapon(P, false); P.fcd = w.rate; }
      else if (!P.firing && P.fcd < 0) P.fcd = 0;
    }
  }

  function applyEnemyFlash(e) {
    let lv = e.hitFlash;
    if (e.ty === 3) lv = Math.max(lv, 0.35 + 0.3 * Math.sin(now * 9));
    if (e.fx === 2) lv = Math.max(lv, Math.sin(now * 30) > 0 ? 0.8 : 0.2);
    flash(e.fig, lv);
  }

  function summon(e, types) {
    for (const ty of types) spawnEnemyOfType(ty, e.x + rand(-3, 3), e.z + rand(-3, 3));
    blip(180, 0.25, 0.15, 'sawtooth', 120);
  }

  function startWind(e, kind, time) {
    e.st = 'wind'; e.kind = kind; e.stT = time; e.fx = kind;
  }

  /** Boss harakati; qaytaradi: yurish (0/1) */
  function bossAI(e, dt, t, dx, dz, d) {
    const dirx = dx / d, dirz = dz / d;
    const enraged = e.hp < e.maxHp * 0.5;
    let move = 0;
    e.t1 -= dt; e.t2 -= dt;
    if (e.st !== 'wind') e.fx = 0;

    if (e.ty === 11) {                       // Zahar malikasi
      const want = 10;
      if (d > want + 3) { e.x += dirx * e.speed * dt; e.z += dirz * e.speed * dt; move = 1; }
      else if (d < want - 3) { e.x -= dirx * e.speed * dt; e.z -= dirz * e.speed * dt; move = 1; }
      if (e.t1 <= 0) {
        const n = enraged ? 11 : 7, base = Math.atan2(dx, dz), step = enraged ? 0.2 : 0.17;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * step;
          fireAcid(e.x, e.z, Math.sin(a), Math.cos(a), 10, 11);
        }
        e.t1 = enraged ? 1.8 : 2.6;
      }
      if (e.t2 <= 0 && enemies.length < 26) { summon(e, [0, 4, 0]); e.t2 = 12; }
      return move;
    }

    // Titan (10) va Bomba qiroli (12)
    if (e.st === 'dash') {
      e.x += e.dirx * 16 * dt; e.z += e.dirz * 16 * dt;
      e.stT -= dt; move = 1;
      if (!e.dashHit && d < 2.4 * e.sc) { damagePlayer(t, 35); e.dashHit = true; }
      if (e.stT <= 0) { e.st = 'idle'; e.t1 = 6; }
    } else if (e.st === 'wind') {
      e.stT -= dt;
      e.ang = Math.atan2(dx, dz);
      if (e.stT <= 0) {
        if (e.kind === 1) {
          stomp(e, STOMP_R[e.ty], e.ty === 12 ? 35 : 30);
          e.st = 'idle'; e.fx = 0;
          if (e.ty === 10) e.t2 = 9; else e.t1 = enraged ? 3.5 : 5.5;
        } else {
          e.st = 'dash'; e.stT = 0.9; e.dashHit = false; e.fx = 0;
          e.dirx = dirx; e.dirz = dirz;
        }
      }
    } else {
      if (d > 1.6 * e.sc) { e.x += dirx * e.speed * dt; e.z += dirz * e.speed * dt; move = 1; }
      else { e.hitCd -= dt; if (e.hitCd <= 0) { damagePlayer(t, ZT[e.ty].dmg); e.hitCd = 1.1; } }
      if (e.ty === 10) {
        if (e.t2 <= 0 && d < 11) startWind(e, 1, 1.0);
        else if (e.t1 <= 0 && d > 5) startWind(e, 2, 0.7);
        if (enraged && !e.summoned) { e.summoned = true; summon(e, [1, 1, 1, 1]); banner('TITAN G\'AZABDA!', 1800); }
      } else {
        if (e.t1 <= 0) startWind(e, 1, 1.1);
        if (e.t2 <= 0 && enemies.length < 26) { summon(e, [3, 3, 3]); e.t2 = enraged ? 7 : 10; }
      }
    }
    return move;
  }

  function updateEnemiesHost(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dying) {
        e.t += dt;
        e.fig.root.rotation.x = Math.max(-Math.PI / 2, -e.t * 5);
        e.fig.root.position.y = -Math.max(0, e.t - 0.5) * 2;
        if (e.t > 1.1) { scene.remove(e.fig.root); enemies.splice(i, 1); }
        continue;
      }
      const target = nearestAlive(e.x, e.z);
      let moveAmt = 0;
      if (target) {
        const dx = target.x - e.x, dz = target.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        if (e.st !== 'wind' && e.st !== 'dash') e.ang = Math.atan2(dx, dz);
        const dmg = ZT[e.ty].dmg;
        if (e.boss) {
          moveAmt = bossAI(e, dt, target, dx, dz, d) ? 1 : 0;
        } else if (e.ty === 4) {                      // Tupuruvchi: uzoqdan otadi
          const want = 9;
          if (d > want + 3) { e.x += (dx / d) * e.speed * dt; e.z += (dz / d) * e.speed * dt; moveAmt = 1; }
          else if (d < want - 3) { e.x -= (dx / d) * e.speed * 0.8 * dt; e.z -= (dz / d) * e.speed * 0.8 * dt; moveAmt = 1; }
          e.t1 -= dt;
          if (e.t1 <= 0 && d < 22) { fireAcid(e.x, e.z, dx / d, dz / d, 8, 13); e.t1 = 2 + rand(0, 0.6); }
        } else {
          if (e.ty === 3 && d < 2.3) { killEnemy(e, null, true); continue; }   // Portlovchi o'zini portlatadi
          if (d > 1.35 * e.sc + 0.4) {
            e.x += (dx / d) * e.speed * dt;
            e.z += (dz / d) * e.speed * dt;
            moveAmt = Math.min(1, e.speed / 3);
          } else if (dmg > 0) {
            e.hitCd -= dt;
            if (e.hitCd <= 0) { damagePlayer(target, dmg); e.hitCd = 0.9; }
          }
        }
      }
      for (let j = 0; j < enemies.length; j++) {
        if (j === i || enemies[j].dying) continue;
        const o = enemies[j];
        if (e.boss && !o.boss) continue;           // boss mayda zombilarni itarmaydi
        const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz);
        const minD = e.r + o.r;
        if (od > 0 && od < minD) { const push = (minD - od) * 0.5; e.x += (ox / od) * push; e.z += (oz / od) * push; }
      }
      resolve(e, e.r);
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      applyEnemyFlash(e);
      setDanger(e, e.fx === 1 ? STOMP_R[e.ty] : 0);
      e.fig.root.position.set(e.x, 0, e.z);
      e.fig.root.rotation.y = e.ang;
      animateFigure(e.fig, dt, moveAmt);
    }
  }

  function updateEnemiesGuest(dt) {
    const k = 1 - Math.exp(-14 * dt);
    for (const e of guestEnemies.values()) {
      if (e.dying) {
        e.t += dt;
        e.fig.root.rotation.x = Math.max(-Math.PI / 2, -e.t * 5);
        e.fig.root.position.y = -Math.max(0, e.t - 0.5) * 2;
        continue;
      }
      const ox = e.x, oz = e.z;
      e.x += (e.tx - e.x) * k;
      e.z += (e.tz - e.z) * k;
      e.ang = lerpAngle(e.ang, e.tang, k);
      const moveAmt = Math.min(1, (Math.hypot(e.x - ox, e.z - oz) / Math.max(dt, 1e-3)) / 3);
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      applyEnemyFlash(e);
      setDanger(e, e.fx === 1 ? STOMP_R[e.ty] : 0);
      e.fig.root.position.set(e.x, 0, e.z);
      e.fig.root.rotation.y = e.ang;
      animateFigure(e.fig, dt, moveAmt);
    }
  }

  function segDist2(px, pz, ax, az, bx, bz) {
    const abx = bx - ax, abz = bz - az;
    const l2 = abx * abx + abz * abz || 1e-9;
    const t = clamp(((px - ax) * abx + (pz - az) * abz) / l2, 0, 1);
    const cx = ax + abx * t - px, cz = az + abz * t - pz;
    return cx * cx + cz * cz;
  }

  function rocketFx(x, z) {
    burst(x, 1, z, BOOM, 26);
    noise(0.55, 0.5, 600);
    blip(70, 0.35, 0.3, 'sawtooth', -30);
    if (me && Math.hypot(me.x - x, me.z - z) < 22) shake = Math.max(shake, 0.5);
  }

  /** RPG portlashi: oddiy zombi darrov o'ladi, boss jonining yarmini yo'qotadi (2 ta raketa). */
  function rocketBlast(x, z, owner) {
    for (const e of [...enemies]) {
      if (e.dying) continue;
      if (Math.hypot(e.x - x, e.z - z) < ROCKET_R + e.r) {
        e.hitFlash = 1;
        e.hp -= e.boss ? e.maxHp / 2 : e.maxHp;
        if (e.hp <= 0.001) killEnemy(e, owner);
      }
    }
    rocketFx(x, z);
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      const ox = b.mesh.position.x, oz = b.mesh.position.z;
      const sp = b.speed * dt;
      const nx = ox + b.dx * sp, nz = oz + b.dz * sp;
      b.mesh.position.x = nx; b.mesh.position.z = nz;
      b.life -= dt;
      let hit = b.life <= 0 || Math.abs(nx) > ARENA || Math.abs(nz) > ARENA;
      if (!hit) for (const o of obstacles) {
        if (Math.abs(nx - o.x) < o.hx && Math.abs(nz - o.z) < o.hz) { hit = true; break; }
      }
      if (!hit && b.auth) for (const e of enemies) {
        if (e.dying || b.hits.has(e.id)) continue;
        const rr = e.r * 1.1 + (b.rocket ? 0.5 : 0);
        if (segDist2(e.x, e.z, ox, oz, nx, nz) < rr * rr) {
          if (b.rocket) { hit = true; break; }          // portlash rocketBlast da
          b.hits.add(e.id);
          const dmg = b.oneShot ? (e.boss ? e.maxHp / 2 : e.maxHp) : b.dmg;
          e.hp -= dmg;
          e.hitFlash = 1;
          burst(nx, 1.4, nz, [0x86b565, 0xffc928], 2);
          blip(120, 0.05, 0.08, 'square');
          if (e.hp <= 0.001) killEnemy(e, b.owner);
          if (b.pierce > 0) b.pierce--;
          else { hit = true; break; }
        }
      }
      if (!hit && !b.auth && b.rocket) {               // mehmon: faqat ko'rinish uchun
        for (const e of guestEnemies.values()) {
          if (!e.dying && Math.hypot(e.x - nx, e.z - nz) < e.sc * 0.9 + 0.5) { hit = true; break; }
        }
      }
      if (hit) {
        if (b.rocket) { if (b.auth) rocketBlast(nx, nz, b.owner); else rocketFx(nx, nz); }
        scene.remove(b.mesh); bullets.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy -= 25 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.m.rotation.x += dt * 6; p.m.rotation.z += dt * 4;
      if (p.m.position.y < 0.15) { p.m.position.y = 0.15; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      p.life -= dt;
      p.m.scale.setScalar(Math.min(1, p.life * 2));
      if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
    }
  }

  function updatePickups(dt, time) {
    for (const [id, k] of [...pickups]) {
      k.g.rotation.y += dt * 2;
      k.g.position.y = 0.7 + Math.sin(time * 4) * 0.12;
      if (mode === 'guest') continue;
      k.t -= dt;
      let taken = false;
      for (const P of players.values()) {
        if (!P.dead && P.hp < 100 && Math.hypot(P.x - k.x, P.z - k.z) < 1.6) {
          P.hp = Math.min(100, P.hp + 25);
          if (P.isMe) blip(600, 0.15, 0.12, 'sine', 400);
          taken = true;
          break;
        }
      }
      if (taken || k.t <= 0) { scene.remove(k.g); pickups.delete(id); }
    }
  }

  function updateWaves(dt) {
    if (toSpawn > 0) {
      spawnT -= dt;
      if (spawnT <= 0 && enemies.length < 16) { spawnEnemyOfType(pickType()); toSpawn--; spawnT = Math.max(0.35, 0.8 - wave * 0.02); }
    } else if (!inBreak && enemies.length === 0) {
      inBreak = true; breakT = freeMode ? 6 : BREAK_T;
      eprojs.forEach(p => scene.remove(p.mesh)); eprojs.clear();
      players.forEach(P => {
        P.coins += 60 + 20 * wave;
        if (P.dead) revive(P, 60); else P.hp = Math.min(100, P.hp + 20);
      });
      banner(freeMode ? "To'lqin tugadi!" : "To'lqin tugadi! Do'kon ochiq", 2500);
    } else if (inBreak) {
      breakT -= dt;
      breakLeft = Math.ceil(Math.max(0, breakT));
      if (breakT <= 0) startWave();
    }
  }

  function checkGameOver(dt) {
    if (alivePlayers().length === 0) {
      overT -= dt;
      if (overT <= 0) doOver();
    } else overT = 1.2;
  }

  function pushHud(dt) {
    hudT += dt;
    if (hudT < 0.1) return;
    hudT = 0;
    let boss = null;
    const list = mode === 'guest' ? [...guestEnemies.values()] : enemies;
    for (const e of list) {
      if (e.boss && !e.dying) {
        boss = { name: ZT[e.ty].name, pct: mode === 'guest' ? e.pct : Math.max(0, Math.round(e.hp / e.maxHp * 100)) };
        break;
      }
    }
    const brk = mode === 'guest' ? lastBr === 1 : inBreak;
    if (!brk && shopOpen) shopOpen = false;
    call('onHud', {
      hp: me.hp, coins: me.coins, weapon: me.weapon, owned: [...me.owned],
      ammo: me.mags[me.weapon], mag: WEAPONS[me.weapon].mag, reloading: me.reload > 0,
      wave, score, best: Math.max(best, score), boss, inBreak: brk, breakLeft, free: freeMode,
      players: [...players.values()].map(p => ({ id: p.id, name: p.name, hp: p.hp, color: TEAM_CSS[p.colorIdx], me: p.isMe })),
    });
  }

  // ---------- asosiy sikl ----------
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(0, 17, 13);
  const camLook = new THREE.Vector3();
  let raf = 0;

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    now = time;

    if (state === 'play') {
      updateMe(dt);
      updateRemotes(dt);
      if (mode === 'guest') { updateEnemiesGuest(dt); updateEProjGuest(dt); }
      else { updateEnemiesHost(dt); updateEProjHost(dt); }
      updateBullets(dt);
      updateParticles(dt);
      updatePickups(dt, time);
      if (mode !== 'guest') {
        if (alivePlayers().length) updateWaves(dt);
        checkGameOver(dt);
        sendSnapshot(dt);
      }
      sendInput(dt);
      muzzleT -= dt;
      if (muzzleT <= 0) muzzleLight.intensity = 0;
      pushHud(dt);
    } else if (state === 'over') {
      updateParticles(dt);
    }

    if (state === 'idle') {
      if (idleFig) { idleFig.root.rotation.y = time * 0.6; animateFigure(idleFig, dt, 0); }
      const a = time * 0.15;
      camPos.set(Math.sin(a) * 15, 7, Math.cos(a) * 15);
      camera.position.copy(camPos);
      camera.lookAt(0, 2, 0);
    } else if (me) {
      let follow = me;
      if (me.dead) follow = alivePlayers()[0] || me;
      // tik (portret) ekranda kamera uzoqroq turadi
      const zoom = camera.aspect < 1 ? 1 + (1 - camera.aspect) * 0.9 : 1;
      const target = new THREE.Vector3(follow.x, 17 * zoom, follow.z + 13 * zoom);
      if (camPos.y < 16) camPos.copy(target);
      camPos.lerp(target, Math.min(1, dt * 6));
      shake = Math.max(0, shake - dt * 1.2);
      camera.position.set(camPos.x + rand(-1, 1) * shake, camPos.y + rand(-1, 1) * shake, camPos.z);
      camLook.set(follow.x, 1, follow.z);
      camera.lookAt(camLook);
    }
    renderer.render(scene, camera);
  }

  // ---------- boshqaruv (klaviatura, sichqoncha, sensorli ekran) ----------
  const el = renderer.domElement;
  const touchRecently = () => now - touch.lastTouch < 0.8;
  touch.lastTouch = -99;

  const onKeyDown = e => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    keys[e.code] = true;
    // yashirin kod: "supermen" terilsa admin qurollari ochiladi
    if (e.key && e.key.length === 1 && /[a-z]/i.test(e.key)) {
      codeBuf = (codeBuf + e.key.toLowerCase()).slice(-ADMIN_CODE.length);
      if (codeBuf === ADMIN_CODE) {
        setAdmin(true);
        call('onAdmin', true);
        call('onBanner', 'ADMIN yoqildi ✓', 2000);
        codeBuf = '';
      }
    }
    if (state !== 'play' && state !== 'paused') return;
    if (e.code === 'Space') e.preventDefault();
    if (state === 'play') {
      if (e.code === 'KeyR') startReload();
      if (e.code === 'KeyQ') cycleWeapon(1);
      const m = /^Digit([1-8])$/.exec(e.code);
      if (m) equip(+m[1] - 1);
    }
    if (e.code === 'KeyP' || (e.code === 'Escape' && !shopOpen)) togglePause();
  };
  const onKeyUp = e => { keys[e.code] = false; };
  const onBlur = () => {
    Object.keys(keys).forEach(k => (keys[k] = false));
    mouseDown = false;
    if (state === 'play' && mode === 'solo' && !touch.active) togglePause();
  };
  const onMouseDown = e => { if (e.button === 0 && !touchRecently()) mouseDown = true; };
  const onMouseUp = e => { if (e.button === 0) mouseDown = false; };
  const onMouseMove = e => {
    if (touchRecently()) return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };
  const onWheel = e => {
    if (state !== 'play' || shopOpen) return;
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };
  // Ekranga barmoq tekkizib/sudrab nishon olish (joystik va tugmalar alohida elementlar)
  const onPointer = e => {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    touch.active = true;
    touch.lastTouch = now;
    touch.aimAt = now;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };
  const onCtx = e => e.preventDefault();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  el.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  el.addEventListener('wheel', onWheel, { passive: true });
  el.addEventListener('pointerdown', onPointer);
  el.addEventListener('pointermove', onPointer);
  el.addEventListener('contextmenu', onCtx);

  function setAdmin(on) {
    admin = !!on;
    if (!me) return;
    WEAPONS.forEach(w => { if (w.admin) me.owned[w.id] = admin; });
    if (!admin && WEAPONS[me.weapon].admin) { me.weapon = 0; me.reload = 0; setWeapon(me.fig, 0); }
  }

  function togglePause() {
    if (mode !== 'solo') return;   // onlayn o'yinni to'xtatib bo'lmaydi
    if (state === 'play') { state = 'paused'; call('onState', 'paused'); }
    else if (state === 'paused') { state = 'play'; clock.getDelta(); call('onState', 'play'); }
  }

  frame();

  // ---------- tashqi API ----------
  return {
    loadModels,
    startSolo(name, free = false) { beginSession('solo', null, name, free); },
    startNet(rm, name) { beginSession(rm.isHost ? 'host' : 'guest', rm, name, false); },
    broadcastStart() { if (room && mode === 'host') room.send({ t: 'start', r: 1 }); },
    restart() {
      if (mode === 'guest') return;
      resetWorld();
      state = 'play';
      if (room) room.send({ t: 'start', r: 1 });
      call('onState', 'play');
    },
    togglePause,
    setAdmin,
    buy,
    equip,
    cycleWeapon,
    reload: startReload,
    setShop(open) { shopOpen = !!open; },
    /** Joystik: x, z -1..1 oralig'ida */
    setMove(x, z) { touch.active = true; touch.lastTouch = now; touch.mx = x; touch.mz = z; },
    setFire(on) { touch.active = true; touch.lastTouch = now; touch.fire = !!on; },
    stop() { stopSession(true); },
    dispose() {
      cancelAnimationFrame(raf);
      stopSession(false);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.dispose();
      el.remove();
    },
  };
}
