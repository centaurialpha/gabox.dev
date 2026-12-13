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

const TOAST = ["#fafaf9", "#fef9c3", "#fbbf24", "#d97706", "#9a3412", "#18181b"];
const FLAME = ["#fde047", "#f97316", "#dc2626"];
// Fogata chica, a la altura de las manos del viajero sentado: el palo baja hacia el fuego.
const FIRE_X = 54;
const FIRE_HEIGHTS = [2, 4, 6, 7, 8, 8, 7, 6, 4, 2];
// Esquina superior izquierda del malvavisco: justo afuera de la llama, así no se confunde con el centro
// amarillo del fuego.
const MALLOW = [50, 43];
// Matas de pasto, cada una con su forma: [x, filas de arriba hacia abajo]. Apoyan sobre el suelo.
const GRASS = [
  [12, ["x..", "x.x", "xxx"]],
  [79, [".x", "xx"]],
  [99, ["..x.", "x.x.", "xxxx"]],
  [104, ["x", "x", "xx"]],
];
// Piedra redondeada: brillo arriba, sombra abajo a la derecha.
const ROCK = [".hhh..", "hrrrrr", "rrrrrs", ".rrss."];
// Como un objeto cuántico: la piedra solo cambia de lugar cuando nadie la mira.
const ROCK_SPOTS = [90, 3, 73];
// Bosque en capas: más lejos, más chico y más oscuro. [x, alto]
const FAR_PINES = [[9, 8], [20, 8], [30, 10], [42, 9], [52, 12], [64, 8], [74, 10], [96, 11], [106, 8], [119, 7]];
const MID_PINES = [[14, 13], [26, 14], [44, 17], [74, 15], [100, 18]];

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
// Agujero negro en el cielo de la izquierda, en coordenadas de la escena. Aparece en el último tramo
// del loop, cuando el sol ya es gigante roja: anticipa la supernova.
const HOLE = [18, -43];
// Aparece en el último cuarto del loop y entra en tres pasos: primero la sombra con los arcos
// tenues, después el disco y al final todo encendido.
const HOLE_FROM = 0.75;
// Tramo del loop en el que el agujero se traga al planeta con anillo, que justo pasa cerca.
const SWALLOW = [0.85, 0.97];
// Como Gargantua: sombra negra, disco de acreción fino y largo que la cruza de canto (H caliente en
// el medio, A y a hacia las puntas) y la parte de atrás del disco, doblada por la gravedad, que la
// abraza en un arco grande arriba (U, u) y uno fino abajo (l).
const HOLE_SPRITE = [
  "..........uuuuu..........",
  "........uuUUUUUuu........",
  ".......uUkkkkkkkUu.......",
  "......uUkkkkkkkkkUu......",
  ".....uUkkkkkkkkkkkUu.....",
  "......lkkkkkkkkkkkl......",
  ".......lkkkkkkkkkl.......",
  "........lkkkkkkkl........",
  ".........lllllll.........",
];
// Colores de cada paso de entrada; lo que no tiene color en un paso todavía no se dibuja. En el
// primero el disco todavía no existe.
const HOLE_STAGES = [
  null,
  { k: "#000000", u: "#431407", U: "#431407", l: "#431407" },
  { k: "#000000", u: "#7c2d12", U: "#9a3412", l: "#431407", a: "#431407", A: "#9a3412", H: "#c2410c" },
  { k: "#000000", u: "#c2410c", U: "#fdba74", l: "#9a3412", a: "#9a3412", A: "#f97316", H: "#fef9c3" },
];
// El disco no queda horizontal: sube un poco hacia la derecha, cruzando la sombra en diagonal. Girar
// todo el sprite deformaba la sombra en un ojo, así que solo se inclina el disco; rot lleva una celda
// de la fila del disco a su lugar inclinado.
const DISK = "aaaaAAAAHHHHHHHHHAAAAaaaa";
const DISK_ROW = 5;
const TILT = 0.25;
const rot = (c) => [c, DISK_ROW + Math.round((12 - c) * TILT)];
// Mientras se traga al planeta el disco titila; después queda alimentado, más brillante.
const HOLE_FLARE = { ...HOLE_STAGES[3], A: () => (rand(3) ? "#f97316" : "#fdba74"), H: "#ffffff" };
const HOLE_FED = { ...HOLE_STAGES[3], u: "#ea580c", U: "#fef9c3", a: "#c2410c", A: "#fdba74" };
// El lado izquierdo del disco viene hacia nosotros y brilla un tono más (efecto Doppler).
const DOPPLER = {
  "#431407": "#7c2d12",
  "#7c2d12": "#9a3412",
  "#9a3412": "#c2410c",
  "#c2410c": "#ea580c",
  "#ea580c": "#f97316",
  "#f97316": "#fdba74",
};
// Celdas del arco de atrás, de derecha a izquierda: por ahí pasan los grumos del disco al girar.
const BACK_RING = HOLE_SPRITE.flatMap((row, r) => [...row].map((ch, c) => (ch === "u" ? [c, r] : null)))
  .filter(Boolean)
  .sort(([a, ra], [b, rb]) => b - a || ra - rb);
// unas estrellas cerca del agujero, para que siempre haya alguna que se vea doblada por la lente
for (let i = 0; i < 5; i++) {
  const angle = (i / 5) * Math.PI * 2 + 0.4;
  const d = 10 + rand(5);
  stars.push({ x: Math.round(HOLE[0] + Math.cos(angle) * d), y: Math.round(HOLE[1] + Math.sin(angle) * d * 0.7), phase: rand(80) });
}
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
// Alto actual de cada columna de la llama: deriva de a 1px en vez de saltar a un alto nuevo cada cuadro.
const flames = FIRE_HEIGHTS.map((h) => h + 2);
// Brasas bajo los leños y el resplandor que tiran sobre el suelo, más cerca más seguido.
// Se sortean cada 300 ms y no en cada cuadro, si no titilan demasiado rápido.
function kindle() {
  const out = [];
  for (let x = 30; x < 90; x++) {
    const d = Math.abs(x - 59);
    if (still ? d < 10 && x % 3 === 0 : rand(3) === 0 && rand(24) > d) out.push([x, GROUND, rand(2) ? "#7c2d12" : "#431407"]);
    if (still ? d < 5 && x % 3 === 1 : rand(3) === 0 && rand(14) > d) out.push([x, GROUND + 1, "#431407"]);
  }
  for (let x = 50; x < 68; x++) out.push([x, GROUND, rand(5) ? "#431407" : "#9a3412"]);
  return out;
}
let embers = kindle();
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
// estrella fugaz que cruza el cielo grande, en coordenadas del canvas del cielo
let meteor = null;
// onda de choque de la supernova: dónde y cuándo empezó
let blast = null;
// ráfaga de viento: -1 o 1 mientras dura, 0 sin viento. Inclina el humo.
let wind = 0;
let gust = 0;
// mouse o foco encima de la fogata: la llama sube y salen más chispas
let stoked = false;
// Luciérnagas cerca de los pinos: cada una vaga alrededor de su lugar y se prende un rato de cada 40 cuadros.
const fireflies = [
  { home: [12, 40], phase: 0 },
  { home: [104, 38], phase: 21 },
].map((f) => ({ ...f, x: f.home[0], y: f.home[1] }));
// Tiempo del loop en ms, con velocidad: ":speed 10" lo hace correr 10 veces más rápido. Se acumula
// por tramos para que cambiar la velocidad no haga saltar lo que ya pasó.
let loopTime = 0;
let loopSpeed = 1;
let lastClock = performance.now();

function clock() {
  const now = performance.now();
  loopTime += (now - lastClock) * loopSpeed;
  lastClock = now;
  return loopTime;
}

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

// Pino en escalones. Cada uno sale distinto: ramas más o menos separadas, más gordo o más flaco y
// bordes que se corren un pixel de cada lado, así ninguno es copia de otro. Se calcula una sola vez:
// si se sorteara en cada cuadro, los bordes temblarían.
function pine(cx, top, h, tier, colors, rim) {
  tier += rand(3) - 1;
  const spread = 0.7 + Math.random() * 0.5;
  const color = colors[rand(colors.length)];
  const rows = [[cx, top, 1, color]];
  for (let i = 1; i < h; i++) {
    const half = Math.max(1, Math.round((1 + ((i % tier) >> 1) + Math.floor(i / tier) * 2) * spread));
    // la última fila de cada escalón es la punta de las ramas: a veces asoma un pixel más
    const tip = i % tier === tier - 1;
    const left = half + (tip ? rand(2) : 0) + (rand(3) === 0 ? rand(3) - 1 : 0);
    const right = half + (tip ? rand(2) : 0) + (rand(3) === 0 ? rand(3) - 1 : 0);
    rows.push([cx - left, top + i, left + right + 1, color]);
    // los pinos cerca de la fogata toman un borde de luz del lado que la mira, más en la parte baja
    if (rim && Math.abs(cx - FIRE_X - 5) < 24 && i > h / 3 && rand(3)) {
      rows.push([cx < FIRE_X ? cx + right : cx - left, top + i, 1, rim]);
    }
  }
  return rows;
}

// Lomas lejanas detrás del bosque: tapan el sol mientras sale, así no queda apoyado sobre el suelo.
const ridge = Array.from({ length: 111 }, (_, i) => {
  const x = 9 + i;
  const h = Math.round(4 + 1.5 * Math.sin(x / 7) + Math.sin(x / 3.1 + 1));
  return [x, GROUND - h, h];
});

// Las lomas del horizonte se van poniendo rojizas a medida que el sol crece: el final se anticipa.
const dusk = (p) => `rgb(${16 + Math.round(34 * p * p)} ${19 - Math.round(4 * p)} ${17 - Math.round(2 * p)})`;

const forest = [
  ...FAR_PINES.flatMap(([x, h]) => pine(x, GROUND - h, h, 4, ["#131815", "#131815", "#161e19"])),
  ...MID_PINES.flatMap(([x, h]) => pine(x, GROUND - h, h, 5, ["#161e19", "#1a231c", "#1a231c"], "#2e2419")),
  // pino del frente, en escalones como los pinos de pixel art
  ...pine(116, 20, 28, 8, ["#1c2b22"]),
];

// Cuánto va del ciclo de 22 minutos, de 0 a 1.
const progress = () => (still ? 0.2 : Math.min(clock() / LOOP_MS, 1));

// Paso de entrada del agujero negro: 0 sin agujero, 1 anillo, 2 disco, 3 completo. Sigue mientras el
// sol colapsa y lo borra la onda de choque.
const holeStage = (p) => (blast || p < HOLE_FROM ? 0 : Math.min(3, 1 + Math.floor(((p - HOLE_FROM) / (1 - HOLE_FROM)) * 3)));

// Cuánto va de tragarse al planeta, de 0 a 1.
const swallowAt = (p) => (holeStage(p) ? Math.min(1, Math.max(0, (p - SWALLOW[0]) / (SWALLOW[1] - SWALLOW[0]))) : 0);

// Mientras termina de tragarse al planeta, el disco se aviva: la materia que cae se calienta.
const flaring = (p) => swallowAt(p) > 0.8 && p < SWALLOW[1] + 0.015;

// Número entre 0 y 1 que depende solo de n: sirve para manchas que cambian de a saltos y no en cada cuadro.
const hash = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

// Camino del planeta al caer: espiral que se cierra sobre el agujero, achatada como el disco (0,6).
// Arranca donde estaba el planeta al empezar a caer, así no salta.
function spiral(t) {
  const [hx, hy] = HOLE;
  const dx = Math.round(118 - SWALLOW[0] * 100) + 3 - hx;
  const dy = (8 - SKY + 3 - hy) / 0.6;
  const radius = Math.hypot(dx, dy) * (1 - t) ** 1.2;
  const angle = Math.atan2(dy, dx) - t * Math.PI * 2.4;
  return [Math.round(hx + Math.cos(angle) * radius), Math.round(hy + Math.sin(angle) * radius * 0.6), radius];
}

// El sol del horizonte se vuelve gigante roja a lo largo del ciclo; al final colapsa a un punto y recién
// ahí explota. sunAt dice dónde está en este momento del loop: [x, y, radio].
function sunAt(p) {
  // arranca escondido bajo el horizonte y sube a medida que crece, como un amanecer lento
  return [88, 56 - Math.round(p * 15), 2 + Math.round(p * 8)];
}

// Colores del sol según la etapa: [borde, medio, centro]. El borde más oscuro que el centro, como las
// estrellas de verdad (oscurecimiento del limbo).
const SUN_PHASES = [
  [0.4, ["#fbbf24", "#fde047", "#fef9c3"]],
  [0.7, ["#ea580c", "#f97316", "#fdba74"]],
  [0.9, ["#c2410c", "#ea580c", "#f97316"]],
  [1.01, ["#9a3412", "#dc2626", "#f97316"]],
];

function sun(p) {
  let [x, y, r] = sunAt(p);
  if (collapse) {
    // con :supernova temprano el sol todavía está bajo el horizonte: sube para que se vea colapsar
    y = Math.min(y, 44);
    r = Math.max(r, 6);
    const t = Math.min((performance.now() - collapse) / 2000, 1);
    r = Math.round(r * (1 - t));
    // al encogerse se calienta: de rojo pasa a blanco azulado
    if (r === 0) return px(x, y, rand(2) ? "#ffffff" : "#e0f2fe");
    disc(x, y, r + 1, `rgb(224 242 254 / ${0.2 + t * 0.4})`);
    disc(x, y, r, t < 0.5 ? "#fdba74" : "#fef9c3");
    return disc(x, y, Math.round(r / 2), "#ffffff");
  }
  // resplandor en anillos superpuestos: más fuerte cerca del sol y más grande a medida que crece.
  // Radial y no un rectángulo, así no se ve el borde del canvas.
  for (let g = r + 4 + Math.round(p * 20); g > r; g -= 2) disc(x, y, g, `rgb(249 115 22 / ${0.03 + p * 0.03})`);
  const [edge, mid, core] = SUN_PHASES.find(([until]) => p < until)[1];
  disc(x, y, r, edge);
  disc(x, y, Math.round(r * 0.75), mid);
  disc(x, y, Math.round(r * 0.4), core);
  // de gigante roja la superficie hierve: celdas de convección más oscuras que cambian cada 2 s
  if (p < 0.6 || r < 6) return;
  const seed = Math.floor(frame / 20);
  for (let i = 0; i < Math.round(r * 0.8); i++) {
    const a = hash(seed * 31 + i) * Math.PI * 2;
    // solo entre el centro y el borde: en el centro claro se leían como ojos y boca
    const d = r * (0.45 + hash(seed * 17 + i * 7) * 0.4);
    px(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), edge, 1 + (i % 2), 1);
  }
  // y el borde ya no es un círculo perfecto: algún pixel suelto asoma afuera
  for (let i = 0; i < 4; i++) {
    const a = hash(seed * 13 + i * 3) * Math.PI * 2;
    px(Math.round(x + Math.cos(a) * (r + 1)), Math.round(y + Math.sin(a) * (r + 1)), edge);
  }
}

function sky() {
  const p = progress();
  sun(p);
  const x = Math.round(118 - p * 100);
  const y = 8 - SKY;
  // desde que empieza a caer lo dibuja swallowed(); no depende del agujero, que se apaga al colapsar el
  // sol, si no el planeta reaparecía justo antes de la supernova
  if (p < SWALLOW[0]) {
    sprite(PLANET, { a: "#64748b", b: "#475569" }, x, y);
    line(x - 4, y + 5, x + 10, y + 1, "#94a3b8");
  }
  if (!nova) return;
  const r = nova.t < 6 ? nova.t : Math.max(0, 6 - ((nova.t - 6) >> 1));
  const color = nova.t < 10 ? "#e0f2fe" : "#7dd3fc";
  line(nova.x - r, nova.y, nova.x + r, nova.y, color);
  line(nova.x, nova.y - r, nova.x, nova.y + r, color);
}

function land() {
  const tint = dusk(progress());
  for (const [x, y, h] of ridge) px(x, y, tint, 1, h);
  for (const [x, y, w, color] of forest) px(x, y, color, w);
  px(115, 48, "#27272a", 3, 4);
  for (const [x, y, color] of soil) px(x, y, color);
  // sombra corta del tronco y del viajero, hacia el lado contrario al fuego
  px(13, GROUND, "#18181b", 10);
  // piedra y pasto
  // de noche y lejos del fuego: tonos bajos, si no la piedra brilla más que el viajero
  sprite(ROCK, { h: "#57534e", r: "#3f3f46", s: "#27272a" }, rockX, GROUND - 4);
  // el costado de la piedra que mira al fuego toma la luz
  const lit = rockX > FIRE_X ? rockX : rockX + 5;
  if (Math.abs(lit - FIRE_X - 5) < 30) px(lit, GROUND - 3, rand(3) ? "#7c2d12" : "#9a3412", 1, 2);
  for (const [x, rows] of GRASS) {
    sprite(rows, { x: "#365314" }, x, GROUND - rows.length);
    px(x, GROUND - 1, "#2f3d2a", rows.at(-1).length);
  }
  for (const [x, y, color] of embers) px(x, y, color);
  if (still) return;
  for (const f of fireflies) if ((frame + f.phase) % 40 < 10) px(f.x, f.y, (frame + f.phase) % 40 < 3 ? "#4d7c0f" : "#bef264");
}

// Viajero sentado mirando al fuego, un poco encorvado: casco de astronauta, remera negra y pantalón
// verde. Mayúscula es el tono base y minúscula la sombra; L, M, N y Q, la luz del fuego sobre casco,
// remera, piel y pantalón; G y H, el visor dorado y su brillo; f, el marco del visor; h, el brillo
// del casco; R, el fuego reflejado en el visor; y y p, la linterna del costado del casco; C, el anillo
// del cuello; X, el tatuaje del antebrazo; v, S y o, las zapatillas negras con la franja blanca y la
// suela gris.
// Las filas se completan con "." a la derecha.
const TRAVELER = [
  "........wWWWw",
  ".......wWhWWWWL",
  "......wWhWfffffL",
  "......wWWfHHGGGL",
  ".....ywWWfHGGGGL",
  ".....pwWWfgGGGRL",
  ".....pwWWfggGGGL",
  "......wwWWfffffL",
  ".......wwWWWWL",
  "......cCCCCCc",
  ".......tTTTM",
  "......tTTTTTM",
  "......tTTTTTTM",
  "......tTTTTtTM",
  "......tTTTTTkXN",
  "......tTTTTT.kKN",
  "......tTTTTM..kKN",
  "......tTTTTM...kKK",
  "......tTTTTM....KK",
  "......jJJJJJ",
  "......jJJJJJJJJJJQ",
  "......jjJJJJJJJJJQ",
  "...............jJJQ",
  "...............jJQ",
  "...............jJQ",
  "...............jJQ",
  "...............vvv",
  "..............vvSvvv",
  "..............oooooo",
];
// Mismo casco mirando para arriba: el visor sube una fila. Se usa mientras explota una estrella lejana.
const HEAD_UP = [
  "........wWWWw",
  ".......wWhffffL",
  "......wWhfHHGGGL",
  "......wWWfHGGGGL",
  ".....ywWWfgGGGRL",
  ".....pwWWfggGGGL",
  ".....pwWWWfffffL",
  "......wwWWWWWWL",
  ".......wwWWWWL",
];
const HAND = [37, 40];
const SUIT = {
  W: "#fafaf9",
  w: "#a8a29e",
  G: "#b45309",
  g: "#7c2d12",
  H: "#fde68a",
  p: "#78716c",
  y: () => (rand(6) ? "#fde047" : "#fbbf24"),
  h: "#ffffff",
  f: "#78716c",
  C: "#a8a29e",
  c: "#57534e",
  S: "#e7e5e4",
  v: "#18181b",
  o: "#3f3f46",
  T: "#27272a",
  t: "#18181b",
  K: "#d6a47c",
  X: "#3f3f46",
  k: "#a87452",
  J: "#2f3d2a",
  j: "#1f291c",
  R: () => FLAME[rand(2)],
  L: () => (rand(4) ? "#fdba74" : "#f97316"),
  M: () => (rand(4) ? "#9a3412" : "#c2410c"),
  N: () => (rand(4) ? "#fdba74" : "#d6a47c"),
  Q: () => (rand(4) ? "#7c2d12" : "#9a3412"),
};

// Tronco de costado. A la izquierda asoma el corte de la madera, arriba tiene un poco de musgo y el
// lado que mira al fuego se ilumina. Termina detrás de la canilla del viajero.
const LOG = [
  ".mmccccccchhhhh.",
  "eEbbbkkkbbbbbbbb",
  "eEbbbbbbbbkkkbbb",
  "eEkkkbbbbbbbbbbb",
  ".ebbbbbbbbbkkbb.",
  "..dddddddddddd..",
];
const BARK = {
  m: "#365314",
  c: "#7c2d12",
  h: () => (rand(4) ? "#9a3412" : "#c2410c"),
  e: "#854d0e",
  E: "#a16207",
  b: "#5c2e0e",
  k: "#431407",
  d: "#18181b",
};

function traveler() {
  sprite(LOG, BARK, 22, 46);
  sprite([...(nova ? HEAD_UP : TRAVELER.slice(0, 9)), ...TRAVELER.slice(9)], SUIT, 20, 23);
}

function fire() {
  // dos leños cruzados, de 2px de grosor
  line(52, 50, 65, 47, "#7c2d12");
  line(52, 51, 65, 48, "#7c2d12");
  line(52, 47, 65, 50, "#57534e");
  line(52, 48, 65, 51, "#57534e");
  // puntas cortadas, la madera clara a la vista
  px(52, 50, "#a16207", 1, 2);
  px(65, 47, "#a16207", 1, 2);
  px(52, 47, "#78716c", 1, 2);
  px(65, 50, "#78716c", 1, 2);
  // brasas entre los leños
  for (let x = 56; x < 63; x += 2) px(x + rand(2), 49, rand(3) ? "#ea580c" : "#fbbf24");
  flames.forEach((h, i) => {
    for (let j = 0; j < h; j++) {
      const core = j < 2 && i > 2 && i < 7;
      const color = j >= h - 2 ? FLAME[2] : j >= h * 0.45 ? FLAME[1] : core ? "#fef9c3" : FLAME[0];
      px(FIRE_X + i, 47 - j, color);
    }
  });
  for (const s of smoke) px(s.x, s.y, s.life > 20 ? "#57534e" : s.life > 10 ? "#3f3f46" : "#27272a");
  for (const s of sparks) px(s.x, s.y, s.life > 3 ? "#fbbf24" : "#f97316");
}

// Corchea de 3x4 que sube desde el viajero mientras suena la música.
const NOTE = [".xx", ".x.", "xx.", "xx."];

function musicNotes() {
  for (const n of notes) sprite(NOTE, { x: n.life > 20 ? "#e7e5e4" : n.life > 10 ? "#78716c" : "#3f3f46" }, n.x, n.y);
}

function marshmallow() {
  // cada 6 s lo da vuelta: baja 1px y muestra el lado de abajo, más tostado
  const turn = !still && frame % 60 < 6;
  const [x, y] = [MALLOW[0], MALLOW[1] + (turn ? 1 : 0)];
  line(HAND[0], HAND[1], x, y + 1, "#a16207");
  // la punta del palo, la que entra al fuego, está quemada
  const tip = x - 4;
  line(tip, Math.round(y + 1 - (4 * (y + 1 - HAND[1])) / (x - HAND[0])), x, y + 1, "#431407");
  const darker = TOAST[Math.min(toast + 1, TOAST.length - 1)];
  px(x, y, turn ? darker : TOAST[toast], 4, 3);
  // la base, más cerca del fuego, va un punto más tostada
  px(x, turn ? y : y + 2, turn ? TOAST[toast] : darker, 4, 1);
  if (charring > 15) {
    px(x + rand(4), y - 1 - rand(3), FLAME[rand(3)]);
    px(x + rand(4), y - 1 - rand(3), FLAME[rand(3)]);
  }
}

// Un pixel en el canvas del cielo, en coordenadas de la escena.
function skyPx(x, y, color, w = 1) {
  skyCtx.fillStyle = color;
  skyCtx.fillRect(x + SPILL, y - TOP, w, 1);
}

function drawHole(stage) {
  const p = progress();
  const fed = swallowAt(p) === 1;
  const colors = stage < 3 ? HOLE_STAGES[stage] : flaring(p) ? HOLE_FLARE : fed ? HOLE_FED : HOLE_STAGES[3];
  const [ox, oy] = [HOLE[0] - 12, HOLE[1] - 5];
  const paint = (c, [x, y], ch) => {
    let color = colors[ch];
    if (!color) return;
    if (typeof color === "function") color = color();
    if (c < 12 && "uUaA".includes(ch)) color = DOPPLER[color] ?? color;
    skyPx(ox + x, oy + y, color);
  };
  HOLE_SPRITE.forEach((row, r) => [...row].forEach((ch, c) => ch !== "." && paint(c, [c, r], ch)));
  [...DISK].forEach((ch, c) => paint(c, rot(c), ch));
  if (stage < 2) return;
  if (fed) {
    // disco más grueso y más largo
    for (const [c, r] of [[-1, 0], [25, 0], [2, -1], [3, -1], [21, 1], [22, 1]]) skyPx(ox + c, oy + rot(c)[1] + r, colors.a);
  }
  // el disco gira: grumos calientes cruzan por delante de izquierda a derecha y vuelven por el arco
  for (const offset of [0, 13]) {
    const front = (Math.floor(frame / 2) + offset) % 25;
    if (front < 8 || front > 16) skyPx(ox + front, oy + rot(front)[1], front < 12 ? "#fdba74" : "#f97316");
    const [bc, br] = BACK_RING[(Math.floor(frame / 3) + offset) % BACK_RING.length];
    skyPx(ox + bc, oy + br, "#c2410c");
  }
}

// Al final del loop el planeta pasa cerca del agujero negro y se lo traga. Primero se le rompe el anillo
// y los pedazos caen por delante; después la marea lo estira en una tira a lo largo de la espiral, que
// se calienta al acercarse al disco; lo que cruza el horizonte deja de verse. Va en el cielo grande
// porque la espiral se sale de la escena por la izquierda.
const PLANET_GRAYS = ["#94a3b8", "#64748b", "#475569", "#334155"];

function swallowed() {
  const swallow = swallowAt(progress());
  if (swallow === 0 || swallow === 1) return;
  // pedazos del anillo, adelantados en la espiral
  if (swallow < 0.5) {
    for (let k = 1; k <= 5; k++) {
      const [x, y, radius] = spiral(Math.min(1, swallow + k * 0.04));
      if (radius > 5 && hash(k * 3) > swallow) skyPx(x, y, k < 3 ? "#94a3b8" : "#64748b");
    }
  }
  if (swallow < 0.25) {
    const [cx, cy] = spiral(swallow);
    PLANET.forEach((row, r) =>
      [...row].forEach((ch, c) => ch !== "." && skyPx(cx - 3 + c, cy - 3 + r, ch === "a" ? "#64748b" : "#475569")),
    );
    // el anillo se va deshaciendo: cada vez le faltan más pixels
    for (let i = -7; i <= 7; i++) {
      if (hash(i + 20) > swallow * 4) skyPx(cx + i, cy - Math.round(i * 0.3), "#94a3b8");
    }
    return;
  }
  // tira estirada: de la cola (gris, fría) a la cabeza (naranja, caliente cerca del disco)
  const length = 0.05 + swallow * 0.15;
  for (let t = Math.max(0, swallow - length); t <= swallow; t += 0.004) {
    const [x, y, radius] = spiral(t);
    if (radius <= 5) continue;
    const along = (t - (swallow - length)) / length;
    const color = radius < 9 ? (rand(3) ? "#f97316" : "#fdba74") : PLANET_GRAYS[3 - Math.min(3, Math.floor(along * 4))];
    skyPx(x, y, color);
    // la cabeza todavía tiene cuerpo: dos pixels de alto
    if (along > 0.8 && swallow < 0.7) skyPx(x, y + 1, PLANET_GRAYS[1]);
  }
}

// Lo aprendido: una estrella fija por cada supernova vista, unidas por líneas tenues como una
// constelación que crece con cada vuelta. El camino sale siempre igual, así cada visita suma a la misma.
const LEARNED_MAX = 12;
const learnedStars = Array.from({ length: LEARNED_MAX }).reduce((path, _, i) => {
  const [x, y] = path.at(-1) ?? [46, -92];
  return [...path, i === 0 ? [x, y] : [x + 5 + Math.round(hash(i * 5) * 6), y + Math.round(hash(i * 9) * 12) - 6]];
}, []);

function skyLine([x0, y0], [x1, y1], color) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < n; i++) skyPx(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), color);
}

function constellation() {
  const shown = learnedStars.slice(0, Math.min(learned, LEARNED_MAX));
  shown.forEach((star, i) => i > 0 && skyLine(shown[i - 1], star, "#1d1a28"));
  for (const [x, y] of shown) skyPx(x, y, "#e7e5e4");
}

// Mismas coordenadas que la escena, corridas por el SPILL.
function starfield() {
  skyCtx.clearRect(0, 0, skyCanvas.width, skyCanvas.height);
  for (const m of milkyWay) skyPx(m.x, m.y, m.color, 2);
  const hole = holeStage(progress());
  for (const s of stars) {
    const color = !still && (frame + s.phase) % 80 < 4 ? "#a8a29e" : "#57534e";
    let [x, y] = [s.x, s.y];
    // lente gravitacional: cerca del agujero la estrella se corre hacia afuera y se estira en arco
    const [dx, dy] = [x - HOLE[0], y - HOLE[1]];
    const d = Math.hypot(dx, dy);
    // la lente se hace más fuerte con cada paso de entrada
    const push = hole && d > 0 && d < 16 ? Math.round(((3 * (1 - d / 16) + 1) * hole) / 3) : 0;
    if (push) {
      x += Math.round((dx / d) * push);
      y += Math.round((dy / d) * push);
      skyPx(x - Math.round(dy / d), y + Math.round(dx / d), "#3f3f46");
      skyPx(x + Math.round(dy / d), y - Math.round(dx / d), "#3f3f46");
    }
    skyPx(x, y, color);
  }
  if (hole) drawHole(hole);
  swallowed();
  constellation();
  if (blast) {
    // Onda de choque de la supernova. Va en el cielo grande, así los pinos y el suelo la tapan.
    const t = (performance.now() - blast.start) / 1000;
    const [bx, by] = blast.at;
    // destello del núcleo, que se apaga
    // color sólido que se achica: con transparencia sobre el cielo oscuro se veía gris
    const core = Math.max(0, Math.round(8 - t * 8));
    for (let dy = -core; dy <= core; dy++) {
      const w = Math.round(Math.sqrt(core * core - dy * dy));
      skyPx(bx - w, by + dy, t < 0.5 ? "#ffffff" : "#e0f2fe", w * 2 + 1);
    }
    // anillo de choque desparejo: con huecos y corrido un pixel acá y allá, no un círculo de compás
    const radius = t * 22;
    const steps = Math.round(radius * 7) + 8;
    for (let i = 0; i < steps; i++) {
      if (hash(i * 7 + 3) < 0.2) continue;
      const a = (i / steps) * Math.PI * 2;
      const d = radius + Math.round(hash(i * 13) * 2) - 1;
      skyPx(Math.round(bx + Math.cos(a) * d), Math.round(by + Math.sin(a) * d), t < 1 ? "#e0f2fe" : "#7dd3fc");
      if (hash(i * 5 + 1) < 0.5) skyPx(Math.round(bx + Math.cos(a) * (d - 2)), Math.round(by + Math.sin(a) * (d - 2)), "#7dd3fc");
    }
    // restos de la estrella que salen despedidos, cada uno a su velocidad
    for (let i = 0; i < 18; i++) {
      const a = hash(i * 11 + 5) * Math.PI * 2;
      const d = t * (10 + hash(i * 3 + 7) * 22);
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      skyPx(Math.round(bx + cos * d), Math.round(by + sin * d), i % 3 ? "#fdba74" : "#fef9c3");
      skyPx(Math.round(bx + cos * (d - 1.5)), Math.round(by + sin * (d - 1.5)), "#c2410c");
    }
  }
  if (!meteor) return;
  // cabeza clara y estela que se apaga hacia atrás
  ["#e7e5e4", "#a8a29e", "#78716c", "#57534e", "#3f3f46"].forEach((color, i) => {
    skyCtx.fillStyle = color;
    skyCtx.fillRect(meteor.x + i * 2, meteor.y - i, 2, 1);
  });
}

// Fase del loop en el fastfetch: parece un dato fijo, pero cuenta lo que pasa en el cielo.
const phase = document.querySelector(".phase");
const PHASES = [
  [0.08, "dawn"],
  [0.3, "yellow dwarf"],
  [0.45, "burning steady"],
  [0.6, "swelling"],
  [HOLE_FROM, "red giant"],
  [SWALLOW[0], "a shadow appears"],
  [SWALLOW[1], "a planet is falling"],
  [1.01, "unstable"],
];
// Cosas que pasan un momento (una estrella que muere, una fugaz) quedan escritas unos segundos, así
// da tiempo a leerlas aunque el evento dure menos.
let moment = null;
// Después de una supernova el loop arranca de nuevo: el primer tramo no es "dawn" sino un comienzo.
let reborn = false;

// El loop es de quien visita, no de la pestaña: se guarda en el navegador y al volver sigue donde
// estaba, con el tiempo que pasó afuera. Si afuera terminó uno o más loops, arranca uno nuevo.
// "learned" cuenta las supernovas que vio: cada una deja una estrella fija en su cielo.
const SAVE = "campfire-loop";
let learned = 0;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE) ?? "null");
    if (!saved) return;
    learned = saved.learned ?? 0;
    const time = saved.time + (Date.now() - saved.at);
    if (time >= LOOP_MS) reborn = true;
    loopTime = time % LOOP_MS;
  } catch {
    // modo privado o datos viejos: se arranca de cero
  }
}

function save() {
  try {
    localStorage.setItem(SAVE, JSON.stringify({ time: clock(), at: Date.now(), learned }));
  } catch {
    // sin almacenamiento el loop vive solo en esta pestaña
  }
}

if (!still) load();

function remember(text) {
  moment = { text, until: performance.now() + 4000 };
}

function readout() {
  const p = progress();
  if (moment && performance.now() > moment.until) moment = null;
  let text = PHASES.find(([until]) => p < until)[1];
  if (reborn && p < 0.08) text = "a new beginning";
  if (charring > 0) text = "something is burning";
  if (moment) text = moment.text;
  if (collapse) text = "collapsing";
  if (blast) text = "supernova";
  if (phase.textContent !== text) phase.textContent = text;
}

function draw() {
  readout();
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
  if (frame % 50 === 0) save();
  if (frame % 3 === 0) embers = kindle();
  if (frame % 2 === 0) {
    const top = stoked ? 5 : 3;
    flames.forEach((h, i) => (flames[i] = Math.min(FIRE_HEIGHTS[i] + top, Math.max(FIRE_HEIGHTS[i], h + rand(3) - 1))));
  }
  // cada tanto una ráfaga de viento de 3 s hacia un lado
  if (!gust && rand(300) === 0) gust = 30;
  if (gust && gust-- === 30) wind = rand(2) ? 1 : -1;
  if (!gust) wind = 0;
  if (rand(stoked ? 2 : 3) === 0) sparks.push({ x: FIRE_X + 2 + rand(6), y: 37, life: 8 + rand(10) });
  for (const s of sparks) {
    s.y -= 1 + rand(2);
    s.x += rand(3) - 1;
    s.life -= 1;
  }
  drift(sparks);
  if (rand(5) === 0) smoke.push({ x: FIRE_X + 3 + rand(4), y: 35, life: 30 });
  for (const s of smoke) {
    s.y -= rand(2);
    s.x += (rand(4) === 0 ? 1 : rand(6) === 0 ? -1 : 0) + (wind && rand(2) ? wind : 0);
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
  if (!nova && rand(400) === 0) {
    nova = { x: 8 + rand(80), y: 4 + rand(16 + SKY) - SKY, t: 0 };
    remember("a distant star dies");
  }
  if (nova && ++nova.t > 22) nova = null;

  // estrella fugaz cada 4 o 5 minutos: entra por arriba a la derecha y baja hacia la izquierda
  if (!meteor && rand(2700) === 0) {
    meteor = { x: 40 + rand(skyCanvas.width - 40), y: rand(20), life: 14 };
    remember("make a wish");
  }
  if (meteor) {
    meteor.x -= 4;
    meteor.y += 2;
    if (--meteor.life === 0) meteor = null;
  }

  for (const f of fireflies) {
    if (frame % 3) continue;
    f.x = Math.max(f.home[0] - 6, Math.min(f.home[0] + 6, f.x + rand(3) - 1));
    f.y = Math.max(f.home[1] - 4, Math.min(f.home[1] + 4, f.y + rand(3) - 1));
  }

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
  // mismo tiempo de lectura que la cmdline de editor.js
  hintTimer = setTimeout(() => (hint.textContent = hintText), Math.max(3000, 1500 + text.length * 60));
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
  // si salió dorado, festejo de chispas
  if (perfect && !still) for (let i = 0; i < 10; i++) sparks.push({ x: MALLOW[0] + rand(6) - 1, y: MALLOW[1] - rand(3), life: 6 + rand(8) });
  draw();
});

// Mouse o foco encima: se aviva el fuego, así se entiende que se puede tocar.
for (const [on, off] of [["pointerenter", "pointerleave"], ["focus", "blur"]]) {
  button.addEventListener(on, () => (stoked = true));
  button.addEventListener(off, () => (stoked = false));
}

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
document.addEventListener("visibilitychange", () => (document.hidden ? save() : unobserved()));
addEventListener("pagehide", save);

draw();
if (!still) setInterval(() => onScreen && !document.hidden && tick(), 100);

// Cada 22 minutos (de loop, con ":speed" pueden ser menos) el sol explota y todo vuelve a empezar, sin
// recargar: la música sigue. ":supernova" lo adelanta. editor.js escucha "loop" para devolver el
// cursor a su lugar. Solo la supernova que llega sola deja estrella: la de ":supernova" se adelantó.
let earned = false;

function supernova(natural) {
  if (collapse || document.body.classList.contains("supernova")) return;
  earned = natural;
  // Primero el sol colapsa (2 s), queda un punto medio segundo y después el destello.
  collapse = performance.now();
  say("it ends. what you learned stays.");
  setTimeout(explode, still ? 0 : 2500);
}

function explode() {
  const [x, y] = sunAt(progress());
  blast = { at: [x, Math.min(y, 44)], start: performance.now() };
  // el blanco de la pantalla nace del sol: su lugar en la ventana, para el degradé del CSS
  const rect = canvas.getBoundingClientRect();
  const k = rect.width / canvas.width;
  document.body.style.setProperty("--nova-x", `${rect.left + x * k}px`);
  document.body.style.setProperty("--nova-y", `${rect.top + (blast.at[1] + SKY) * k}px`);
  document.body.classList.add("supernova");
  setTimeout(() => {
    collapse = null;
    toast = 0;
    heat = 0;
    charring = 0;
    nova = null;
    meteor = null;
    blast = null;
    moment = null;
    reborn = true;
    if (earned) learned += 1;
    sparks.length = 0;
    smoke.length = 0;
    notes.length = 0;
    clock();
    loopTime = 0;
    save();
    draw();
    document.body.classList.remove("supernova");
    document.dispatchEvent(new Event("loop"));
  }, 3000);
}
document.addEventListener("supernova", () => supernova(false));
if (!still) setInterval(() => progress() >= 1 && supernova(true), 1000);

// ":speed 10" desde editor.js: el loop corre más rápido; el fuego y lo demás siguen a su ritmo.
document.addEventListener("speed", (event) => {
  clock();
  loopSpeed = event.detail;
  draw();
});
