// Fogata pixel art, logo del fetch. El malvavisco se tuesta solo; hay que comerlo dorado.
const button = document.querySelector(".campfire");
const logo = button.parentElement;
const canvas = button.querySelector("canvas");
const ctx = canvas.getContext("2d");
// Todo se dibuja a la misma resolución: mezclar pixels de 2x2 y de 1x1 se ve como dos dibujos pegados.
const W = canvas.width;
// La escena mide 56px de alto; si el canvas es más alto, lo que sobra es cielo.
const SKY = canvas.height - 56;
const GROUND = 52;
// Cada 22 minutos el sol explota y todo vuelve a empezar.
const LOOP_MS = 22 * 60 * 1000;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (n) => Math.floor(Math.random() * n);

const TOAST = ["#fafaf9", "#fef3c7", "#fcd34d", "#d97706", "#92400e", "#1c1917"];
const FLAME = ["#fde047", "#f97316", "#dc2626"];
const FIRE_X = 54;
const FIRE_HEIGHTS = [3, 5, 7, 10, 12, 13, 14, 14, 13, 12, 10, 7, 5, 3];
const GRASS = [12, 79, 99, 104];
// Como un objeto cuántico: la piedra solo cambia de lugar cuando nadie la mira.
const ROCK_SPOTS = [90, 3, 73];
// Bosque en capas: más lejos, más chico y más oscuro. [x, alto]
const FAR_PINES = [[9, 8], [20, 8], [30, 10], [42, 9], [52, 12], [64, 8], [74, 10], [96, 11], [106, 8], [119, 7]];
const MID_PINES = [[14, 13], [26, 14], [44, 17], [74, 15], [100, 18]];
// Planeta chico que cruza el cielo a distinto ritmo: vueltas por ciclo y desfase.
const PLANETS = [
  { y: 18, laps: 3, phase: 0.3, size: 3, color: "#3f6e6a" },
];

// Para que no se note el cuadrado, el cielo va en otro canvas más grande que se sale de la caja del
// logo: estrellas y vía láctea se desparraman alrededor de la escena y se ralean al alejarse.
// SPILL es cuánto se sale, en pixels de la escena, a los costados y hacia arriba.
const skyCanvas = logo.querySelector(".sky");
const skyCtx = skyCanvas.getContext("2d");
const SPILL = 36;
skyCanvas.width = W + SPILL * 2;
skyCanvas.height = canvas.height + SPILL;
const TOP = -SKY - SPILL;

// Devuelve true con más probabilidad cuanto más cerca del centro del cielo esté (x, y).
function inside(x, y) {
  const nx = (x - W / 2) / (W / 2 + SPILL);
  const ny = (y - (24 + TOP) / 2) / ((24 - TOP) / 2);
  return Math.random() > (nx * nx + ny * ny) ** 1.5;
}

function scatter(count, make) {
  const out = [];
  while (out.length < count) {
    const point = make();
    if (inside(point.x, point.y)) out.push(point);
  }
  return out;
}

// Cada estrella brilla 4 cuadros de cada 80, desfasada del resto: titila de a una, no todas a la vez.
const stars = scatter(60, () => ({ x: rand(W + SPILL * 2) - SPILL, y: rand(24 - TOP) + TOP, phase: rand(80) }));
// Vía láctea: una franja diagonal de pixels apenas más claros que el fondo, detrás de las estrellas.
const milkyWay = scatter(200, () => {
  const t = Math.random();
  const spread = (Math.random() + Math.random() - 1) * 12;
  return {
    x: Math.round(t * (W + SPILL * 2)) - SPILL,
    y: Math.round(62 - t * 72 + spread) - SKY,
    color: ["#19171f", "#1d1a28", "#221e30"][rand(3)],
  };
});
// Suelo como una isla: cada fila más angosta que la de arriba y con los extremos deshechos en pixels sueltos.
const soil = [
  [5, 122, "#27272a"],
  [9, 118, "#1c1c1f"],
  [14, 113, "#1c1c1f"],
  [21, 106, "#1c1c1f"],
].flatMap(([from, to, color], row) =>
  Array.from({ length: W }, (_, x) => {
    const out = Math.max(from - x, x - to, 0);
    return Math.random() < 1 - out / 7 ? [x, GROUND + row, color] : null;
  }).filter(Boolean),
);
// Lomitas de 1 o 2 pixels sobre el suelo para que no sea una recta. Solo suman hacia arriba, así nada
// queda flotando; bajo la fogata no hay, ahí están las brasas.
for (let x = 8; x < 120; x++) {
  const mound = Math.round(1.4 * Math.sin(x / 9) + 0.9 * Math.sin(x / 4.3 + 2) - 0.8);
  if (x >= 46 && x < 74) continue;
  for (let j = 1; j <= mound; j++) soil.push([x, GROUND - j, "#27272a"]);
}
const sparks = [];
const smoke = [];
const notes = [];
let rockX = ROCK_SPOTS[0];
let collapse = null;
let frame = 0;
let toast = 0;
let heat = 0;
let charring = 0;
let nova = null;
let loopStart = performance.now();

function px(x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function line(x0, y0, x1, y1, color) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), color);
  }
}

function sprite(rows, colors, x, y) {
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch !== ".") px(x + c, y + r, typeof colors[ch] === "function" ? colors[ch]() : colors[ch]);
    });
  });
}

const PLANET = ["..aaa..", ".aaabb.", "aaaabbb", "aaabbbb", "aabbbbb", ".bbbbb.", "..bbb.."];

function disc(cx, cy, r, color) {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt((r + 0.5) ** 2 - dy * dy) - 0.5);
    px(cx - w, cy + dy, color, w * 2 + 1);
  }
}

function pine(cx, top, h, tier, color) {
  for (let i = 0; i < h; i++) {
    const half = 1 + ((i % tier) >> 1) + Math.floor(i / tier) * 2;
    px(cx - half, top + i, color, half * 2 + 1);
  }
}

// Cuánto va del ciclo de 22 minutos, de 0 a 1.
const progress = () => (still ? 0.2 : Math.min((performance.now() - loopStart) / LOOP_MS, 1));

// El sol del horizonte se vuelve gigante roja a lo largo del ciclo. Al final colapsa a un punto y recién ahí explota.
function sun(p) {
  // arranca escondido bajo el horizonte y sube a medida que crece, como un amanecer lento
  const x = 88;
  let y = 56 - Math.round(p * 15);
  let r = 2 + Math.round(p * 8);
  if (collapse) {
    // con :supernova temprano el sol todavía está bajo el horizonte: sube para que se vea colapsar
    y = Math.min(y, 44);
    r = Math.max(r, 6);
    const t = Math.min((performance.now() - collapse) / 2000, 1);
    r = Math.round(r * (1 - t));
    if (r === 0) return px(x, y, rand(2) ? "#ffffff" : "#e0f2fe");
    return disc(x, y, r, "#fff7ed");
  }
  const color = p < 0.4 ? "#fde68a" : p < 0.7 ? "#fdba74" : p < 0.9 ? "#f97316" : "#ef4444";
  // resplandor en anillos superpuestos: más fuerte cerca del sol y más grande a medida que crece.
  // Radial y no un rectángulo, así no se ve el borde del canvas.
  for (let g = r + 4 + Math.round(p * 20); g > r; g -= 2) disc(x, y, g, "rgb(249 115 22 / 0.035)");
  disc(x, y, r, color);
}

function sky() {
  const p = progress();
  for (const planet of PLANETS) {
    // cruza de x=112 a x=12 y vuelve a empezar: nunca toca el borde
    const x = Math.round(112 - ((p * planet.laps + planet.phase) % 1) * 100);
    const y = planet.y - SKY;
    px(x, y, planet.color, planet.size, planet.size);
    px(x + planet.size - 1, y + planet.size - 1, "#18181b");
  }
  sun(p);
  const x = Math.round(118 - p * 100);
  const y = 8 - SKY;
  sprite(PLANET, { a: "#64748b", b: "#475569" }, x, y);
  line(x - 4, y + 5, x + 10, y + 1, "#94a3b8");
  if (!nova) return;
  const r = nova.t < 6 ? nova.t : Math.max(0, 6 - ((nova.t - 6) >> 1));
  const color = nova.t < 10 ? "#e0f2fe" : "#7dd3fc";
  line(nova.x - r, nova.y, nova.x + r, nova.y, color);
  line(nova.x, nova.y - r, nova.x, nova.y + r, color);
}

function land() {
  for (const [x, h] of FAR_PINES) pine(x, GROUND - h, h, 4, "#151a17");
  for (const [x, h] of MID_PINES) pine(x, GROUND - h, h, 5, "#17201a");
  // pino del frente, en escalones como los pinos de pixel art
  pine(116, 20, 28, 8, "#1c2b22");
  px(115, 48, "#292524", 3, 4);
  for (const [x, y, color] of soil) px(x, y, color);
  // piedra y pasto
  px(rockX, 49, "#3f3f46", 6, 3);
  px(rockX + 1, 48, "#52525b", 4);
  for (const x of GRASS) {
    px(x, GROUND - 1, "#365314", 3);
    px(x + 1, GROUND - 2, "#3f6212");
  }
  // la fogata ilumina el suelo, más cerca más seguido
  for (let x = 30; x < 90; x++) {
    const d = Math.abs(x - 60);
    if (still ? d < 16 : rand(32) > d) px(x, GROUND, rand(2) ? "#7c2d12" : "#431407");
    if (still ? d < 8 : rand(20) > d) px(x, GROUND + 1, "#431407");
  }
}

// Viajero sentado mirando al fuego. L es la luz del fuego sobre el traje; R, el reflejo en el visor.
// Las filas se completan con "." a la derecha.
const TRAVELER = [
  "......wWWw",
  ".....wWWWWWL",
  "....wWWWVVVvL",
  "....wWWVVVVVL",
  "....wWWVVVVRL",
  "....wWWVVVVVL",
  "....wWWWVVVWL",
  ".....wWWWWWL",
  "......dddd",
  "...BbsSSSSL",
  "...BbsSSOSL",
  "...BbsSSSSSS",
  "...BbsSSSSsSSL",
  "...BbsSSSS..sSSdd",
  "....bsSSSL.....dd",
  "....bsSSSL",
  ".....sSSSL",
  ".....sSSSL",
  ".....sSSSSL",
  ".....sSSSSSSSSSL",
  ".....ssSSSSSSSSSL",
  "......sssssssSSL",
  "..............sSL",
  "..............sSL",
  "..............sSL",
  "..............sSL",
  "..............sSL",
  "..............dddd",
  "..............ddddd",
];
const HAND = [37, 36];
const SUIT = {
  W: "#f5f5f4",
  w: "#a8a29e",
  V: "#1e293b",
  v: "#64748b",
  S: "#e7e5e4",
  s: "#a8a29e",
  d: "#57534e",
  O: "#f97316",
  B: "#78716c",
  b: "#57534e",
  R: () => FLAME[rand(2)],
  L: () => (rand(4) ? "#fdba74" : "#fb923c"),
};

function traveler() {
  // tronco donde está sentado, con los anillos a la vista
  px(24, 44, "#92400e", 18, 2);
  px(24, 46, "#78350f", 18, 4);
  px(24, 44, "#b45309", 2, 6);
  sprite(TRAVELER, SUIT, 20, 23);
}

function fire() {
  for (let x = 48; x < 72; x++) px(x, GROUND, rand(3) ? "#431407" : "#9a3412");
  // dos leños cruzados, de 2px de grosor
  line(50, 50, 68, 47, "#78350f");
  line(50, 51, 68, 48, "#78350f");
  line(50, 47, 68, 50, "#57534e");
  line(50, 48, 68, 51, "#57534e");
  FIRE_HEIGHTS.forEach((base, i) => {
    const h = base + (still ? 2 : rand(5));
    for (let j = 0; j < h; j++) {
      const core = j < 3 && i > 3 && i < 10;
      const color = j >= h - 2 ? FLAME[2] : j >= h * 0.45 ? FLAME[1] : core ? "#fef9c3" : FLAME[0];
      px(FIRE_X + i, 47 - j, color);
    }
  });
  for (const s of smoke) px(s.x, s.y, s.life > 20 ? "#52525b" : s.life > 10 ? "#3f3f46" : "#27272a");
  for (const s of sparks) px(s.x, s.y, s.life > 3 ? "#fbbf24" : "#f97316");
}

// Corchea de 3x4 que sube desde el viajero mientras suena la música.
const NOTE = [".xx", ".x.", "xx.", "xx."];

function musicNotes() {
  for (const n of notes) sprite(NOTE, { x: n.life > 20 ? "#d6d3d1" : n.life > 10 ? "#78716c" : "#44403c" }, n.x, n.y);
}

function marshmallow() {
  line(HAND[0], HAND[1], 56, 26, "#a16207");
  px(56, 24, TOAST[toast], 6, 4);
  // la base, más cerca del fuego, va un punto más tostada
  px(56, 27, TOAST[Math.min(toast + 1, TOAST.length - 1)], 6, 1);
  if (charring > 15) {
    px(56 + rand(6), 23 - rand(3), FLAME[rand(3)]);
    px(56 + rand(6), 23 - rand(3), FLAME[rand(3)]);
  }
}

// Mismas coordenadas que la escena, corridas por el SPILL.
function starfield() {
  skyCtx.clearRect(0, 0, skyCanvas.width, skyCanvas.height);
  for (const m of milkyWay) {
    skyCtx.fillStyle = m.color;
    skyCtx.fillRect(m.x + SPILL, m.y - TOP, 2, 1);
  }
  for (const s of stars) {
    skyCtx.fillStyle = !still && (frame + s.phase) % 80 < 4 ? "#a1a1aa" : "#52525b";
    skyCtx.fillRect(s.x + SPILL, s.y - TOP, 1, 1);
  }
}

function draw() {
  starfield();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(1, 0, 0, 1, 0, SKY);
  sky();
  land();
  fire();
  traveler();
  musicNotes();
  marshmallow();
}

const drift = (list) => list.splice(0, list.length, ...list.filter((s) => s.life > 0));

function tick() {
  frame += 1;
  if (rand(3) === 0) sparks.push({ x: FIRE_X + 4 + rand(6), y: 30, life: 8 + rand(10) });
  for (const s of sparks) {
    s.y -= 1 + rand(2);
    s.x += rand(3) - 1;
    s.life -= 1;
  }
  drift(sparks);
  if (rand(5) === 0) smoke.push({ x: FIRE_X + 5 + rand(4), y: 28, life: 30 });
  for (const s of smoke) {
    s.y -= rand(2);
    s.x += rand(4) === 0 ? 1 : rand(6) === 0 ? -1 : 0;
    s.life -= 1;
  }
  drift(smoke);
  if (document.querySelector(".player") && rand(25) === 0) notes.push({ x: 18 + rand(10), y: 16, life: 30 });
  for (const n of notes) {
    if (n.life % 2) n.y -= 1;
    if (rand(5) === 0) n.x += rand(3) - 1;
    n.life -= 1;
  }
  drift(notes);

  // cada 2 s se tuesta un punto; al quinto se prende fuego
  if (toast < TOAST.length - 1 && ++heat % 20 === 0 && ++toast === TOAST.length - 1) charring = 30;
  if (charring > 0 && --charring === 0) toast = 0;

  // de vez en cuando explota una estrella lejana
  if (!nova && rand(400) === 0) nova = { x: 8 + rand(80), y: 4 + rand(16 + SKY) - SKY, t: 0 };
  if (nova && ++nova.t > 22) nova = null;

  draw();
}

// Pixels parejos: el canvas se muestra a un múltiplo entero de su tamaño en pixels físicos.
// A 2,6x unos pixels salían de 2 y otros de 3, y las líneas finas se veían desparejas.
function fit() {
  const dpr = devicePixelRatio;
  const scale = Math.max(1, Math.floor((logo.clientWidth * dpr) / canvas.width));
  const k = scale / dpr;
  canvas.style.width = `${canvas.width * k}px`;
  // el cielo, alineado pixel a pixel con la escena
  skyCanvas.style.width = `${skyCanvas.width * k}px`;
  skyCanvas.style.left = `${canvas.offsetLeft - SPILL * k}px`;
  skyCanvas.style.top = `${canvas.offsetTop - SPILL * k}px`;
}
new ResizeObserver(fit).observe(logo);

// editor.js muestra el mensaje en la cmdline. En celular la cmdline queda lejos de la fogata, así que
// el mensaje también reemplaza un rato la pista de abajo de la escena (solo visible en pantallas táctiles).
const hint = document.querySelector(".hint");
const hintText = hint.textContent;
let hintTimer;

function say(text) {
  document.dispatchEvent(new CustomEvent("echo", { detail: text }));
  hint.textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => (hint.textContent = hintText), 3000);
}

const golden = (t) => t === 2 || t === 3;

// Click: comerse el malvavisco. Sin animación no se tuesta solo: cada click tuesta un punto.
button.addEventListener("click", () => {
  if (charring > 0) return say("it's on fire! wait for a new one");
  if (still) toast += 1;
  const perfect = golden(toast);
  if (perfect) say("golden. short life, long loop, enjoy the marshmallow ::)");
  else if (!still) say(toast < 2 ? "too raw, give it a few seconds" : "burnt. eat it when golden");
  if (perfect || !still) {
    toast = 0;
    heat = 0;
  }
  draw();
});

// Timber Hearth en el reproductor oficial de Spotify: el audio lo sirve Spotify, no este sitio.
// Arranca con el primer click en la fogata o con ":play"; ":stop" lo cierra.
const TRACK = "spotify:track:3BIf974vl0lIEo3EY1XvD1";
let spotify = null;

function music() {
  if (document.querySelector(".player")) return;
  const box = document.createElement("div");
  box.className = "player";
  // En desktop flota fijo; en celular queda en el flujo, justo debajo de la fogata.
  document.querySelector(".fetch").after(box);
  // play() antes de "ready" se pierde: el iframe todavía no cargó.
  const mount = () =>
    spotify.createController(box.appendChild(document.createElement("div")), { uri: TRACK, width: "100%", height: 80 }, (c) =>
      c.addListener("ready", () => c.play()),
    );
  if (spotify) return mount();
  window.onSpotifyIframeApiReady = (api) => {
    spotify = api;
    mount();
  };
  const script = document.createElement("script");
  script.src = "https://open.spotify.com/embed/iframe-api/v1";
  document.head.append(script);
}
document.addEventListener("music", music);
button.addEventListener("click", music);

// Solo anima si la escena está en pantalla y la pestaña visible: ahorra batería en celular.
let onScreen = true;

function unobserved() {
  rockX = ROCK_SPOTS.filter((x) => x !== rockX)[rand(ROCK_SPOTS.length - 1)];
  draw();
}

new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !onScreen) unobserved();
  onScreen = entry.isIntersecting;
}).observe(canvas);
document.addEventListener("visibilitychange", () => !document.hidden && unobserved());

draw();
if (!still) setInterval(() => onScreen && !document.hidden && tick(), 100);

// Cada 22 minutos el sol explota y todo vuelve a empezar, sin recargar: la música sigue.
// ":supernova" lo adelanta. editor.js escucha "loop" para devolver el cursor a su lugar.
let loopTimer;

function supernova() {
  if (collapse || document.body.classList.contains("supernova")) return;
  clearTimeout(loopTimer);
  // Primero el sol colapsa (2 s), queda un punto medio segundo y después el destello.
  collapse = performance.now();
  say("it ends. what you learned stays.");
  setTimeout(explode, still ? 0 : 2500);
}

function explode() {
  document.body.classList.add("supernova");
  setTimeout(() => {
    collapse = null;
    toast = 0;
    heat = 0;
    charring = 0;
    nova = null;
    sparks.length = 0;
    smoke.length = 0;
    notes.length = 0;
    loopStart = performance.now();
    draw();
    document.body.classList.remove("supernova");
    document.dispatchEvent(new Event("loop"));
    if (!still) loopTimer = setTimeout(supernova, LOOP_MS);
  }, 3000);
}
document.addEventListener("supernova", supernova);
if (!still) loopTimer = setTimeout(supernova, LOOP_MS);
