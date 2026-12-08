// Petit Jardin : chaque séance de sport fait pousser un jardin low poly vivant.
import * as THREE from './lib/three.module.min.js';

/* ------------------------------------------------------------------ */
/* Données                                                             */
/* ------------------------------------------------------------------ */
const KEY = 'petit-jardin-v1';
const ACTS = {
  marche:     {l:'Marche',         e:'🚶‍♀️', met:3.5, kmh:5,  fam:'foret'},
  rapide:     {l:'Marche rapide',  e:'👟', met:4.3, kmh:6,  fam:'foret'},
  rando:      {l:'Rando',          e:'🥾', met:6.0, kmh:4,  fam:'foret'},
  course:     {l:'Course',         e:'🏃‍♀️', met:9.8, kmh:10, fam:'prairie'},
  velo:       {l:'Vélo',           e:'🚲', met:6.8, kmh:18, fam:'champ'},
  natation:   {l:'Natation',       e:'🏊‍♀️', met:6.0, kmh:2,  fam:'eau'},
  yoga:       {l:'Yoga',           e:'🧘‍♀️', met:2.5, fam:'zen'},
  pilates:    {l:'Pilates',        e:'🤸‍♀️', met:3.5, fam:'zen'},
  renfo:      {l:'Renfo, élastiques', e:'💪', met:3.5, fam:'potager'},
  danse:      {l:'Danse',          e:'💃', met:5.0, fam:'champ'},
  etirements: {l:'Étirements',     e:'🙆‍♀️', met:2.3, fam:'zen'},
  autre:      {l:'Autre',          e:'✨', met:4.0, fam:'prairie'},
};
// Ce qui pousse, par famille d'activité et par palier de gouttes (0: 3-9, 1: 10-24, 2: 25-49, 3: 50-89, 4: 90+)
const FAM = {
  prairie: [['herbe','tulipe'], ['tulipe','tournesol'], ['buisson','tournesol'], ['lapin'], ['renard']],
  foret:   [['champignon','herbe'], ['champignon','petitSapin'], ['sapin','arbre'], ['ecureuil','herisson'], ['cabane']],
  zen:     [['caillou','herbe'], ['lanterne','tulipe'], ['bambou'], ['papillons'], ['cerisier']],
  champ:   [['coquelicot'], ['coquelicot','tournesol'], ['ruche'], ['papillons','lapin'], ['moulin']],
  eau:     [['roseaux'], ['roseaux','tulipe'], ['mare'], ['canard'], ['grandeMare']],
  potager: [['radis','salade'], ['carottes','fraises','chou'], ['tomates','potager','courge'], ['herisson'], ['serre','pommier']],
};
const NAMES = {
  herbe:['Touffe d’herbe','🌿'], tulipe:['Tulipes','🌷'], tournesol:['Tournesol','🌻'], buisson:['Buisson fleuri','🌸'],
  lapin:['Lapin','🐇'], renard:['Renard','🦊'], champignon:['Champignons','🍄'], petitSapin:['Petit sapin','🌲'],
  sapin:['Sapin','🌲'], arbre:['Arbre','🌳'], ecureuil:['Écureuil','🐿️'], herisson:['Hérisson','🦔'], cabane:['Cabane','🛖'],
  caillou:['Caillou moussu','🪨'], lanterne:['Lanterne','🏮'], bambou:['Bambous','🎋'], papillons:['Papillons','🦋'],
  cerisier:['Cerisier en fleur','🌸'], coquelicot:['Coquelicots','🌺'], ruche:['Ruche','🐝'], moulin:['Moulin','🌬️'],
  roseaux:['Roseaux','🌾'], mare:['Petite mare','💧'], canard:['Canard','🦆'], grandeMare:['Mare et grenouille','🐸'],
  chou:['Choux','🥬'], salade:['Salades','🥬'], radis:['Radis','🌱'], carottes:['Carottes','🥕'], fraises:['Fraisier','🍓'], tomates:['Tomates','🍅'], courge:['Potiron','🎃'], serre:['Petite serre','🪴'], potager:['Potager','🥕'], pommier:['Pommier','🍎'], oiseau:['Oiseau chanteur','🐦'],
};
const SIZE = {serre:1.0, courge:.5, tomates:.45, cabane:1.1, moulin:1.0, grandeMare:1.2, mare:0.9, cerisier:1.0, pommier:0.95, arbre:0.9, sapin:0.8, potager:0.9, ruche:0.55, bambou:0.6, buisson:0.55};
const ANIMALS = new Set(['lapin','renard','ecureuil','herisson','canard','papillons','oiseau']);
const TIER_TXT = ['une petite pousse','une fleur ou un buisson','une belle plante','un petit animal','quelque chose de rare'];

function load(){
  try{ const d = JSON.parse(localStorage.getItem(KEY)); if(d && Array.isArray(d.sessions)) return d; }catch(e){}
  return {v:1, name:'Joane', goal:3, birthday:'23/04', sessions:[], bonus:[]};
}
let data = load();
data.bonus ||= [];
if(data.birthday === undefined) data.birthday = '23/04';
const save = () => localStorage.setItem(KEY, JSON.stringify(data));

function dropsFor(act, min, feel){
  const a = ACTS[act]; if(!a || !min) return 0;
  const base = a.met * min / 10;
  const bonus = min <= 30 ? 1 : Math.min(1.6, 1 + 0.2 * (min - 30) / 30);
  return Math.max(3, Math.round(base * bonus * (feel || 1)));
}
const tierOf = d => d >= 90 ? 4 : d >= 50 ? 3 : d >= 25 ? 2 : d >= 10 ? 1 : 0;
const totalDrops = () => data.sessions.reduce((s, x) => s + x.drops, 0);
const parcels = t => Math.min(12, Math.floor(t / 300));
const radiusFor = t => 2.6 + 0.55 * parcels(t);

const dayKey = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
const todayKey = () => dayKey(new Date());
function weekStart(d){ const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x; }
function sessionsThisWeek(){ const ws = weekStart(new Date()).getTime(); return data.sessions.filter(s => new Date(s.date+'T12:00').getTime() >= ws).length; }
function daysSinceLast(){
  if(!data.sessions.length) return 0;
  const last = data.sessions.reduce((m, s) => s.date > m ? s.date : m, '');
  return Math.floor((new Date(todayKey()+'T12:00') - new Date(last+'T12:00')) / 864e5);
}
const moodOf = d => d >= 14 ? 3 : d >= 7 ? 2 : d >= 4 ? 1 : 0;

// Petit générateur pseudo-aléatoire déterministe
function rng(seed){ let s = 0; for(const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function placeFor(kind, R, seed){
  const r = rng(seed), others = [...data.sessions, ...data.bonus].filter(s => s.x != null);
  const me = SIZE[kind] || 0.4; let best = null, bestScore = -1;
  for(let i = 0; i < 40; i++){
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (R - 0.5 - me * 0.5);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    let score = 9;
    for(const o of others){ const gap = Math.hypot(o.x - x, o.z - z) - (SIZE[o.kind] || 0.4) - me; score = Math.min(score, gap); }
    score = Math.min(score, 0.9 - Math.hypot(x, z) * 0.02 + 1); // légère préférence pour l'intérieur
    if(score > bestScore){ bestScore = score; best = {x, z}; }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Scène 3D                                                            */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('scene');
let renderer;
try{ renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true}); }
catch(e){ document.getElementById('nogl').hidden = false; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const hemi = new THREE.HemisphereLight(0xFFF6E0, 0x9CB98A, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xFFF1D6, 2.1);
sun.position.set(6, 12, 4); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, {left:-11, right:11, top:11, bottom:-11, near:1, far:40});
scene.add(sun);

const MATS = {};
function mat(hex){ return MATS[hex] ||= new THREE.MeshLambertMaterial({color:hex, flatShading:true}); }
function mesh(geo, hex, x=0, y=0, z=0){ const m = new THREE.Mesh(geo, mat(hex)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const G = {
  cone:(r,h,s=6)=>new THREE.ConeGeometry(r,h,s), cyl:(a,b,h,s=7)=>new THREE.CylinderGeometry(a,b,h,s),
  ico:(r,d=0)=>new THREE.IcosahedronGeometry(r,d), dodec:r=>new THREE.DodecahedronGeometry(r), box:(x,y,z)=>new THREE.BoxGeometry(x,y,z),
  oct:r=>new THREE.OctahedronGeometry(r),
};

/* --- Saison --- */
// Pour tester une ambiance : #printemps, #ete, #automne, #hiver, #halloween, #noel, #paques, #valentin, #nouvelan (combinable avec demo : #demo-halloween)
const TAGS = location.hash.slice(1).split('-');
function easter(y){ const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1; return new Date(y,mo-1,da); }
function eventOf(d){ const m = d.getMonth(), j = d.getDate(), e = easter(d.getFullYear()), diff = Math.round((new Date(d.getFullYear(), m, j) - e) / 864e5);
  const bd = /^(\d{1,2})\/(\d{1,2})$/.exec(data.birthday || ''); if(bd && +bd[1] === j && +bd[2] === m + 1) return 'anniv';
  if((m === 11 && j === 31) || (m === 0 && j <= 3)) return 'nouvelan';
  if(m === 11) return 'noel';
  if(m === 9) return 'halloween';
  if(diff >= -7 && diff <= 2) return 'paques';
  if(m === 1 && j >= 10 && j <= 15) return 'valentin';
  return null; }
const NOW = new Date(), month = NOW.getMonth();
const EVENTS = {noel:['Noël','🎄'], halloween:['Halloween','🎃'], paques:['Pâques','🐣'], valentin:['Saint-Valentin','💕'], nouvelan:['Nouvel An','🎆'], anniv:['Anniversaire','🎂']};
let SEASON = month <= 1 || month === 11 ? 'hiver' : month <= 4 ? 'printemps' : month <= 7 ? 'été' : 'automne';
let EVENT = eventOf(NOW);
for(const t of TAGS){ if(EVENTS[t]){ EVENT = t; SEASON = {noel:'hiver', nouvelan:'hiver', valentin:'hiver', halloween:'automne', paques:'printemps', anniv:'printemps'}[t]; }
  const sz = {printemps:'printemps', ete:'été', automne:'automne', hiver:'hiver'}[t]; if(sz){ SEASON = sz; if(!TAGS.some(x => EVENTS[x])) EVENT = null; } }
const GRASS = {hiver:0xA9C99A, printemps:0x86C96A, 'été':0x93C460, automne:0xB3BE68}[SEASON];

/* --- Île flottante --- */
const island = new THREE.Group(); scene.add(island);
const grassTop = mesh(G.cyl(1, 0.98, 0.22, 12), GRASS, 0, -0.11, 0);
const dirt = mesh(G.cyl(0.98, 0.86, 0.45, 12), 0xC98B57, 0, -0.44, 0);
const rock = mesh(G.cone(0.86, 1.5, 12), 0xA8825E, 0, -1.41, 0); rock.rotation.x = Math.PI;
const tip = mesh(G.cone(0.32, 0.6, 6), 0x8E6C4C, 0.1, -2.25, 0.05); tip.rotation.x = Math.PI;
island.add(grassTop, dirt, rock, tip);
for(const m of [grassTop, dirt, rock, tip]) m.castShadow = false;
let islandR = radiusFor(totalDrops()), islandShown = islandR;
function sizeIsland(R){ for(const m of [grassTop, dirt, rock]) m.scale.set(R, m === grassTop ? 1 : 1 + (R - 2.6) * 0.06, R); tip.scale.setScalar(R * 0.8); tip.position.y = -0.66 - 1.5 * rock.scale.y - 0.1; rock.position.y = -0.66 - 0.75 * rock.scale.y; }
sizeIsland(islandShown);

// Petit décor fixe : touffes au bord
const rim = new THREE.Group(); scene.add(rim);
function buildRim(R){
  rim.clear(); const r = rng('rim' + Math.round(R * 10));
  for(let i = 0; i < 10 + R * 3; i++){
    const a = r() * Math.PI * 2, d = R * (0.86 + r() * 0.1);
    const t = r() < 0.7 ? make.herbe(r) : make.caillouNu(r);
    t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.rotation.y = r() * 6; t.scale.setScalar(0.6 + r() * 0.4);
    t.userData.sway = 0.08; t.userData.phase = r() * 6; rim.add(t);
  }
  buildDecor(R);
}

/* --- Décors de saison et de fêtes --- */
const decor = new THREE.Group(); scene.add(decor);
const decorLive = []; // {o, f(t, dt)}
const glowMat = hex => new THREE.MeshBasicMaterial({color:hex});
const deco = {
  citrouille(r){ const g = new THREE.Group(); const o = 0xF08A2E;
    for(let i=0;i<6;i++){ const a=i/6*6.28, p = mesh(G.ico(.12,1), o, Math.cos(a)*.07, .11, Math.sin(a)*.07); p.scale.set(.75,.85,.75); g.add(p); }
    g.add(mesh(G.cyl(.02,.03,.08,5), 0x5E7A3A, 0, .24, 0));
    const face = new THREE.Group(); face.position.set(0, .12, .16);
    for(const s of [-1,1]){ const e = new THREE.Mesh(G.cone(.03,.04,3), glowMat(0xFFD45C)); e.position.set(s*.05, .03, 0); e.rotation.x = Math.PI/2; face.add(e); }
    const m = new THREE.Mesh(G.box(.1,.025,.02), glowMat(0xFFD45C)); m.position.y = -.035; face.add(m); g.add(face); g.userData.face = face; return g; },
  fantome(){ const g = new THREE.Group(); const m = new THREE.MeshLambertMaterial({color:0xFFFFFF, flatShading:true, transparent:true, opacity:.88});
    const body = new THREE.Mesh(new THREE.SphereGeometry(.16,8,6,0,6.28,0,Math.PI*.55), m); body.position.y = .2; g.add(body);
    const skirt = new THREE.Mesh(G.cyl(.155,.19,.2,8), m); skirt.position.y = .1; g.add(skirt);
    for(const s of [-1,1]) g.add(mesh(G.ico(.025), 0x2B2B2B, s*.055, .26, .13));
    g.add(mesh(G.ico(.02), 0xF4A7B9, 0, .2, .15)); return g; },
  chauveSouris(){ const g = new THREE.Group(); g.add(mesh(G.ico(.05), 0x3B3046));
    const wings = []; for(const s of [-1,1]){ const p = new THREE.Group(); const w = mesh(G.cone(.07,.16,3), 0x4A3D5A, s*.08, 0, 0); w.rotation.z = s*Math.PI/2; w.scale.z = .3; p.add(w); g.add(p); wings.push([p, s]); }
    g.userData.wings = wings; return g; },
  cadeau(r){ const g = new THREE.Group(); const cols = [[0xE2574C,0xFFE29A],[0x6CB8DE,0xFFFFFF],[0x7DBE6A,0xE2574C],[0xF4A7B9,0xFFFFFF]][Math.floor(r()*4)];
    const s = .16 + r()*.08; g.add(mesh(G.box(s,s*.85,s), cols[0], 0, s*.425, 0));
    g.add(mesh(G.box(s*1.02,s*.87,.03), cols[1], 0, s*.425, 0), mesh(G.box(.03,s*.87,s*1.02), cols[1], 0, s*.425, 0));
    for(const a of [.6,-.6]){ const b = mesh(G.cone(.035,.07,4), cols[1], 0, s*.9, 0); b.rotation.z = a*2; g.add(b); } return g; },
  bonhomme(){ const g = new THREE.Group(); const w = 0xFBFBF8;
    g.add(mesh(G.ico(.2,1), w, 0, .18, 0), mesh(G.ico(.14,1), w, 0, .45, 0), mesh(G.ico(.1,1), w, 0, .64, 0));
    const n = mesh(G.cone(.025,.12,5), 0xF08A3C, 0, .64, .14); n.rotation.x = Math.PI/2; g.add(n);
    for(const s of [-1,1]) g.add(mesh(G.ico(.016), 0x2B2B2B, s*.04, .68, .085));
    for(const y of [.4,.48]) g.add(mesh(G.ico(.018), 0x2B2B2B, 0, y, .135));
    g.add(mesh(G.cyl(.08,.08,.02,8), 0xE2574C, 0, .73, 0), mesh(G.cyl(.055,.06,.1,8), 0xE2574C, 0, .79, 0));
    const sc = mesh(G.cyl(.11,.12,.04,8), 0x6CB8DE, 0, .55, 0); g.add(sc); return g; },
  sapinNoel(r){ const g = make.sapin(r, 1.15); decorateSapin(g, 1.15, r); return g; },
  oeuf(r){ const cols = [0xF4A7B9,0x9AD0F5,0xFFE29A,0xB9E3A0,0xC9A7F4]; const g = new THREE.Group();
    const e = mesh(G.ico(.09,1), cols[Math.floor(r()*5)], 0, .1, 0); e.scale.set(.85,1.15,.85); g.add(e);
    const band = mesh(G.cyl(.08,.08,.025,8), 0xFFFFFF, 0, .105, 0); g.add(band); g.rotation.z = (r()-.5)*.5; return g; },
  panier(){ const g = new THREE.Group(); g.add(mesh(G.cyl(.16,.12,.14,8), 0xC98B57, 0, .07, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(.14,.015,4,10,Math.PI), mat(0xA8723F)); h.position.y = .13; g.add(h);
    [0xF4A7B9,0x9AD0F5,0xFFE29A].forEach((c,i) => { const e = mesh(G.ico(.05,1), c, (i-1)*.07, .16, (i%2)*.03); e.scale.y = 1.25; g.add(e); }); return g; },
  coeur(){ const g = new THREE.Group(); const c = 0xF0607A;
    g.add(mesh(G.ico(.07,1), c, -.05, .05, 0), mesh(G.ico(.07,1), c, .05, .05, 0)); const p = mesh(G.cone(.1,.14,8), c, 0, -.04, 0); p.rotation.z = Math.PI; g.add(p); return g; },
  flocon(){ return mesh(G.cyl(.25,.3,.02,8), 0xF7FAFC, 0, .01, 0); },
  feuilleMorte(r){ const m = mesh(G.box(.08,.01,.05), [0xE8A33D,0xD9653B,0xE9C46A][Math.floor(r()*3)], 0, .006, 0); m.rotation.y = r()*6; return m; },
  fleurette(r){ return mesh(G.ico(.03), [0xFFFFFF,0xF4A7B9,0xFFE29A][Math.floor(r()*3)], 0, .03, 0); },
};
function decorateSapin(g, s, r){ const cols = [0xE2574C,0xFFD45C,0x6CB8DE,0xFFFFFF];
  [[.3,.5],[.24,.8],[.16,1.05]].forEach(([rad,y],k) => { for(let i=0;i<5;i++){ const a = i/5*6.28 + k; const b = new THREE.Mesh(G.ico(.035*s), glowMat(cols[(i+k)%4])); b.position.set(Math.cos(a)*rad*s, (y-.06)*s, Math.sin(a)*rad*s); g.add(b); g.userData.lights = (g.userData.lights || []).concat(b); } });
  const star = new THREE.Mesh(G.oct(.09*s), glowMat(0xFFD45C)); star.position.y = 1.32*s; g.add(star); g.userData.star = star; }

function buildDecor(R){
  decor.clear(); decorLive.length = 0; const r = rng('decor' + Math.round(R*10) + EVENT + SEASON);
  const onRim = (o, a, k=.8) => { o.position.set(Math.cos(a)*R*k, 0, Math.sin(a)*R*k); o.rotation.y = -a + Math.PI/2 + (r()-.5); decor.add(o); return o; };
  const ground = (fn, n, k=.85) => { for(let i=0;i<n;i++){ const a = r()*6.28, d = Math.sqrt(r())*R*k, o = fn(r); o.position.x += Math.cos(a)*d; o.position.z += Math.sin(a)*d; decor.add(o); } };
  // saison
  if(SEASON === 'hiver') ground(deco.flocon, 4 + R, .8);
  if(SEASON === 'automne') ground(deco.feuilleMorte, 25 + R*6);
  if(SEASON === 'printemps' || SEASON === 'été') ground(deco.fleurette, 20 + R*6);
  // guirlande lumineuse du bord (Noël, Nouvel An)
  if(EVENT === 'noel' || EVENT === 'nouvelan'){ const n = Math.round(R*9), cols = [0xFF6B6B,0xFFD45C,0x7FD1FF,0x9BE38F];
    for(let i=0;i<n;i++){ const a = i/n*6.28, b = new THREE.Mesh(G.ico(.04), glowMat(cols[i%4])); b.position.set(Math.cos(a)*R*.985, -.02, Math.sin(a)*R*.985); decor.add(b);
      decorLive.push({o:b, f:t => b.material.color.setHex(cols[(i + Math.floor(t*2)) % 4])}); } }
  if(EVENT === 'noel'){
    const tree = onRim(deco.sapinNoel(r), -2.2, .72); tree.scale.setScalar(1.1);
    decorLive.push({o:tree, f:t => { tree.userData.star.rotation.y = t; tree.userData.lights.forEach((b,i) => b.visible = Math.sin(t*3 + i) > -.6); }});
    onRim(deco.bonhomme(), -1.4, .78);
    for(let i=0;i<3;i++) onRim(deco.cadeau(r), -2.2 + (i-1)*.28, .86);
  }
  if(EVENT === 'halloween'){
    for(let i=0;i<4 + Math.round(R); i++){ const p = onRim(deco.citrouille(r), i/(4+Math.round(R))*6.28 + r()*.3, .82 + r()*.08); p.scale.setScalar(.8 + r()*.5);
      decorLive.push({o:p, f:t => p.userData.face.children.forEach(c => c.material.color.setHSL(.12, 1, .55 + Math.sin(t*9 + i*3)*.08 + Math.sin(t*23+i)*.04))}); }
    for(let i=0;i<2;i++){ const gh = deco.fantome(); decor.add(gh); const ph = i*3.1;
      decorLive.push({o:gh, f:t => { const a = t*.25 + ph; gh.position.set(Math.cos(a)*R*.55, .5 + Math.sin(t*1.6 + ph)*.15, Math.sin(a)*R*.55); gh.rotation.y = -a; }}); }
    for(let i=0;i<4;i++){ const b = deco.chauveSouris(); decor.add(b); const ph = i*1.6, rad = R*.6 + i*.3;
      decorLive.push({o:b, f:t => { const a = t*(.7 + i*.1) + ph; b.position.set(Math.cos(a)*rad, 2 + Math.sin(t*2 + ph)*.3 + i*.15, Math.sin(a)*rad); b.rotation.y = -a; b.userData.wings.forEach(([p, s]) => p.rotation.z = s*Math.sin(t*16 + ph)*.8); }}); }
  }
  if(EVENT === 'paques'){
    ground(rr => deco.oeuf(rr), 8 + Math.round(R*2), .88);
    const basket = onRim(deco.panier(), 1.0, .7);
    const bunny = make.lapin(); bunny.scale.setScalar(1.25); const bg = new THREE.Group(); bg.add(bunny); decor.add(bg);
    const bow = mesh(G.box(.09,.04,.03), 0x9AD0F5, 0, .2, .17); bunny.userData.body.add(bow);
    decorLive.push({o:bg, f:(t) => { const a = t*.18; bg.position.set(Math.cos(a)*R*.5, 0, Math.sin(a)*R*.5); bg.rotation.y = -a; bunny.userData.body.position.y = Math.abs(Math.sin(t*8))*.1; }});
  }
  if(EVENT === 'anniv'){
    // gâteau avec bougies
    const cake = new THREE.Group(); cake.add(mesh(G.cyl(.32,.32,.04,10), 0xFFFFFF, 0, .02, 0), mesh(G.cyl(.26,.26,.2,10), 0xF7C6D3, 0, .14, 0), mesh(G.cyl(.27,.27,.04,10), 0xFFFFFF, 0, .25, 0), mesh(G.cyl(.18,.18,.14,10), 0xFFE29A, 0, .34, 0), mesh(G.cyl(.19,.19,.03,10), 0xFFFFFF, 0, .42, 0));
    const flames = []; for(let i=0;i<5;i++){ const a = i/5*6.28; cake.add(mesh(G.cyl(.012,.012,.1,5), [0x9AD0F5,0xF4A7B9,0xB9E3A0][i%3], Math.cos(a)*.11, .48, Math.sin(a)*.11));
      const f = new THREE.Mesh(G.cone(.022,.06,5), glowMat(0xFFB33C)); f.position.set(Math.cos(a)*.11, .56, Math.sin(a)*.11); cake.add(f); flames.push(f); }
    onRim(cake, .4, .68); decorLive.push({o:cake, f:t => flames.forEach((f,i) => { f.scale.y = 1 + Math.sin(t*14 + i*2)*.25; f.rotation.z = Math.sin(t*9 + i)*.15; })});
    for(let i=0;i<3;i++) onRim(deco.cadeau(r), .4 + (i-1)*.3, .84);
    // ballons attachés qui se balancent
    const cols = [0xF4A7B9,0x9AD0F5,0xFFE29A,0xB9E3A0,0xC9A7F4,0xF58F8F];
    for(let i=0;i<6;i++){ const a = i/6*6.28 + .2, bg = new THREE.Group(), h = 1.1 + r()*.5;
      const ball = mesh(G.ico(.15,1), cols[i], 0, h, 0); ball.scale.y = 1.2; bg.add(ball); bg.add(mesh(G.cone(.03,.05,4), cols[i], 0, h - .19, 0));
      const str = new THREE.Mesh(G.cyl(.004,.004,h - .2,3), mat(0xFFFFFF)); str.position.y = (h - .2)/2; bg.add(str);
      onRim(bg, a, .9); decorLive.push({o:bg, f:t => { bg.rotation.z = Math.sin(t*1.2 + i)*.08; bg.rotation.x = Math.cos(t*.9 + i)*.06; }}); }
    // fanions tout autour
    const n = Math.round(R*8), fc = [0xF4A7B9,0x9AD0F5,0xFFE29A,0xB9E3A0];
    for(let i=0;i<n;i++){ const a = i/n*6.28, f = mesh(G.cone(.07,.14,3), fc[i%4], Math.cos(a)*R*.99, .02, Math.sin(a)*R*.99); f.rotation.x = Math.PI; f.rotation.y = -a; f.castShadow = false; decor.add(f);
      decorLive.push({o:f, f:t => f.rotation.z = Math.sin(t*2 + i)*.15}); }
  }
  if(EVENT === 'valentin'){
    for(let i=0;i<7;i++){ const h = deco.coeur(); decor.add(h); const ph = i*.9, a0 = r()*6.28, d = r()*R*.7;
      decorLive.push({o:h, f:t => { const k = ((t*.12 + i/7) % 1); h.position.set(Math.cos(a0)*d + Math.sin(t+ph)*.15, .3 + k*3.2, Math.sin(a0)*d); h.scale.setScalar(Math.min(1, k*6, (1-k)*6)); h.rotation.y = t + ph; }}); }
  }
  if(EVENT === 'nouvelan'){
    const n = 50, geo = new THREE.BufferGeometry(), pos = new Float32Array(n*3), col = new Float32Array(n*3), vel = [];
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const fw = new THREE.Points(geo, new THREE.PointsMaterial({size:8 * Math.min(devicePixelRatio, 2), map:DOT, sizeAttenuation:false, vertexColors:true, transparent:true, depthWrite:false})); decor.add(fw);
    let born = -9, c = new THREE.Color(), ctr = [0,0,0];
    decorLive.push({o:fw, f:t => { if(t - born > 1.8){ born = t; const cx = (Math.random()-.5)*R, cz = (Math.random()-.5)*R, cy = 1.6 + Math.random()*.8;
        c.setHSL(Math.random(), .9, .6); ctr = [cx, cy, cz]; for(let i=0;i<n;i++){ pos.set([cx, cy, cz], i*3); col.set([c.r, c.g, c.b], i*3); const u = Math.random()*6.28, v = Math.acos(2*Math.random()-1); vel[i] = [Math.sin(v)*Math.cos(u), Math.cos(v), Math.sin(v)*Math.sin(u)]; } }
      const k = t - born, sp = 1.3*k - .35*k*k; for(let i=0;i<n;i++){ const [x,y,z] = vel[i]; pos[i*3] = ctr[0] + x*sp; pos[i*3+1] = ctr[1] + y*sp - .25*k*k; pos[i*3+2] = ctr[2] + z*sp; }
      fw.material.opacity = Math.max(0, 1 - k/1.8); geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }});
  }
}

/* --- Fabrique de modèles low poly --- */
const make = {
  herbe(r=Math.random){ const g = new THREE.Group(); const n = 4 + Math.floor(r()*3);
    for(let i=0;i<n;i++){ const b = mesh(G.cone(0.045, 0.28 + r()*0.18, 3), i%2 ? 0x6FB36B : 0x8FCB74); b.position.set((r()-.5)*.18, .14, (r()-.5)*.18); b.rotation.set((r()-.5)*.6, r()*3, (r()-.5)*.6); g.add(b); }
    return g; },
  caillouNu(r=Math.random){ const g = new THREE.Group(); const s = mesh(G.ico(0.16), 0xC9C2B5, 0, .07, 0); s.scale.y = .6; s.rotation.y = r()*3; g.add(s); return g; },
  caillou(r){ const g = make.caillouNu(r); g.children[0].scale.set(1.5, .9, 1.3); const m = mesh(G.ico(0.17), 0x86B964, 0.02, .17, 0); m.scale.set(1.2,.35,1.1); g.add(m); const hb = make.herbe(r); hb.scale.setScalar(.5); hb.position.set(.2,0,.05); g.add(hb); return g; },
  tulipe(r){ const g = new THREE.Group(); const cols = [0xF4A7B9, 0xFFD166, 0xF58F8F, 0xC9A7F4];
    for(let i=0;i<3;i++){ const x=(i-1)*.12+(r()-.5)*.05, z=(r()-.5)*.14, h=.32+r()*.12;
      g.add(mesh(G.cyl(.015,.015,h,4), 0x5E9E52, x, h/2, z));
      const f = mesh(G.cone(.07,.13,5), cols[Math.floor(r()*4)], x, h+.04, z); f.rotation.x = Math.PI; g.add(f);
      const f2 = mesh(G.cone(.07,.05,5), f.material.color.getHex(), x, h+.11, z); g.add(f2);
      const l = mesh(G.cone(.04,.18,3), 0x6FB36B, x+.04, .1, z); l.rotation.z = -.5; g.add(l); }
    return g; },
  tournesol(r){ const g = new THREE.Group(); const h = .75;
    g.add(mesh(G.cyl(.025,.03,h,5), 0x5E9E52, 0, h/2, 0));
    for(const s of [-1,1]){ const l = mesh(G.cone(.06,.22,3), 0x6FB36B, s*.08, .3, 0); l.rotation.z = -s*1.1; g.add(l); }
    const head = new THREE.Group(); head.position.set(0, h, .03); head.rotation.x = -.35;
    for(let i=0;i<9;i++){ const p = mesh(G.cone(.05,.14,3), 0xFFC93C); const a = i/9*Math.PI*2; p.position.set(Math.cos(a)*.11, Math.sin(a)*.11, 0); p.rotation.z = a - Math.PI/2; head.add(p); }
    const c = mesh(G.cyl(.08,.08,.05,8), 0x7A4E2D); c.rotation.x = Math.PI/2; head.add(c); g.add(head); return g; },
  buisson(r){ const g = new THREE.Group();
    for(let i=0;i<3;i++){ const b = mesh(G.ico(.2+r()*.07), i%2?0x6FB36B:0x7CC170, (i-1)*.17, .18+r()*.05, (r()-.5)*.15); g.add(b); }
    for(let i=0;i<6;i++){ const a=r()*6.28; g.add(mesh(G.ico(.04), 0xF4A7B9, Math.cos(a)*.25, .2+r()*.2, Math.sin(a)*.2)); }
    return g; },
  champignon(r){ const g = new THREE.Group();
    for(let i=0;i<(r()<.5?2:3);i++){ const s=.6+r()*.5, x=(i-1)*.14, z=(r()-.5)*.12;
      g.add(mesh(G.cyl(.035*s,.045*s,.16*s,6), 0xFFF3DE, x, .08*s, z));
      const cap = mesh(new THREE.SphereGeometry(.1*s,7,4,0,Math.PI*2,0,Math.PI/2), 0xE2574C, x, .15*s, z); g.add(cap);
      g.add(mesh(G.ico(.018*s), 0xFFFFFF, x+.04*s, .22*s, z+.02*s)); g.add(mesh(G.ico(.015*s), 0xFFFFFF, x-.04*s, .2*s, z-.03*s)); }
    return g; },
  petitSapin(){ return make.sapin(null, .6); },
  sapin(r, s=1){ const g = new THREE.Group(); g.add(mesh(G.cyl(.06*s,.08*s,.3*s,5), 0x8A5A3B, 0, .15*s, 0));
    const tiers = [[.42,.55,.45],[.33,.48,.78],[.23,.4,1.06]];
    for(const [rad,h,y] of tiers){ const c = mesh(G.cone(rad*s,h*s,7), 0x4E9A63, 0, y*s, 0); c.userData.leaf = 1; g.add(c); }
    if(SEASON==='hiver' && EVENT !== 'noel' && EVENT !== 'nouvelan') g.add(mesh(G.cone(.12*s,.16*s,7), 0xFFFFFF, 0, 1.24*s, 0));
    if((EVENT === 'noel' || EVENT === 'nouvelan') && r) decorateSapin(g, s, r);
    return g; },
  arbre(r, col=null, fruits=null){ const g = new THREE.Group(); g.add(mesh(G.cyl(.07,.1,.6,6), 0x8A5A3B, 0, .3, 0));
    const crown = new THREE.Group(); crown.position.y = .8; crown.userData.crown = 1;
    const seasonal = col == null; if(seasonal) col = {printemps:0x86CC6E, 'été':0x6DB85E, automne:[0xE8A33D,0xD9653B,0xE9C46A][Math.floor(r()*3)], hiver:0x8FB585}[SEASON];
    crown.add(mesh(G.dodec(.42), col, 0, .08, 0), mesh(G.dodec(.3), col, .25, -.08, .1), mesh(G.dodec(.28), col, -.22, -.05, -.12));
    if(SEASON === 'hiver'){ const sn = mesh(G.dodec(.36), 0xFBFBF8, 0, .26, 0); sn.scale.y = .45; crown.add(sn); }
    if(SEASON === 'printemps' && seasonal) for(let i=0;i<8;i++){ const a=i/8*6.28; crown.add(mesh(G.ico(.04), i%2?0xFFFFFF:0xF7B9CB, Math.cos(a)*.36, .02+((i*29)%10)/30, Math.sin(a)*.36)); }
    if(fruits && SEASON === 'hiver') fruits = null;
    if(fruits) for(let i=0;i<7;i++){ const a=i/7*6.28; crown.add(mesh(G.ico(.05), fruits, Math.cos(a)*.38, -.1+((i*37)%10)/40, Math.sin(a)*.38)); }
    g.add(crown); return g; },
  pommier(r){ return make.arbre(r, SEASON === 'automne' ? 0xC9B85A : SEASON === 'hiver' ? 0x8FB585 : 0x76B865, 0xE2574C); },
  cerisier(r){ const g = make.arbre(r, SEASON === 'automne' ? 0xE8946A : 0xF6B6C8); g.children[1].scale.setScalar(1.15); g.userData.petals = true; return g; },
  lanterne(){ const g = new THREE.Group(); const st = 0xCFC8BA;
    g.add(mesh(G.box(.22,.06,.22), st, 0, .03, 0), mesh(G.cyl(.04,.05,.28,6), st, 0, .2, 0), mesh(G.box(.2,.04,.2), st, 0, .36, 0));
    const light = new THREE.Mesh(G.box(.13,.12,.13), new THREE.MeshBasicMaterial({color:0xFFE29A})); light.position.y = .44; g.add(light); g.userData.glow = light;
    const roof = mesh(G.cone(.2,.14,4), st, 0, .57, 0); roof.rotation.y = Math.PI/4; g.add(roof); return g; },
  bambou(r){ const g = new THREE.Group();
    for(let i=0;i<5;i++){ const h=.8+r()*.6, x=(r()-.5)*.35, z=(r()-.5)*.35, stalk=new THREE.Group(); stalk.position.set(x,0,z);
      for(let y=0;y<h;y+=.22){ stalk.add(mesh(G.cyl(.03,.03,.2,5), 0x8CC56B, 0, y+.1, 0)); stalk.add(mesh(G.cyl(.036,.036,.02,5), 0x6FA857, 0, y+.21, 0)); }
      const lf = mesh(G.cone(.04,.22,3), 0x6FB36B, .08, h-.05, 0); lf.rotation.z = -1.1; stalk.add(lf);
      stalk.userData.sway = .07; stalk.userData.phase = r()*6; g.add(stalk); }
    return g; },
  coquelicot(r){ const g = new THREE.Group();
    for(let i=0;i<4;i++){ const x=(r()-.5)*.3, z=(r()-.5)*.3, h=.28+r()*.15;
      g.add(mesh(G.cyl(.012,.012,h,4), 0x6E9E52, x, h/2, z)); g.add(mesh(G.cyl(.07,.03,.06,6), 0xE8483F, x, h+.02, z)); g.add(mesh(G.ico(.02), 0x2B2B2B, x, h+.05, z)); }
    return g; },
  ruche(){ const g = new THREE.Group(); g.add(mesh(G.box(.3,.05,.3), 0x9B6B44, 0, .14, 0), mesh(G.cyl(.04,.04,.14,5), 0x8A5A3B, 0, .07, 0));
    [[.17,.13],[.18,.13],[.15,.12],[.1,.1]].reduce((y,[rad,h])=>{ g.add(mesh(G.cyl(rad*.85,rad,h,9), 0xF2C55C, 0, y+h/2, 0)); return y+h*.85; }, .17);
    g.add(mesh(G.cyl(.035,.035,.01,8), 0x5A3B22, 0, .24, .17)); g.userData.bees = [];
    for(let i=0;i<3;i++){ const b = new THREE.Group(); b.add(mesh(G.ico(.03), 0xFFD23F)); b.add(mesh(G.box(.065,.012,.02), 0x3B2E22)); g.add(b); g.userData.bees.push(b); }
    return g; },
  moulin(){ const g = new THREE.Group(); g.add(mesh(G.cyl(.25,.38,1.1,8), 0xF3E6CC, 0, .55, 0)); const roof = mesh(G.cone(.33,.35,8), 0xD9776A, 0, 1.27, 0); g.add(roof);
    g.add(mesh(G.box(.14,.22,.04), 0x8A5A3B, 0, .11, .35));
    const blades = new THREE.Group(); blades.position.set(0, .95, .32);
    for(let i=0;i<4;i++){ const b = mesh(G.box(.11,.55,.02), 0xFFFDF7, 0, .3, 0); const arm = new THREE.Group(); arm.add(b); arm.rotation.z = i*Math.PI/2; blades.add(arm); }
    blades.add(mesh(G.cyl(.04,.04,.06,6), 0x8A5A3B)); blades.children.at(-1).rotation.x = Math.PI/2;
    g.add(blades); g.userData.blades = blades; return g; },
  roseaux(r){ const g = new THREE.Group();
    for(let i=0;i<5;i++){ const x=(r()-.5)*.25, z=(r()-.5)*.25, h=.45+r()*.25, s=new THREE.Group(); s.position.set(x,0,z);
      s.add(mesh(G.cyl(.012,.014,h,4), 0x7DA65A, 0, h/2, 0)); if(i%2===0) s.add(mesh(G.cyl(.03,.03,.12,5), 0x7A4E2D, 0, h-.02, 0));
      s.userData.sway=.12; s.userData.phase=r()*6; g.add(s); }
    return g; },
  eau(rad){ const w = new THREE.Mesh(G.cyl(rad, rad, .04, 10), new THREE.MeshLambertMaterial({color:0x8FD0EA, flatShading:true, transparent:true, opacity:.92})); w.position.y = .015; w.receiveShadow = true; return w; },
  mare(r, rad=.55){ const g = new THREE.Group(); const w = make.eau(rad); g.add(w); g.userData.water = w;
    for(let i=0;i<9;i++){ const a=i/9*6.28+r()*.3, s=mesh(G.ico(.08+r()*.04), 0xC9C2B5, Math.cos(a)*rad, .04, Math.sin(a)*rad); s.scale.y=.6; g.add(s); }
    const pad = mesh(G.cyl(.13,.13,.015,7), 0x6FB36B, rad*.3, .045, -rad*.2); g.add(pad); g.add(mesh(G.ico(.04), 0xF4A7B9, rad*.3, .08, -rad*.2));
    return g; },
  grandeMare(r){ const g = make.mare(r, .85); const f = make.grenouille(); f.position.set(-.25, .05, .2); g.add(f); g.userData.frog = f; const rs = make.roseaux(r); rs.position.set(.7,0,.45); g.add(rs); return g; },
  grenouille(){ const g = new THREE.Group(); const b = mesh(G.ico(.09), 0x7CC26B, 0, .07, 0); b.scale.set(1.1,.75,1.2); g.add(b);
    for(const s of [-1,1]){ g.add(mesh(G.ico(.035), 0xFFFFFF, s*.05, .14, .05)); g.add(mesh(G.ico(.018), 0x2B2B2B, s*.05, .15, .08)); }
    return g; },
  chou(r){ const g = new THREE.Group();
    for(let i=0;i<3;i++){ const x=(i-1)*.18; g.add(mesh(G.ico(.1), 0x9BD07E, x, .1, 0)); g.add(mesh(G.ico(.07), 0xC5E6A4, x, .15, 0)); }
    return g; },
  salade(r){ const g = new THREE.Group();
    for(let i=0;i<2;i++){ const x = (i-.5)*.24, z = (r()-.5)*.08;
      for(let k=0;k<6;k++){ const a = k/6*6.28, l = mesh(G.ico(.06), k%2 ? 0xA8D98A : 0x8CCB6E, x + Math.cos(a)*.05, .05, z + Math.sin(a)*.05); l.scale.set(1.1,.55,1.1); l.rotation.z = Math.cos(a)*.5; g.add(l); }
      g.add(mesh(G.ico(.055), 0xC8EBA9, x, .08, z)); }
    return g; },
  radis(r){ const g = new THREE.Group();
    for(let i=0;i<3;i++){ const x = (i-1)*.13, z = (r()-.5)*.1; g.add(mesh(G.ico(.045,1), 0xE0476A, x, .03, z));
      for(const s of [-1,1]){ const l = mesh(G.cone(.03,.14,3), 0x6FB36B, x + s*.02, .12, z); l.rotation.z = -s*.35; g.add(l); } }
    return g; },
  carottes(r){ const g = new THREE.Group();
    for(let i=0;i<4;i++){ const x = (i-1.5)*.12; const c = mesh(G.cone(.035,.08,5), 0xF08A3C, x, .02, 0); c.rotation.x = Math.PI; g.add(c);
      const fan = new THREE.Group(); fan.position.set(x, .05, 0); for(let k=0;k<3;k++){ const l = mesh(G.cone(.02,.16,3), 0x7CC170, 0, .07, 0); l.rotation.z = (k-1)*.35; fan.add(l); }
      fan.userData.sway = .15; fan.userData.phase = r()*6; g.add(fan); }
    return g; },
  fraises(r){ const g = new THREE.Group();
    for(let i=0;i<4;i++){ const a = i/4*6.28, l = mesh(G.ico(.08), 0x5FA35A, Math.cos(a)*.09, .06, Math.sin(a)*.09); l.scale.y = .6; g.add(l); }
    for(let i=0;i<5;i++){ const a = i/5*6.28 + .3, f = mesh(G.cone(.03,.06,5), 0xE2394B, Math.cos(a)*.17, .04, Math.sin(a)*.17); f.rotation.x = Math.PI; g.add(f); }
    for(let i=0;i<2;i++) g.add(mesh(G.ico(.018), 0xFFFFFF, (i-.5)*.08, .12, .02));
    return g; },
  tomates(r){ const g = new THREE.Group();
    for(const x of [-.12,.12]){ g.add(mesh(G.cyl(.012,.012,.6,4), 0xA8723F, x, .3, 0));
      for(let k=0;k<3;k++){ g.add(mesh(G.ico(.07), 0x5E9E52, x + (k%2 ? .04 : -.04), .16 + k*.15, .02)); }
      for(let k=0;k<3;k++){ g.add(mesh(G.ico(.045,1), k === 2 ? 0xF2A33A : 0xE2473B, x + (k%2 ? -.05 : .05), .14 + k*.13, .06)); } }
    return g; },
  courge(r){ const g = new THREE.Group(); const c = SEASON === 'été' ? 0x9BC45A : 0xF08A2E;
    for(let i=0;i<6;i++){ const a = i/6*6.28, p = mesh(G.ico(.14,1), c, Math.cos(a)*.08, .12, Math.sin(a)*.08); p.scale.set(.75,.8,.75); g.add(p); }
    g.add(mesh(G.cyl(.02,.03,.08,5), 0x5E7A3A, 0, .25, 0));
    for(let i=0;i<3;i++){ const a = i*2.1 + .5, l = mesh(G.cyl(.11,.11,.02,6), 0x6FB36B, Math.cos(a)*.27, .02, Math.sin(a)*.27); g.add(l); }
    return g; },
  serre(r){ const g = new THREE.Group(), w = 0xFFFDF7;
    const glass = new THREE.MeshLambertMaterial({color:0xCFEFF7, transparent:true, opacity:.35, flatShading:true, depthWrite:false});
    const box = new THREE.Mesh(G.box(.8,.45,.55), glass); box.position.y = .25; g.add(box);
    const roof = new THREE.Mesh(G.cyl(.01,.48,.28,4), glass); roof.position.y = .61; roof.rotation.y = Math.PI/4; roof.scale.set(1.2,1,.8); g.add(roof);
    for(const x of [-.4,0,.4]) for(const z of [-.275,.275]) g.add(mesh(G.box(.025,.5,.025), w, x, .25, z));
    for(const y of [.01,.48]) for(const z of [-.275,.275]) g.add(mesh(G.box(.82,.025,.025), w, 0, y, z));
    g.add(mesh(G.box(.7,.06,.4), 0x7A4E2D, 0, .05, 0));
    for(let i=0;i<4;i++){ const pl = mesh(G.ico(.06), i%2 ? 0x7CC170 : 0x9BD07E, -.24 + i*.16, .14, (i%2)*.08 - .04); g.add(pl); if(i%2) g.add(mesh(G.ico(.025), 0xE2473B, -.24 + i*.16 + .03, .17, .01)); }
    return g; },
  potager(r){ const g = new THREE.Group(); g.add(mesh(G.box(.9,.1,.6), 0x9B6B44, 0, .05, 0)); g.add(mesh(G.box(.82,.04,.52), 0x7A4E2D, 0, .1, 0));
    for(let row=0;row<2;row++) for(let i=0;i<4;i++){ const x=-.3+i*.2, z=-.13+row*.26;
      if(row===0){ g.add(mesh(G.cone(.03,.12,4), 0xF08A3C, x, .1, z)); const t=mesh(G.cone(.05,.12,3), 0x6FB36B, x, .2, z); g.add(t); }
      else g.add(mesh(G.ico(.07), 0x9BD07E, x, .17, z)); }
    return g; },
  cabane(){ const g = new THREE.Group(); g.add(mesh(G.box(.8,.55,.65), 0xD8A36F, 0, .28, 0));
    const roof = mesh(G.cyl(.01,.62,.45,4), 0xC2624F, 0, .78, 0); roof.rotation.y = Math.PI/4; roof.scale.set(1,1,.85); g.add(roof);
    g.add(mesh(G.box(.18,.3,.02), 0x8A5A3B, 0, .15, .33)); g.add(mesh(G.box(.14,.12,.02), 0xFFE29A, .25, .33, .33));
    g.add(mesh(G.box(.08,.25,.08), 0xA77A55, .2, .95, -.1)); return g; },

  /* Animaux */
  lapin(){ const g = new THREE.Group(), w = 0xF7F1E6, body = new THREE.Group(); g.add(body);
    const b = mesh(G.ico(.13,1), w, 0, .13, 0); b.scale.set(.9,.85,1.15); body.add(b);
    const h = mesh(G.ico(.09,1), w, 0, .25, .12); body.add(h);
    for(const s of [-1,1]){ const e = mesh(G.box(.04,.17,.025), w, s*.035, .38, .1); e.rotation.z = -s*.15; body.add(e); body.add(mesh(G.box(.02,.11,.01), 0xF4B7C4, s*.035, .38, .114));
      body.add(mesh(G.ico(.016), 0x2B2B2B, s*.045, .27, .2)); }
    body.add(mesh(G.ico(.05), 0xFFFFFF, 0, .16, -.15)); body.add(mesh(G.ico(.014), 0xF4A7B9, 0, .25, .21));
    g.userData.body = body; g.userData.gait = 'hop'; g.userData.speed = .55; return g; },
  herisson(){ const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const b = mesh(new THREE.SphereGeometry(.14,7,5,0,Math.PI*2,0,Math.PI/2), 0x8A6347, 0, .03, 0); b.scale.z = 1.3; body.add(b);
    for(let i=0;i<14;i++){ const a=(i%7)/7*Math.PI - Math.PI/2, ring=i<7?.65:1.1, sp = mesh(G.cone(.03,.1,4), 0x5E4231);
      sp.position.set(Math.sin(a)*.1*ring/1.1, .1+ (i<7?.05:0), -Math.cos(a)*.1 - .02 + (i<7?0:-.04)); sp.rotation.x = -.9 + (i<7?.4:0); sp.rotation.z = -Math.sin(a)*.8; body.add(sp); }
    const face = mesh(G.cone(.07,.14,6), 0xE8CBA6, 0, .07, .19); face.rotation.x = Math.PI/2; body.add(face); body.add(mesh(G.ico(.022), 0x2B2B2B, 0, .07, .27));
    for(const s of [-1,1]) body.add(mesh(G.ico(.014), 0x2B2B2B, s*.04, .1, .18));
    g.userData.body = body; g.userData.gait = 'walk'; g.userData.speed = .25; return g; },
  ecureuil(){ const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const o = 0xD9773A;
    const b = mesh(G.ico(.1,1), o, 0, .12, 0); b.scale.set(.85,1.1,1); body.add(b); body.add(mesh(G.ico(.075,1), o, 0, .24, .07));
    body.add(mesh(G.ico(.05), 0xF6DDBE, 0, .12, .07));
    for(const s of [-1,1]){ body.add(mesh(G.cone(.025,.06,4), o, s*.04, .32, .07)); body.add(mesh(G.ico(.013), 0x2B2B2B, s*.035, .26, .135)); }
    const tail = mesh(G.ico(.11,1), 0xE58A48, 0, .25, -.13); tail.scale.set(.7,1.5,.8); tail.rotation.x = .4; body.add(tail);
    g.userData.body = body; g.userData.gait = 'hop'; g.userData.speed = .7; return g; },
  renard(){ const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const o = 0xE07B39;
    const b = mesh(G.box(.17,.15,.32), o, 0, .17, 0); body.add(b); body.add(mesh(G.box(.13,.06,.26), 0xFFF3DE, 0, .1, 0));
    const h = mesh(G.ico(.1), o, 0, .27, .2); body.add(h); const snout = mesh(G.cone(.05,.12,4), 0xFFF3DE, 0, .24, .31); snout.rotation.x = Math.PI/2; body.add(snout);
    body.add(mesh(G.ico(.02), 0x2B2B2B, 0, .245, .37));
    for(const s of [-1,1]){ body.add(mesh(G.cone(.04,.1,4), o, s*.06, .37, .19)); body.add(mesh(G.ico(.014), 0x2B2B2B, s*.045, .3, .28));
      for(const z of [-.1,.1]) body.add(mesh(G.box(.04,.1,.04), 0x6B3E22, s*.06, .05, z)); }
    const tail = mesh(G.cone(.08,.3,6), o, 0, .2, -.28); tail.rotation.x = -1.9; body.add(tail); const tt = mesh(G.cone(.045,.08,6), 0xFFFFFF, 0, .15, -.42); tt.rotation.x = -1.9; body.add(tt);
    g.userData.body = body; g.userData.gait = 'walk'; g.userData.speed = .45; return g; },
  canard(){ const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const b = mesh(G.ico(.12,1), 0xFFFDF7, 0, .12, 0); b.scale.set(.9,.75,1.25); body.add(b); body.add(mesh(G.cone(.05,.12,4), 0xFFFDF7, 0, .17, -.15));
    body.add(mesh(G.ico(.075,1), 0x4E9A63, 0, .26, .1)); const beak = mesh(G.box(.07,.02,.08), 0xF2A33A, 0, .24, .19); body.add(beak);
    for(const s of [-1,1]) body.add(mesh(G.ico(.013), 0x2B2B2B, s*.05, .28, .14));
    g.userData.body = body; g.userData.gait = 'waddle'; g.userData.speed = .3; return g; },
  papillons(){ const g = new THREE.Group(); g.userData.flyers = []; const cols = [0xF4A7B9, 0xFFD166, 0x9AD0F5];
    for(let i=0;i<3;i++){ const b = new THREE.Group(); const wc = cols[i];
      const wm = new THREE.MeshLambertMaterial({color:wc, side:THREE.DoubleSide, flatShading:true});
      for(const s of [-1,1]){ const wing = new THREE.Mesh(new THREE.CircleGeometry(.07,3), wm); wing.position.x = s*.05; wing.rotation.z = s>0?0:Math.PI; const piv = new THREE.Group(); piv.add(wing); piv.userData.s = s; b.add(piv); }
      b.add(mesh(G.box(.012,.012,.06), 0x3B2E22)); g.add(b); g.userData.flyers.push({o:b, ph:i*2.1, r:.4+i*.15}); }
    g.userData.gait = 'fly'; return g; },
  oiseau(){ const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const b = mesh(G.ico(.08,1), 0x7DB8E8, 0, 0, 0); b.scale.set(.9,.9,1.2); body.add(b); body.add(mesh(G.ico(.045), 0xFFE7C2, 0, -.02, .05));
    const beak = mesh(G.cone(.018,.05,4), 0xF2A33A, 0, .02, .1); beak.rotation.x = Math.PI/2; body.add(beak);
    const wings = []; for(const s of [-1,1]){ const piv = new THREE.Group(); piv.position.x = s*.05; const w = mesh(G.box(.11,.012,.07), 0x5FA0D6, s*.055, 0, 0); piv.add(w); body.add(piv); wings.push([piv, s]); }
    g.userData.body = body; g.userData.wings = wings; g.userData.gait = 'bird'; return g; },
};

/* --- Éléments du jardin --- */
const items = new THREE.Group(); scene.add(items);
const live = []; // objets animés
function buildItem(s, fresh=false){
  const r = rng(s.id), g = new THREE.Group(), model = make[s.kind](r);
  g.add(model); g.position.set(s.x, 0, s.z); g.rotation.y = ANIMALS.has(s.kind) ? r()*6 : r()*6;
  g.userData = {s, model, phase:r()*6, born: fresh ? performance.now() : 0, kind:s.kind};
  model.userData.sway ??= ANIMALS.has(s.kind) || ['cabane','moulin','mare','grandeMare','potager','caillou','lanterne','ruche','serre','courge','tomates'].includes(s.kind) ? 0 : (['arbre','pommier','cerisier','sapin','petitSapin'].includes(s.kind) ? .035 : .1);
  if(ANIMALS.has(s.kind)){ g.userData.home = new THREE.Vector3(s.x, 0, s.z); g.userData.target = null; g.userData.wait = r()*3; }
  if(fresh) g.scale.setScalar(0.001);
  items.add(g); live.push(g); return g;
}
function rebuildAll(){
  items.clear(); live.length = 0;
  for(const s of data.sessions) if(s.kind) buildItem(s);
  for(const b of data.bonus) buildItem(b);
  buildRim(islandR); if(!data.sessions.length) addStarter();
}
let starter = null;
function addStarter(){ // une petite pousse et un panneau pour un jardin vide
  starter = new THREE.Group(); const pot = make.herbe(rng('start')); pot.scale.setScalar(.8); starter.add(pot);
  const sign = new THREE.Group(); sign.add(mesh(G.cyl(.025,.025,.4,5), 0x8A5A3B, 0, .2, 0)); sign.add(mesh(G.box(.4,.22,.04), 0xE8C38E, 0, .42, 0)); sign.position.set(.45, 0, .1); sign.rotation.y = -.5; starter.add(sign);
  items.add(starter);
}

/* --- Nuages et particules --- */
const clouds = new THREE.Group(); scene.add(clouds);
function cloud(hex=0xFFFFFF){ const c = new THREE.Group(); const m = new THREE.MeshLambertMaterial({color:hex, flatShading:true, transparent:true, opacity:.95});
  [[0,0,0,.5],[.45,-.08,.05,.38],[-.42,-.1,0,.36],[.15,.2,0,.35]].forEach(([x,y,z,r]) => { const p = new THREE.Mesh(G.ico(r, 1), m); p.position.set(x,y,z); c.add(p); }); return c; }
for(let i=0;i<3;i++){ const c = cloud(); c.position.set(-6 + i*5, 3.6 + i*.6, -5 + i*1.5); c.userData.v = .12 + i*.04; clouds.add(c); }
const greyCloud = cloud(0xB9BCC4); greyCloud.position.set(0, 3.4, 0); greyCloud.scale.setScalar(1.3); greyCloud.visible = false; scene.add(greyCloud);

const DOT = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,'#fff'); g.addColorStop(.55,'#fff'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
const PCOUNT = 70, pgeo = new THREE.BufferGeometry(), ppos = new Float32Array(PCOUNT*3), pseed = [];
for(let i=0;i<PCOUNT;i++){ pseed.push([Math.random()*6.28, Math.random(), Math.random()*6]); }
pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
const PCOL = EVENT === 'anniv' ? 0xFFD45C : EVENT === 'valentin' ? 0xF7A1B5 : EVENT === 'halloween' ? 0xF08A2E : {hiver:0xFFFFFF, printemps:0xF7B9CB, 'été':0xFFF3A6, automne:0xE59A4E}[SEASON];
const particles = new THREE.Points(pgeo, new THREE.PointsMaterial({color:PCOL, map:DOT, depthWrite:false, sizeAttenuation:false, size:(SEASON === 'hiver' ? 5 : 4) * Math.min(devicePixelRatio, 2), transparent:true, opacity:.9}));
scene.add(particles);

/* ------------------------------------------------------------------ */
/* Caméra : déplacement et zoom au doigt                               */
/* ------------------------------------------------------------------ */
const target = new THREE.Vector3(0, 0, 0), goal = {az:null, z:null};
let az = Math.PI/4, azVel = 0;
let zoom = 1;
const EL = 34 * Math.PI/180, DIST = 40;
function placeCamera(){
  const w = innerWidth, h = innerHeight, aspect = w/h;
  const viewH = Math.max(5.5, (islandShown * 2 * 1.12) / aspect, islandShown * 1.9) / zoom;
  camera.left = -viewH*aspect/2; camera.right = viewH*aspect/2; camera.top = viewH/2; camera.bottom = -viewH/2;
  camera.position.set(target.x + DIST*Math.cos(EL)*Math.sin(az), target.y + DIST*Math.sin(EL), target.z + DIST*Math.cos(EL)*Math.cos(az));
  camera.lookAt(target.x, target.y - .9, target.z); camera.updateProjectionMatrix();
}
function resize(){ renderer.setSize(innerWidth, innerHeight, false); placeCamera(); }
addEventListener('resize', resize);

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0,1,0), 0);
function ground(x, y){ ndc.set(x/innerWidth*2-1, -(y/innerHeight)*2+1); ray.setFromCamera(ndc, camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
const ptrs = new Map(); let pinch0 = null, moved = 0, downT = 0, lastTap = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY}); moved = 0; downT = performance.now(); goal.az = goal.z = null; azVel = 0; lastMove = performance.now();
  if(ptrs.size === 2){ const [a,b] = [...ptrs.values()]; pinch0 = {d:Math.hypot(a.x-b.x, a.y-b.y), z:zoom}; } hideHint(); });
canvas.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if(!p) return;
  if(ptrs.size === 1){ // un doigt : on fait tourner le jardin
    const now = performance.now(), d = -(e.clientX - p.x) * 0.009; az += d; azVel = d / Math.max(8, now - lastMove) * 1000 * .8; lastMove = now; placeCamera(); }
  moved += Math.hypot(e.clientX-p.x, e.clientY-p.y); p.x = e.clientX; p.y = e.clientY;
  if(ptrs.size === 2 && pinch0){ const [a,b] = [...ptrs.values()]; zoom = THREE.MathUtils.clamp(pinch0.z * Math.hypot(a.x-b.x, a.y-b.y) / pinch0.d, .7, 3.2); placeCamera(); } });
function up(e){ const wasSingle = ptrs.size === 1; if(performance.now() - lastMove > 90) azVel = 0; ptrs.delete(e.pointerId); if(ptrs.size < 2) pinch0 = null;
  if(wasSingle && moved < 8 && performance.now() - downT < 350){ const now = performance.now();
    if(now - lastTap < 300){ goal.az = Math.PI/4; goal.z = 1; lastTap = 0; } else { lastTap = now; tapAt(e.clientX, e.clientY); } } }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(-e.deltaY * .0015), .7, 3.2); placeCamera(); }, {passive:false});
let lastMove = 0;
function hideHint(){ const h = document.getElementById('hint'); if(h && !h.hidden){ h.style.transition = 'opacity .6s'; h.style.opacity = 0; setTimeout(() => h.hidden = true, 700); localStorage.setItem(KEY+'-hint', '1'); } }
if(localStorage.getItem(KEY+'-hint')) document.getElementById('hint').hidden = true;

/* Toucher un élément : d'où vient-il ? */
const fmtDate = d => new Date(d+'T12:00').toLocaleDateString('fr-FR', {day:'numeric', month:'long'});
let infoTimer;
function tapAt(x, y){
  ndc.set(x/innerWidth*2-1, -(y/innerHeight)*2+1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(items.children, true)[0]; const box = document.getElementById('info');
  if(!hit){ box.classList.remove('on'); return; }
  let o = hit.object; while(o && !o.userData.s) o = o.parent; if(!o) return;
  const s = o.userData.s, [n, e] = NAMES[s.kind];
  let txt;
  if(s.bonus) txt = `Arrivé le ${fmtDate(s.date)}, pour une semaine où l'objectif a été atteint.`;
  else { const a = ACTS[s.act]; txt = `${a.e} ${a.l} · ${s.min} min${s.km ? ' · ' + String(s.km).replace('.', ',') + ' km' : ''}<br>le ${fmtDate(s.date)} · ${s.drops} gouttes 💧`; }
  box.innerHTML = `<b>${e} ${n}</b>${txt}`; box.classList.add('on');
  clearTimeout(infoTimer); infoTimer = setTimeout(() => box.classList.remove('on'), 3500);
  o.userData.boing = performance.now(); vibrate(15);
}
const vibrate = ms => { try{ navigator.vibrate && navigator.vibrate(ms); }catch(e){} };

/* ------------------------------------------------------------------ */
/* Animation : vent, promenades, humeur                                */
/* ------------------------------------------------------------------ */
let mood = moodOf(daysSinceLast());
const clock = new THREE.Clock(); let fpsLow = 0, lowQ = false;
const tmp = new THREE.Vector3();
function wander(g, dt, t){
  const u = g.userData, body = u.model.userData.body, R = islandShown * .82;
  if(mood >= 2){ // sieste
    if(body){ body.position.y = 0; body.rotation.x = 0; body.scale.y = .92 + Math.sin(t*1.5 + u.phase)*.02; }
    return;
  }
  if(body) body.scale.y = 1;
  if(u.wait > 0){ u.wait -= dt; if(body){ body.position.y = 0; body.rotation.z = 0; } return; }
  if(!u.target){ const a = Math.random()*6.28, d = Math.random()*1.6;
    u.target = new THREE.Vector3(u.home.x + Math.cos(a)*d, 0, u.home.z + Math.sin(a)*d);
    const l = Math.hypot(u.target.x, u.target.z); if(l > R){ u.target.x *= R/l; u.target.z *= R/l; } }
  tmp.copy(u.target).sub(g.position); const dist = tmp.length();
  if(dist < .05){ u.target = null; u.wait = 1 + Math.random()*4; return; }
  const sp = u.model.userData.speed * dt; g.position.addScaledVector(tmp.normalize(), Math.min(sp, dist));
  const want = Math.atan2(tmp.x, tmp.z); let dr = want - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.rotation.y += dr * Math.min(1, dt*6);
  const gait = u.model.userData.gait, ph = t*10 + u.phase;
  if(body){ if(gait === 'hop'){ body.position.y = Math.abs(Math.sin(ph*.9))*.09; body.rotation.x = Math.sin(ph*.9)*.12; }
    else if(gait === 'waddle'){ body.rotation.z = Math.sin(ph*.8)*.15; }
    else { body.position.y = Math.abs(Math.sin(ph))*.015; } }
}
function animate(){
  const dt = Math.min(clock.getDelta(), .1), t = clock.elapsedTime, now = performance.now();
  const wind = (.55 + .45*Math.sin(t*.35)) * (mood >= 1 ? .5 : 1);

  // île qui grandit en douceur
  if(Math.abs(islandShown - islandR) > .001){ islandShown += (islandR - islandShown) * Math.min(1, dt*2); sizeIsland(islandShown); placeCamera(); }
  // caméra qui se recentre
  // élan après un glissé, puis rotation douce vers un élément
  if(!ptrs.size && Math.abs(azVel) > .01){ az += azVel * dt; azVel *= Math.pow(.06, dt); placeCamera(); }
  if(goal.az != null){ let d = goal.az - az; d = Math.atan2(Math.sin(d), Math.cos(d)); az += d * Math.min(1, dt*3); if(goal.z) zoom += (goal.z - zoom) * Math.min(1, dt*3); placeCamera(); if(Math.abs(d) < .002 && (!goal.z || Math.abs(goal.z - zoom) < .01)) goal.az = goal.z = null; }

  for(const g of live){
    const u = g.userData, m = u.model;
    if(u.born){ const k = Math.min(1, (now - u.born)/1200); const e = 1 + 2.2*Math.pow(2,-10*k)*Math.sin((k*10-.75)*2.09) * (k<1?1:0); g.scale.setScalar(k >= 1 ? 1 : Math.max(.001, k < .05 ? k*4 : e)); if(k >= 1) u.born = 0; }
    if(u.boing){ const k = (now - u.boing)/500; if(k > 1) u.boing = 0, g.scale.y = 1; else g.scale.y = 1 + Math.sin(k*Math.PI*3)*.12*(1-k); }
    if(m.userData.sway){ const a = m.userData.sway * wind; m.rotation.z = Math.sin(t*1.7 + u.phase)*a; m.rotation.x = Math.sin(t*1.3 + u.phase*1.3)*a*.6;
      if(mood >= 1) m.scale.y = .9; else m.scale.y = 1; }
    m.traverse(c => { if(c.userData.sway && c !== m){ c.rotation.z = Math.sin(t*2 + c.userData.phase)*c.userData.sway*wind; } if(c.userData.crown){ c.rotation.z = Math.sin(t*1.2 + u.phase)*.04*wind; } });
    if(m.userData.blades) m.userData.blades.rotation.z -= dt * (.6 + wind*1.6);
    if(m.userData.bees) m.userData.bees.forEach((b, i) => { const a = t*(1.6+i*.3) + i*2; b.position.set(Math.cos(a)*(.35+i*.08), .35 + Math.sin(t*3+i)*.08, Math.sin(a)*(.3+i*.08)); b.rotation.y = -a; b.visible = mood < 2; });
    if(m.userData.glow) m.userData.glow.material.color.setHSL(.12, 1, .78 + Math.sin(t*2)*.05);
    if(m.userData.water) m.userData.water.position.y = .015 + Math.sin(t*1.5 + u.phase)*.004;
    if(m.userData.frog){ const k = (t + u.phase) % 5; m.userData.frog.position.y = .05 + (k < .5 && mood < 2 ? Math.sin(k/.5*Math.PI)*.15 : 0); }
    if(m.userData.flyers) m.userData.flyers.forEach(f => { const a = t*.9 + f.ph; f.o.position.set(Math.cos(a)*f.r, mood >= 2 ? .1 : .45 + Math.sin(t*1.7+f.ph)*.15, Math.sin(a*1.3)*f.r); f.o.rotation.y = -a;
      f.o.children.forEach(c => { if(c.userData.s) c.rotation.y = c.userData.s * (mood >= 2 ? .3 : Math.sin(t*18+f.ph)*.9); }); });
    if(m.userData.wings){ const a = t*.6 + u.phase, R = Math.min(islandShown*.7, 2.6);
      if(mood >= 2){ m.position.set(0, .45, 0); } else { m.position.set(Math.cos(a)*R - g.position.x, 1.5 + Math.sin(t*1.1)*.25, Math.sin(a)*R - g.position.z); m.rotation.y = -a; }
      m.userData.wings.forEach(([p, s]) => p.rotation.z = s * Math.sin(t*14) * (mood >= 2 ? 0 : .7)); }
    if(ANIMALS.has(u.kind) && !m.userData.flyers && !m.userData.wings) wander(g, dt, t);
  }
  for(const d of decorLive) d.f(t, dt);
  for(const c of rim.children) c.rotation.z = Math.sin(t*1.8 + c.userData.phase) * c.userData.sway * wind;
  for(const c of clouds.children){ c.position.x += c.userData.v * dt; if(c.position.x > 9) c.position.x = -9; }
  greyCloud.visible = mood >= 2; greyCloud.position.x = Math.sin(t*.2) * .6;

  // particules saisonnières
  const R = islandShown;
  for(let i=0;i<PCOUNT;i++){ const [a, d, o] = pseed[i]; const y = 3.2 - ((t*.25 + o) % 3.4);
    ppos[i*3] = Math.cos(a + t*.05)*d*R + Math.sin(t + o)*.2; ppos[i*3+1] = y; ppos[i*3+2] = Math.sin(a + t*.05)*d*R; }
  pgeo.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
  // qualité automatique : si ça rame, on coupe les ombres
  if(!lowQ){ fpsLow = dt > 1/28 ? fpsLow + dt : Math.max(0, fpsLow - dt*.5); if(fpsLow > 3){ lowQ = true; renderer.shadowMap.enabled = false; renderer.setPixelRatio(1); resize(); scene.traverse(o => o.material && (o.material.needsUpdate = true)); } }
  requestAnimationFrame(animate);
}

/* Ambiance selon l'heure et l'humeur */
function ambiance(){
  const h = new Date().getHours(), night = h >= 21 || h < 7, eve = h >= 18 && !night;
  const sky = document.getElementById('sky');
  const grad = mood >= 3 ? 'linear-gradient(#DCE3E6 0%,#EEF0EA 50%,#FFF4DC 100%)'
    : night ? 'linear-gradient(#2E3A5C 0%,#5A5E86 50%,#C9A9A6 100%)'
    : eve ? 'linear-gradient(#F7C59F 0%,#FBE1C3 50%,#FFF4DC 100%)'
    : EVENT === 'halloween' ? 'linear-gradient(#B7A3D6 0%,#F2C9A8 55%,#FFF0D6 100%)'
    : EVENT === 'valentin' ? 'linear-gradient(#F9D3DE 0%,#FBE9EC 50%,#FFF4DC 100%)'
    : SEASON === 'hiver' ? 'linear-gradient(#C9DDF0 0%,#EAF1F5 50%,#FFF6E8 100%)'
    : SEASON === 'automne' ? 'linear-gradient(#D7E6EE 0%,#F6EBD8 50%,#FFF1D9 100%)'
    : 'linear-gradient(#CFEAF5 0%,#EAF5EE 45%,#FFF4DC 100%)';
  sky.style.background = grad;
  sun.intensity = night ? .7 : mood >= 2 ? 1.4 : 2.1; hemi.intensity = night ? .9 : 1.6;
  sun.color.set(eve ? 0xFFD3A8 : night ? 0xB8C4FF : 0xFFF1D6);
  scene.fog = mood >= 3 ? new THREE.Fog(0xEEF0EA, DIST - 4, DIST + 14) : null;
  document.documentElement.style.setProperty('--night', night ? 1 : 0);
  document.querySelector('.title').style.color = night ? '#FFF4DC' : '';
}

/* ------------------------------------------------------------------ */
/* Interface                                                           */
/* ------------------------------------------------------------------ */
const $ = id => document.getElementById(id);
let bubbleTimer;
function bubble(txt, ms=5000){ const b = $('bubble'); b.innerHTML = txt; b.classList.add('on'); clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => b.classList.remove('on'), ms); }
const MOOD_MSG = [null,
  ['Tes tulipes ont un peu soif. Une petite marche ? 🌷', 'Le jardin bâille un peu. On va prendre l’air ?'],
  ['Les lapins font la sieste en t’attendant 🐇💤', 'Tout le monde fait la sieste au jardin. Ils seront contents de te revoir.'],
  ['Ton jardin t’attend tranquillement, sans pression 🌙', 'Le jardin est en pause douce. Il se réveillera dès ta prochaine séance.']];

/* Barre de progression vers la prochaine parcelle */
function barState(tot){ const pc = parcels(tot); return pc >= 12 ? {pct:100, txt:'Jardin complet 🌍', done:true} : {pct:(tot - pc*300)/3, txt:`Prochaine parcelle · ${tot - pc*300} / 300`, pc}; }
function setBar(tot, instant){ const st = barState(tot), f = $('pfill'); f.classList.toggle('instant', !!instant); f.style.width = Math.max(st.pct, 0) + '%'; $('ptxt').textContent = st.txt; }
function sparkle(){ const bar = document.querySelector('#prog .pbar'), cols = ['#FFD45C','#8FD0EA','#F4A7B9','#9BE38F'];
  for(let i=0;i<16;i++){ const sp = document.createElement('i'); sp.className = 'spark'; sp.style.left = (10 + Math.random()*80) + '%'; sp.style.top = '40%'; sp.style.background = cols[i%4];
    sp.style.setProperty('--dx', (Math.random()*80 - 40) + 'px'); sp.style.setProperty('--dy', (Math.random()*-50 - 10) + 'px'); $('prog').appendChild(sp); setTimeout(() => sp.remove(), 950); } }
function growBar(from, to){
  const P = $('prog'), plus = document.createElement('span'); plus.className = 'plus1'; plus.textContent = `+${to - from} 💧`; P.appendChild(plus); setTimeout(() => plus.remove(), 1500);
  P.classList.remove('gain', 'full'); void P.offsetWidth; P.classList.add('gain');
  if(parcels(to) > parcels(from) && parcels(from) < 12){ // la barre se remplit, brille, puis repart
    const f = $('pfill'); f.classList.remove('instant'); f.style.width = '100%'; $('ptxt').textContent = 'Nouvelle parcelle débloquée ! 🎉';
    setTimeout(() => { P.classList.add('full'); sparkle(); vibrate([30, 30, 60]); }, 1100);
    setTimeout(() => { setBar(parcels(to)*300, true); void f.offsetWidth; setTimeout(() => setBar(to), 60); }, 2300);
  } else setBar(to);
}

function header(){
  $('gname').textContent = `Le jardin de ${data.name || 'Joane'}`;
  const n = data.sessions.length, tot = totalDrops(), p = parcels(tot), next = p >= 12 ? null : (p+1)*300 - tot;
  $('gsub').textContent = `${EVENT ? EVENTS[EVENT][0] + ' ' + EVENTS[EVENT][1] : SEASON[0].toUpperCase() + SEASON.slice(1)} · ${tot} gouttes 💧`; $('gsub').title = next ? `Nouvelle parcelle dans ${next} gouttes` : '';
  if(!header.done){ setBar(tot, true); header.done = true; }
  $('weekPill').textContent = `🌱 ${sessionsThisWeek()}/${data.goal} sem.`;
}

/* Feuilles */
let openSheet = null;
function show(id){ if(openSheet) hide(); openSheet = $(id); openSheet.classList.add('on'); $('scrim').classList.add('on'); }
function hide(){ if(!openSheet) return; openSheet.classList.remove('on'); openSheet.style.transform = ''; $('scrim').classList.remove('on'); openSheet = null; }
$('scrim').onclick = hide;
document.querySelectorAll('[data-close]').forEach(b => b.onclick = hide);
document.querySelectorAll('.sheet .grab').forEach(gr => { let y0 = null; const sh = gr.parentElement;
  gr.addEventListener('pointerdown', e => { y0 = e.clientY; gr.setPointerCapture(e.pointerId); sh.style.transition = 'none'; });
  gr.addEventListener('pointermove', e => { if(y0 == null) return; const dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  gr.addEventListener('pointerup', e => { if(y0 == null) return; const dy = e.clientY - y0; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if(dy > 80) hide(); }); });
// glisser vers le haut sur « Mon mois » ouvre le bilan
$('monthTab').onclick = () => { renderMonths(); show('monthSheet'); vibrate(10); };
// glisser vers le haut depuis le bas de l'écran ouvre aussi le bilan
{ let y0 = null; addEventListener('pointerdown', e => { y0 = !openSheet && e.clientY > innerHeight - 140 ? e.clientY : null; }, true);
  addEventListener('pointerup', e => { if(y0 != null && y0 - e.clientY > 70){ renderMonths(); show('monthSheet'); } y0 = null; }, true); }

/* Saisie */
let form = {act:null, min:30, km:null, feel:1};
function renderActs(){
  $('acts').innerHTML = Object.entries(ACTS).map(([k, a]) => `<button class="act" data-act="${k}"><b>${a.e}</b>${a.l}</button>`).join('');
  $('acts').querySelectorAll('.act').forEach(b => b.onclick = () => { form.act = b.dataset.act; $('acts').querySelectorAll('.act').forEach(x => x.classList.toggle('sel', x === b));
    $('addFields').hidden = false; $('kmWrap').hidden = !ACTS[form.act].kmh; if(!ACTS[form.act].kmh) form.km = null, $('fKm').value = ''; updatePreview();
    setTimeout(() => $('addFields').scrollIntoView({behavior:'smooth', block:'start'}), 50); });
  $('minChips').innerHTML = [15,20,30,45,60,90,120].map(m => `<button class="chip" data-m="${m}">${m < 60 ? m + ' min' : (m/60 + ' h').replace('.', ',')}</button>`).join('');
  $('minChips').querySelectorAll('.chip').forEach(c => c.onclick = () => { form.min = +c.dataset.m; $('fMin').value = form.min; form.minTouched = true; updatePreview(); });
}
document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { form.min = Math.max(5, Math.min(600, (+$('fMin').value || 0) + +b.dataset.step)); $('fMin').value = form.min; form.minTouched = true; updatePreview(); });
document.querySelectorAll('[data-kstep]').forEach(b => b.onclick = () => { const v = Math.max(0, Math.round(((parseFloat(($('fKm').value || '0').replace(',', '.')) || 0) + +b.dataset.kstep)*10)/10); $('fKm').value = v ? String(v).replace('.', ',') : ''; kmChanged(); });
$('fMin').oninput = () => { form.min = Math.min(600, +$('fMin').value.replace(/\D/g, '') || 0); form.minTouched = true; updatePreview(); };
$('fKm').oninput = kmChanged;
function kmChanged(){ const v = parseFloat(($('fKm').value || '').replace(',', '.')); form.km = v > 0 ? Math.round(v*10)/10 : null;
  // sans durée saisie à la main, on l'estime depuis la distance
  if(form.km && !form.minTouched && ACTS[form.act]?.kmh){ form.min = Math.round(form.km / ACTS[form.act].kmh * 60); $('fMin').value = form.min; }
  updatePreview(); }
$('feels').querySelectorAll('.feel').forEach(b => b.onclick = () => { form.feel = +b.dataset.feel; $('feels').querySelectorAll('.feel').forEach(x => x.classList.toggle('sel', x === b)); updatePreview(); });
function updatePreview(){
  const d = dropsFor(form.act, form.min, form.feel);
  $('pDrops').innerHTML = `${d}<small>gouttes 💧</small>`;
  const fam = ACTS[form.act]?.fam, tier = tierOf(d), opts = fam ? FAM[fam][tier] : [];
  $('pText').innerHTML = d ? `De quoi faire pousser ${TIER_TXT[tier]}${opts.length ? ' : ' + opts.map(k => NAMES[k][1]).join(' ou ') : ''}.` : 'Indique une durée.';
  $('save').disabled = !d;
}
$('plus').onclick = () => {
  form = {act:null, min:30, km:null, feel:1}; $('fMin').value = 30; $('fKm').value = ''; $('fDate').value = todayKey(); $('fDate').max = todayKey();
  $('addFields').hidden = true; renderActs(); $('feels').querySelectorAll('.feel').forEach(x => x.classList.toggle('sel', x.dataset.feel === '1'));
  show('addSheet'); vibrate(10);
};
$('save').onclick = () => {
  const drops = dropsFor(form.act, form.min, form.feel); if(!drops) return;
  const wasMood = mood, weekBefore = sessionsThisWeek(), totBefore = totalDrops();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const opts = FAM[ACTS[form.act].fam][tierOf(drops)], kind = opts[data.sessions.length % opts.length];
  const s = {id, date:$('fDate').value || todayKey(), act:form.act, min:form.min, km:form.km, feel:form.feel, drops, kind};
  const R = radiusFor(totalDrops() + drops); Object.assign(s, placeFor(kind, R, id));
  data.sessions.push(s);
  let bonus = null;
  if(weekBefore < data.goal && sessionsThisWeek() >= data.goal){ const wk = dayKey(weekStart(new Date()));
    if(!data.bonus.some(b => b.week === wk)){ bonus = {id:'b'+id, bonus:true, week:wk, date:todayKey(), kind:'oiseau'}; Object.assign(bonus, placeFor('oiseau', R, bonus.id)); data.bonus.push(bonus); } }
  save(); hide();
  if(starter){ items.remove(starter); starter = null; }
  islandR = R; if(parcels(totalDrops()) > parcels(totalDrops() - drops)) setTimeout(() => { buildRim(islandR); bubble('🌍 Le jardin s’agrandit ! Une nouvelle parcelle est apparue.'); }, 3200);
  mood = moodOf(daysSinceLast()); ambiance();
  setTimeout(() => {
    growBar(totBefore, totalDrops());
    buildItem(s, true); goal.az = Math.atan2(s.x, s.z); goal.z = Math.max(zoom, 1.15); azVel = 0; vibrate([20, 40, 20]);
    const [n, e] = NAMES[kind];
    bubble(wasMood >= 1 ? `☀️ Le jardin se réveille ! ${e} ${n} · +${drops} gouttes` : `${e} ${ANIMALS.has(kind) ? 'Nouveau venu' : 'Ça pousse'} : ${n.toLowerCase()} · +${drops} gouttes 💧`);
    if(bonus) setTimeout(() => { buildItem(bonus, true); bubble('🐦 Objectif de la semaine atteint ! Un oiseau chanteur arrive.'); vibrate(30); }, 2200);
  }, 350);
  header();
};

/* Bilan mensuel */
const MONTHS_FR = d => new Date(d).toLocaleDateString('fr-FR', {month:'long', year:'numeric'});
const ACT_COL = {foret:'#6FAE6A', prairie:'#F0A35E', zen:'#B79AE0', champ:'#E8706A', eau:'#6CB8DE', potager:'#C9A45C'};
function renderMonths(){
  const box = $('months');
  if(!data.sessions.length){ box.innerHTML = `<div class="empty">🌱<br>Aucune séance pour l’instant.<br>Appuie sur le gros + pour planter ta première graine.</div>`; return; }
  const by = {}; for(const s of data.sessions){ (by[s.date.slice(0,7)] ||= []).push(s); }
  const now = todayKey().slice(0,7); by[now] ||= [];
  const keys = Object.keys(by).sort().reverse();
  const tot = totalDrops(), pc = parcels(tot), into = tot - pc*300;
  const grow = pc >= 12 ? `<div class="month" style="padding:12px 14px">🌍 Le jardin a atteint sa taille maximale. Bravo !</div>`
    : `<div class="month" style="padding:12px 14px"><div style="font-weight:800;font-size:14px;margin-bottom:8px">🌍 Prochaine parcelle : encore ${300 - into} gouttes</div><div style="height:12px;border-radius:9px;background:#F1E9D4;overflow:hidden"><div style="height:100%;width:${into/3}%;background:linear-gradient(90deg,#8FD0EA,#5DB2DC);border-radius:9px"></div></div></div>`;
  box.innerHTML = grow + keys.map((k, i) => {
    const L = by[k].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const min = L.reduce((s, x) => s + x.min, 0), km = L.reduce((s, x) => s + (x.km || 0), 0), dr = L.reduce((s, x) => s + x.drops, 0);
    const [y, m] = k.split('-').map(Number), first = new Date(y, m-1, 1), nDays = new Date(y, m, 0).getDate(), off = (first.getDay()+6)%7;
    const dayAct = {}; L.forEach(s => dayAct[+s.date.slice(8)] ||= ACT_COL[ACTS[s.act].fam]);
    const cal = ['L','M','M','J','V','S','D'].map(d => `<span class="dow">${d}</span>`).join('') + '<span class="blank"></span>'.repeat(off) +
      Array.from({length:nDays}, (_, d) => dayAct[d+1] ? `<span class="on" style="background:${dayAct[d+1]}">${d+1}</span>` : `<span>${d+1}</span>`).join('');
    const gifts = {}; L.forEach(s => { gifts[s.kind] = (gifts[s.kind] || 0) + 1; }); data.bonus.filter(b => b.date.startsWith(k)).forEach(b => gifts.oiseau = (gifts.oiseau || 0) + 1);
    const prevKey = keys[i+1], prev = prevKey ? by[prevKey].length : null;
    const cmp = i === 0 && prev != null && L.length ? (L.length > prev ? `🌟 Déjà plus de séances que le mois dernier (${prev}) !` : L.length === prev ? '👏 Autant de séances que le mois dernier.' : `🌿 ${L.length} séance${L.length > 1 ? 's' : ''} ce mois-ci, chaque goutte compte.`) : '';
    const hrs = min >= 60 ? `${Math.floor(min/60)}h${String(min%60).padStart(2,'0')}` : `${min} min`;
    return `<div class="month"><h3>${MONTHS_FR(first)}<span>${L.length} séance${L.length > 1 ? 's' : ''}</span></h3>
      <div class="stats"><div class="stat"><b>${L.length}</b><small>séances</small></div><div class="stat"><b>${hrs}</b><small>de sport</small></div>
      <div class="stat"><b>${km ? (Math.round(km*10)/10).toString().replace('.', ',') : '–'}</b><small>km</small></div><div class="stat"><b>${dr}</b><small>gouttes</small></div></div>
      <div class="cal">${cal}</div>${cmp ? `<div class="compare">${cmp}</div>` : ''}
      ${Object.keys(gifts).length ? `<div class="sub">Ce que ce mois a apporté au jardin</div><div class="gifts">${Object.entries(gifts).map(([k, n]) => `<span class="gift">${NAMES[k][1]} ${NAMES[k][0]}${n > 1 ? ' ×' + n : ''}</span>`).join('')}</div>` : ''}
      ${L.length ? `<div class="sub">Séances</div>` + L.map(s => `<div class="sess"><span class="e">${ACTS[s.act].e}</span><span class="t">${ACTS[s.act].l} · ${s.min} min${s.km ? ' · ' + String(s.km).replace('.', ',') + ' km' : ''}<br><small>${fmtDate(s.date)} · ${NAMES[s.kind][1]} ${NAMES[s.kind][0]}</small></span><span class="d">+${s.drops}</span><button class="x" data-del="${s.id}" aria-label="Supprimer">×</button></div>`).join('') : '<div class="empty" style="padding:14px">Pas encore de séance ce mois-ci.</div>'}
    </div>`; }).join('');
  box.querySelectorAll('[data-del]').forEach(b => { let armed = false; b.onclick = () => {
    if(!armed){ armed = true; b.textContent = 'Supprimer ?'; b.style.fontSize = '12px'; b.style.fontWeight = '800'; b.style.color = '#B24A4A'; setTimeout(() => { armed = false; b.textContent = '×'; b.style = ''; }, 2500); return; }
    data.sessions = data.sessions.filter(s => s.id !== b.dataset.del); save(); refresh(); renderMonths(); }; });
}

/* Réglages */
$('openSettings').onclick = () => { $('sName').value = data.name || ''; $('sBday').value = data.birthday || ''; renderGoals(); show('setSheet'); };
$('sBday').oninput = () => { const v = $('sBday').value.trim(); if(v === '' || /^\d{1,2}\/\d{1,2}$/.test(v)){ data.birthday = v; save(); } };
$('sName').oninput = () => { data.name = $('sName').value.trim() || 'Joane'; save(); header(); };
function renderGoals(){ $('goals').innerHTML = [1,2,3,4,5,6,7].map(n => `<button class="chip ${n === data.goal ? 'sel' : ''}" data-g="${n}">${n}</button>`).join('') + '<span class="unit">séances</span>';
  $('goals').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { data.goal = +b.dataset.g; save(); renderGoals(); header(); }); }
$('exp').onclick = () => { const blob = new Blob([JSON.stringify(data, null, 1)], {type:'application/json'}); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `petit-jardin-${todayKey()}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
$('imp').onclick = () => $('impFile').click();
$('impFile').onchange = async () => { const f = $('impFile').files[0]; if(!f) return;
  try{ const d = JSON.parse(await f.text()); if(!Array.isArray(d.sessions)) throw 0; d.bonus ||= []; data = d; save(); refresh(); hide(); bubble('✅ Jardin importé !'); }
  catch(e){ bubble('Ce fichier ne ressemble pas à une sauvegarde du jardin.'); } $('impFile').value = ''; };
{ let armed = false; $('reset').onclick = () => { if(!armed){ armed = true; $('reset').textContent = 'Appuie encore pour tout effacer'; setTimeout(() => { armed = false; $('reset').textContent = 'Effacer le jardin'; }, 3000); return; }
  data = {v:1, name:data.name, goal:data.goal, sessions:[], bonus:[]}; save(); refresh(); hide(); bubble('🌱 Nouveau jardin, tout neuf.'); armed = false; $('reset').textContent = 'Effacer le jardin'; }; }

function refresh(){ header.done = false; islandR = radiusFor(totalDrops()); islandShown = islandR; sizeIsland(islandR); rebuildAll(); mood = moodOf(daysSinceLast()); ambiance(); header(); placeCamera(); }

/* Démarrage */
refresh(); resize(); animate();
setInterval(ambiance, 60000);
setTimeout(() => {
  const evKey = EVENT && KEY + '-ev-' + EVENT + NOW.getFullYear();
  const EV_MSG = {noel:'🎄 Le jardin se prépare pour Noël ! Guirlandes, sapin et bonhomme de neige sont arrivés.', halloween:'🎃 C’est le mois d’Halloween ! Des citrouilles et quelques fantômes rigolos se sont invités.',
    paques:'🐣 Joyeuses Pâques ! Des œufs sont cachés dans le jardin.', valentin:'💕 Bonne Saint-Valentin ! Le jardin est plein de cœurs.', nouvelan:'🎆 Bonne année ! Le jardin fait la fête.', anniv:`🎂 Joyeux anniversaire ${data.name || 'Joane'} ! Tout le jardin fait la fête pour toi.`};
  if(EVENT && !localStorage.getItem(evKey)){ localStorage.setItem(evKey, '1'); bubble(EV_MSG[EVENT], 7000); }
  else if(!data.sessions.length) bubble(`Bienvenue ${data.name || ''} ! 🌱 Chaque séance de sport fera pousser quelque chose ici. Appuie sur le gros + quand tu as bougé.`, 8000);
  else if(mood > 0){ const L = MOOD_MSG[mood]; bubble(L[Math.floor(Math.random()*L.length)], 6500); }
}, 900);

if('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claudeusercontent.com')){
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Pour tester : ?demo remplit le jardin avec quelques semaines de séances
if((new URLSearchParams(location.search).has('demo') || TAGS.includes('demo')) && !data.sessions.length){
  const L = [['course',30,5],['marche',60,5],['yoga',30],['velo',60,18],['natation',45],['renfo',20],['course',60,10],['rando',180,12],['marche',45,3.5],['yoga',45],['danse',40],['course',35,6],['marche',120,10],['velo',90,25],['natation',60],['renfo',30],['yoga',60],['pilates',30],['course',45,7.5]];
  const d0 = new Date(); d0.setDate(d0.getDate() - 34);
  L.forEach(([act, min, km], i) => { const d = new Date(d0); d.setDate(d.getDate() + Math.round(i*1.8)); const drops = dropsFor(act, min, 1); const opts = FAM[ACTS[act].fam][tierOf(drops)];
    const s = {id:'demo'+i, date:dayKey(d), act, min, km:km || null, feel:1, drops, kind:opts[i % opts.length]}; data.sessions.push(s); Object.assign(s, placeFor(s.kind, radiusFor(totalDrops()), s.id)); });
  save(); refresh();
}
