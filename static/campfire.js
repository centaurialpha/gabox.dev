// El mundo de la home: una sola columna que sube del fuego al agujero negro. El canvas queda fijo y
// dibuja la parte que se ve; cada cosa va donde cae la .view de su parada en el HTML.
const tr = (en, es) => (document.documentElement.lang === "es" ? es : en);
const climbBox = document.querySelector(".climb");
const button = document.querySelector(".campfire");
const canvas = document.querySelector(".world");
const ctx = canvas.getContext("2d");
const stops = [...climbBox.querySelectorAll(".stop")];
const passButton = document.querySelector(".pass");
const patchBox = document.querySelector(".patches");
// Lugar de cada parada, en el orden del HTML.
const [FIRE, PHONES, SKIES, TREE, ORBIT, SUN, BOARD, HOLE] = stops.keys();

// Cada 22 minutos el sol explota y todo vuelve a empezar.
const LOOP_MS = 22 * 60 * 1000;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (n) => Math.floor(Math.random() * n);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Número entre 0 y 1 que depende solo de n: sirve para repartir cosas que no cambian en cada cuadro.
const hash = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};
// Matriz de Bayer 4x4: mezcla dos colores con un tramado, como en los juegos de 16 bits.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// La misma condición que home.css: texto arriba y dibujo abajo.
const narrow = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)");

// Medidas en pixels del dibujo. SCALE es cuántos pixels CSS mide cada uno.
let SCALE = 4;
let W = 320;
let H = 180;
// Cuánto se subió, y el tope.
let height = 0;
let top = 1;
// Altura del suelo sobre el borde de abajo, y lugar de la escena de la fogata.
let ground = 20;
let sceneX = 0;
// Centro de cada parada: { x, alt }.
let spots = [];
// Zonas con texto, en pixels del dibujo con height = 0: ahí no van estrellas.
let quiet = [];
// Fila de parches: centro del primero, separación y radio.
let patchRow = { x: 0, alt: 0, step: 0, r: 0 };
// El menú está fijo: su zona no se mueve con el scroll.
let menu = { x0: 0, x1: 0, y1: 0 };

let frame = 0;
let toast = 0;
let heat = 0;
let charring = 0;
let collapse = null;
let falling = null;
// mouse o foco encima de la fogata: la llama sube y salen más chispas
let stoked = false;
// golpe de la música, de 0 a 1
let beat = 0;
let meteor = null;

const TOAST = ["#fafaf9", "#fef9c3", "#fbbf24", "#d97706", "#9a3412", "#18181b"];
const FLAME = ["#fde047", "#f97316", "#dc2626"];
// La escena de la fogata mide 128 de ancho y el suelo está en la fila 52.
const GROUND = 52;
const FIRE_X = 54;
const FIRE_HEIGHTS = [2, 4, 6, 7, 8, 8, 7, 6, 4, 2];
// Esquina superior izquierda del malvavisco: justo afuera de la llama, así no se confunde con el centro
// amarillo del fuego.
const MALLOW = [50, 43];
// Matas de pasto, cada una con su forma. Apoyan sobre el suelo.
const TUFTS = [
  ["x..", "x.x", "xxx"],
  [".x", "xx"],
  ["..x.", "x.x.", "xxxx"],
  ["x", "x", "xx"],
];
const flames = FIRE_HEIGHTS.map((h) => h + 2);
const sparks = [];
const notes = [];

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

// Cuánto va del ciclo de 22 minutos, de 0 a 1.
const progress = () => (still ? 0.2 : Math.min(clock() / LOOP_MS, 1));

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

// Letra de 3x5: cada dígito octal es una fila de tres pixels.
const FONT = {
  A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755", I: "72227",
  J: "11152", K: "55655", L: "44447", M: "77555", N: "65555", O: "25552", P: "65644", Q: "25563", R: "65655",
  S: "34216", T: "72222", U: "55557", V: "55552", W: "55775", X: "55255", Y: "55222", Z: "71247",
  0: "75557", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "74757", 7: "71222", 8: "75757", 9: "75717",
  ".": "00002", ":": "02020", "-": "00700", ">": "42124", "(": "24442", ")": "21112", "%": "51245",
  "{": "32623", "}": "62326", "[": "64446", "]": "31113", ",": "00024", ";": "02024", "=": "07070", "+": "02720",
  "*": "05250", "/": "11244", "<": "12421", '"': "55000", "'": "22000", "`": "42000", "!": "22202", "?": "61202",
  "&": "25253", "|": "22222", "_": "00007", $: "36236", "~": "03600",
};

function write(text, x, y, color) {
  [...text].forEach((ch, i) => {
    [...(FONT[ch] ?? "")].forEach((bits, r) => {
      for (let c = 0; c < 3; c++) if (Number(bits) & (4 >> c)) px(x + i * 4 + c, y + r, color);
    });
  });
}

// De altitud en el mundo a fila en pantalla.
const rowOf = (alt) => Math.round(H - alt + height);
const visible = (y, margin) => y > -margin && y < H + margin;

// Cielo: última luz ocre sobre el bosque, petróleo de noche y negro arriba. En bandas con tramado.
// [altura de 0 a 1, rojo, verde, azul]
const SKY = [
  [0, 201, 138, 75],
  [0.024, 184, 116, 67],
  [0.038, 138, 90, 67],
  [0.052, 84, 72, 74],
  [0.068, 44, 63, 69],
  [0.1, 27, 54, 62],
  [0.2, 19, 46, 56],
  [0.32, 15, 36, 48],
  [0.45, 10, 22, 32],
  [0.6, 8, 13, 20],
  [0.75, 18, 13, 16],
  [0.88, 11, 6, 7],
  [1, 2, 2, 2],
];
const BANDS = 160;
let skyImage;

function skyColor(f, p) {
  const i = Math.max(1, SKY.findIndex(([at]) => at >= f));
  const [a, b] = [SKY[i - 1], SKY[i]];
  const t = (f - a[0]) / (b[0] - a[0]);
  const [r, g, bl] = [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * t);
  // el final del loop se anticipa: todo el cielo se pone rojizo
  const red = p * p;
  return (255 << 24) | (Math.round(bl * (1 - red * 0.55)) << 16) | (Math.round(g * (1 - red * 0.35)) << 8) | Math.round(r + red * 46);
}

function sky(p) {
  const bands = Array.from({ length: BANDS + 2 }, (_, i) => skyColor(Math.min(1, i / BANDS), p));
  const pixels = new Uint32Array(skyImage.data.buffer);
  for (let y = 0; y < H; y++) {
    const v = clamp((H - y + height) / (H + top), 0, 1) * BANDS;
    const band = Math.floor(v);
    for (let x = 0; x < W; x++) pixels[y * W + x] = bands[v - band > bayer(x, y + height * 3) ? band + 1 : band];
  }
  ctx.putImageData(skyImage, 0, 0);
}

const inText = (x, y) =>
  (y < menu.y1 && x > menu.x0 && x < menu.x1) || quiet.some((q) => x > q.x0 && x < q.x1 && y - height > q.y0 && y - height < q.y1);

// Dos capas de estrellas que suben más lento que el resto: dan profundidad. Cuanto más alto, más hay.
const STAR_TILE = 420;
const STARS = Array.from({ length: 420 }, (_, i) => ({
  x: hash(i * 3 + 1),
  y: hash(i * 7 + 2) * STAR_TILE,
  near: i % 3 === 0,
  color: ["#57534e", "#6b7280", "#8f8984", "#a8c5c0", "#fed7aa"][Math.floor(hash(i * 11) ** 1.6 * 5)],
  phase: Math.floor(hash(i * 5) * 90),
}));
// Vía láctea: nubes de polvo en diagonal, en la mitad de arriba del recorrido.
const DUST = Array.from({ length: 2600 }, (_, i) => {
  const t = hash(i * 2 + 9);
  const spread = hash(i * 3 + 4) + hash(i * 5 + 6) + hash(i * 7 + 8) - 1.5;
  return { t, x: 0.5 + 0.42 * Math.sin(t * 7) + spread * 0.42, color: ["#2b2420", "#1f2a30", "#33281f", "#1c2830"][i & 3] };
});

function stars() {
  for (const d of DUST) {
    const y = rowOf(H + top * (0.42 + d.t * 0.5));
    if (y >= 0 && y < H) px(Math.round(d.x * W), y, d.color, 1 + (d.t * 97 & 1));
  }
  const density = 0.22 + 0.78 * Math.min(1, height / (top * 0.5));
  STARS.forEach((s, i) => {
    if (i / STARS.length > density) return;
    const x = Math.floor(s.x * W);
    const y = Math.floor((s.y + height * (s.near ? 0.45 : 0.2)) % STAR_TILE);
    if (y >= H || inText(x, y)) return;
    const twinkle = !still && (frame + s.phase) % 90 < 5;
    px(x, y, twinkle ? "#fafaf9" : s.color);
    if (!s.near || i % 4) return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + dx, y + dy, "#3a4a50");
  });
  if (!meteor) return;
  ["#fafaf9", "#a8a29e", "#78716c", "#57534e", "#3f3f46"].forEach((color, i) => px(meteor.x + i * 2, meteor.y - i, color, 2));
}

// Lo aprendido: una estrella fija sobre la fogata por cada loop terminado, unidas como una constelación.
const LEARNED_MAX = 12;

function constellation() {
  // en angosto el texto está encima de la fogata: va en el hueco que queda entre los dos
  const low = narrow.matches ? Math.min(ground + 92, H - Math.ceil(quiet[FIRE].y1) - 20) : ground + 92;
  const shown = Array.from({ length: Math.min(learned, LEARNED_MAX) }, (_, i) => [
    sceneX + 34 + i * 6,
    rowOf(low + Math.round(hash(i * 9 + 2) * 16)),
  ]);
  shown.forEach((s, i) => i && line(...shown[i - 1], ...s, "#5a6a68"));
  for (const [x, y] of shown) px(x, y, "#fef9c3", 2, 2);
}

// Bola con volumen: luz arriba a la izquierda y tramado entre tonos. ramp va de sombra a luz; pick
// cambia los tonos de una zona.
function ball(cx, cy, r, ramp, pick) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = (dx * dx + dy * dy) / ((r + 0.4) * (r + 0.4));
      if (d2 > 1) continue;
      const light = (-0.55 * dx - 0.5 * dy) / r + 0.65 * Math.sqrt(1 - d2);
      const v = clamp(light, 0, 0.999) * (ramp.length - 1) + bayer(cx + dx, cy + dy) * 0.9;
      const tones = pick(dx, dy) ?? ramp;
      px(cx + dx, cy + dy, tones[Math.min(tones.length - 1, Math.floor(v))]);
    }
  }
}

// Todo lo que está quieto sobre el suelo se dibuja una vez en otro canvas.
const land = document.createElement("canvas");
let landTop = 0;

// Pino en escalones. Cada uno sale distinto: ramas más o menos separadas, más gordo o más flaco y
// bordes que se corren un pixel de cada lado, así ninguno es copia de otro. Se calcula una sola vez:
// si se sorteara en cada cuadro, los bordes temblarían.
function pine(cx, top, h, tier, colors, rim, light) {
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
    if (rim && Math.abs(cx - light) < 70 && i > h / 3 && rand(3)) {
      rows.push([cx < light ? cx + right : cx - left, top + i, 1, rim]);
    }
  }
  return rows;
}

function buildLand() {
  landTop = ground + 60;
  land.width = W;
  land.height = landTop;
  const g = land.getContext("2d");
  const put = (x, y, color, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const floor = landTop - ground;
  // montañas, dos capas
  for (let x = 0; x < W; x++) {
    const far = Math.round(26 + 11 * Math.sin(x / 31 + 1) + 6 * Math.sin(x / 13) + 2 * Math.sin(x / 4.1));
    const near = Math.round(13 + 6 * Math.sin(x / 23 + 4) + 3 * Math.sin(x / 8.3));
    put(x, floor - far, "#4a4243", 1, far);
    put(x, floor - near, "#2b2f32", 1, near);
  }
  // bosque: más lejos, más chico y más oscuro. Se abre donde está la fogata.
  const fire = sceneX + FIRE_X + 5;
  const rows = [];
  // en celular acostado el texto baja hasta el bosque: los pinos de ese lado quedan más bajos que él
  const room = Math.max(8, Math.floor(H - quiet[FIRE].y1) - ground - 1);
  const under = (x, h) => (!narrow.matches && x < quiet[FIRE].x1 + 6 ? Math.min(h, room) : h);
  for (let x = -4; x < W + 6; x += 6 + rand(5)) rows.push(...pine(x, floor - under(x, 11 + rand(8)), 19, 4, ["#14161c", "#161920"]));
  for (let x = -2; x < W + 6; x += 9 + rand(9)) {
    const h = under(x, 18 + rand(9));
    rows.push(...pine(x, floor - h, h, 5, ["#171d1d", "#1a231f"], "#4a2a1c", fire));
  }
  for (let x = 2; x < W + 8; x += 17 + rand(16)) {
    if (Math.abs(x - fire + 8) < 52) continue;
    const h = under(x, 30 + rand(14));
    rows.push(...pine(x, floor - h, h - 3, 8, ["#1c2b22", "#1a2720"], "#3d2a1e", fire));
    rows.push([x - 1, floor - 3, 3, "#27211f"]);
  }
  // la luz del fuego se ve en lo que toca: los pinos cercanos se entibian por escalones, no el aire
  const warm = { "#14161c": ["#221c1a", "#33231a"], "#161920": ["#241e1b", "#36251b"], "#171d1d": ["#2a221a", "#432b1b"], "#1a231f": ["#2d251b", "#472e1c"] };
  for (const [x, y, w, color] of rows) {
    for (let i = x; i < x + w; i++) {
      const d = Math.hypot(i - fire, (y - floor + 6) * 1.5);
      put(i, y, (d < 24 ? warm[color]?.[1] : d < 42 ? warm[color]?.[0] : null) ?? color);
    }
  }
  // suelo con lomitas; bajo la fogata es liso
  for (let x = 0; x < W; x++) {
    const flat = Math.abs(x - fire + 12) < 40;
    const mound = flat ? 0 : Math.max(0, Math.round(1.4 * Math.sin(x / 9) + 0.9 * Math.sin(x / 4.3 + 2) - 0.6));
    put(x, floor - mound, "#2b2628", 1, mound + 1);
    put(x, floor + 1, "#1e1a1d", 1, 2);
    put(x, floor + 3, "#161316", 1, ground);
    if (rand(14) === 0) put(x, floor + 3 + rand(3), "#2b2628", 1 + rand(3));
  }
  for (let x = 3; x < W; x += 13 + rand(22)) {
    if (Math.abs(x - fire + 12) < 34) continue;
    const tuft = TUFTS[rand(TUFTS.length)];
    tuft.forEach((row, r) => [...row].forEach((ch, c) => ch === "x" && put(x + c, floor - tuft.length + r, "#365314")));
  }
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
// Mismo casco mirando para arriba: el visor sube una fila. Se usa apenas quien visita empieza a subir.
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
  // cuando el sol se pone rojo, cada tanto levanta la vista
  const uneasy = !still && progress() > 0.7 && frame % 120 < 50;
  sprite([...(height > 12 || uneasy ? HEAD_UP : TRAVELER.slice(0, 9)), ...TRAVELER.slice(9)], SUIT, 20, 23);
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
  for (const s of sparks) px(s.x, s.y, s.life > 3 ? "#fbbf24" : "#f97316");
}

// Corchea de 3x4 que sube desde el viajero mientras suena la música.
const NOTE = [".xx", ".x.", "xx.", "xx."];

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

// Halo con tramado para las luces: satélite y sol.
function glow(cx, cy, r, color, strength) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy) / r;
      if (d < 1 && (1 - d) * strength > bayer(cx + dx, cy + dy)) ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
}

// El humo se deshace apenas pasa los pinos; las chispas son el hilo que se sigue al subir.
function plume() {
  const x0 = sceneX + FIRE_X + 5;
  const reach = Math.min(95, H * 0.5);
  for (let i = 0; i < 60; i++) {
    const t = (hash(i) + frame * 0.006) % 1;
    const y = rowOf(ground + 16 + t * reach);
    if (!visible(y, 4) || hash(i * 3) < t) continue;
    const x = Math.round(x0 + Math.sin(t * 5 + frame * 0.01) * t * 6 + (hash(i * 5) - 0.5) * (3 + t * 9));
    if (inText(x, y)) continue;
    const size = 1 + Math.floor(t * 1.5 + hash(i * 7));
    px(x, y, t < 0.3 ? "#79706a" : t < 0.65 ? "#5f5d5a" : "#46504f", size, Math.max(1, size - 1));
  }
  // algunas chispas no se apagan: siguen hasta ser estrellas
  for (let i = 0; i < 34; i++) {
    const t = (hash(i * 13) + frame * 0.0021) % 1;
    const y = rowOf(ground + 12 + t * H * 3.4);
    if (!visible(y, 2)) continue;
    const x = Math.round(x0 + Math.sin(t * 13 + i) * (3 + t * 40));
    if (!inText(x, y)) px(x, y, t < 0.3 ? "#f97316" : t < 0.65 ? "#fbbf24" : "#fef9c3");
  }
}

// Los dos Sony Ericsson: el T290 y el K790 con la cámara abierta.
function phones() {
  const { x, alt } = spots[PHONES];
  const y = rowOf(alt);
  if (!visible(y, 50)) return;
  const float = (phase) => (still ? 0 : Math.round(Math.sin(frame / 18 + phase) * 2));
  t290(x - 33, y - 22 + float(2));
  k790(x + 4, y - 34 + float(0));
}

function body(x, y, w, h, color, light, dark) {
  px(x + 2, y, color, w - 4, h);
  px(x + 1, y + 1, color, w - 2, h - 2);
  px(x, y + 3, color, w, h - 6);
  px(x, y + 3, light, 1, h - 6);
  px(x + 3, y, light, w - 6);
  px(x + w - 1, y + 3, dark, 1, h - 6);
  px(x + 3, y + h - 1, dark, w - 6);
}

// Logo: la bolita verde.
function orb(x, y) {
  px(x, y, "#65a30d", 2, 2);
  px(x, y, "#d9f99d");
}

function t290(x, y) {
  body(x, y, 25, 56, "#8fa3b0", "#d5dfe4", "#52636e");
  orb(x + 12, y + 3);
  px(x + 3, y + 6, "#3c4a53", 19, 19);
  px(x + 5, y + 8, "#a9c7d6", 15, 15);
  px(x + 5, y + 8, "#2b5c8a", 15, 3);
  for (let i = 0; i < 9; i++) {
    const on = !still && Math.floor(frame / 9) % 9 === i;
    px(x + 6 + (i % 3) * 5, y + 12 + Math.floor(i / 3) * 4, on ? "#f97316" : "#5b8299", 3, 2);
  }
  // botón de navegación entre las dos teclas de función
  px(x + 9, y + 28, "#d5dfe4", 7, 6);
  px(x + 11, y + 30, "#6d808c", 3, 2);
  px(x + 3, y + 29, "#d5dfe4", 4, 2);
  px(x + 18, y + 29, "#d5dfe4", 4, 2);
  keypad(x + 3, y + 37, "#d5dfe4", "#6d808c");
}

// Doce teclas; las de los costados bajan un pixel, en arco.
function keypad(x, y, color, shade) {
  for (let i = 0; i < 12; i++) {
    const kx = x + (i % 3) * 7;
    const ky = y + Math.floor(i / 3) * 4 + (i % 3 === 1 ? 1 : 0);
    px(kx, ky, color, 5, 2);
    px(kx + 1, ky + 2, shade, 3);
  }
}

function k790(x, y) {
  body(x, y, 29, 66, "#24272b", "#6b737a", "#0f1113");
  px(x + 11, y + 2, "#6b737a", 7);
  px(x + 2, y + 5, "#0b0c0e", 25, 29);
  viewfinder(x + 3, y + 6);
  orb(x + 14, y + 35);
  // joystick, con dos teclas de cada lado
  px(x + 12, y + 39, "#aab2b8", 6, 6);
  px(x + 14, y + 41, "#3a3f45", 2, 2);
  for (const dx of [4, 20]) {
    px(x + dx, y + 39, "#8b949b", 5, 2);
    px(x + dx, y + 43, "#8b949b", 5, 2);
  }
  keypad(x + 5, y + 48, "#c3cacf", "#565d64");
}

// La cámara apunta a la fogata: con el driver original y con el modificado.
function viewfinder(x, y) {
  const w = 23;
  const t = still ? 60 : frame % 110;
  const modded = t >= 45;
  const tones = modded ? ["#1b363e", "#54484a", "#b87443", "#1c2b22"] : ["#39464a", "#55575a", "#7a7470", "#2c3331"];
  px(x, y, tones[0], w, 10);
  px(x, y + 10, tones[1], w, 4);
  px(x, y + 14, tones[2], w, 6);
  for (let i = 0; i < w; i++) {
    const tall = 3 + Math.round(2 * Math.abs(Math.sin(i * 0.6)) + Math.sin(i * 0.25));
    px(x + i, y + 22 - tall, tones[3], 1, tall + 5);
  }
  px(x + 10, y + 22, modded ? "#dc2626" : "#8a6a58", 4, 3);
  px(x + 11, y + 20, modded ? "#f97316" : "#a08c74", 2, 4);
  px(x + 11, y + 23, modded ? "#fde047" : "#c0b69a", 2);
  // con el driver original, la foto sale con ruido
  if (!modded) for (let i = 0; i < 26; i++) px(x + rand(w), y + rand(27), i % 2 ? "#6f7675" : "#2f3536");
  for (const [dx, dy, sx, sy] of [[5, 6, 1, 1], [18, 6, -1, 1], [5, 21, 1, -1], [18, 21, -1, -1]]) {
    px(x + dx - (sx < 0 ? 2 : 0), y + dy, "#fafaf9", 3);
    px(x + dx, y + dy - (sy < 0 ? 2 : 0), "#fafaf9", 1, 3);
  }
  // disparo
  if (t === 45 || t === 100) px(x, y, "#fafaf9", w, 27);
}

// pireal: la consulta se lee de izquierda a derecha y cada pieza cae en su lugar del árbol, que queda
// en el cielo como una constelación. [texto, x, y, padre, columna y fila en la consulta]
const QUERY = ["PROJECT NAME (", "SELECT AGE > 30 (PEOPLE))"];
const NODES = [
  ["PROJECT", 0, 0, null, 0, 0],
  ["NAME", -36, 22, 0, 8, 0],
  ["SELECT", 16, 20, 0, 0, 1],
  [">", -6, 44, 2, 11, 1],
  ["AGE", -26, 66, 3, 7, 1],
  ["30", 8, 68, 3, 13, 1],
  ["PEOPLE", 30, 46, 2, 17, 1],
];
const READ = 9;

function tree() {
  const { x, alt } = spots[TREE];
  const y = rowOf(alt);
  if (!visible(y, 70)) return;
  const t = still ? 999 : frame % 190;
  const parsed = Math.min(NODES.length, Math.floor(t / READ));
  // orden de lectura: el operador se lee después de su primer término
  const order = [0, 1, 2, 4, 3, 5, 6];
  const lit = new Set(order.slice(0, parsed));
  const [qx, qy] = [x - 50, y - 60];
  QUERY.forEach((text, i) => write(text, qx, qy + i * 8, "#6f8286"));
  for (const i of lit) write(NODES[i][0], qx + NODES[i][4] * 4, qy + NODES[i][5] * 8, "#fdba74");
  if (parsed < NODES.length) {
    const [text, , , , col, row] = NODES[order[parsed]];
    px(qx + col * 4 - 1, qy + row * 8 - 1, "#f97316", text.length * 4 + 1, 7);
    write(text, qx + col * 4, qy + row * 8, "#121212");
  }
  const place = ([, dx, dy]) => [x + dx, y - 30 + dy];
  for (const i of lit) {
    const parent = NODES[i][3];
    if (parent !== null && lit.has(parent)) line(...place(NODES[parent]), ...place(NODES[i]), "#4a666b");
  }
  for (const i of lit) {
    const [nx, ny] = place(NODES[i]);
    const text = NODES[i][0];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) px(nx + dx, ny + dy, "#8fb3b0");
    px(nx - 1, ny - 1, "#fef9c3", 3, 3);
    write(text, nx + 6, ny - 2, "#cfd8d6");
  }
}

// Nubes en pixels: lomos redondos y panza plana.
const CLOUDS = Array.from({ length: 11 }, (_, i) => ({
  at: hash(i * 3 + 2),
  x: hash(i * 7 + 5),
  w: 34 + Math.floor(hash(i * 11) * 46),
  speed: 0.02 + hash(i * 5) * 0.05,
  seed: i,
})).map((c) => {
  // cada lomo es medio círculo; el del medio, más grande
  const lobes = [0.16, 0.36, 0.58, 0.82].map((at, k) => ({
    at: at * c.w,
    r: c.w * ([0.12, 0.19, 0.22, 0.14][k] + hash(c.seed * 17 + k) * 0.05),
  }));
  const tops = Array.from({ length: c.w }, (_, i) =>
    Math.round(Math.max(2, ...lobes.map((l) => Math.sqrt(Math.max(0, l.r ** 2 - (i - l.at) ** 2))))),
  );
  return { ...c, tops };
});

function clouds() {
  const from = spots[PHONES].alt + 62;
  const to = spots[SKIES].alt + 44;
  for (const c of CLOUDS) {
    const y = rowOf(from + c.at * (to - from));
    if (!visible(y, 24)) continue;
    const span = W + c.w * 2;
    const x0 = Math.round((c.x * span + frame * c.speed) % span) - c.w;
    for (let i = 0; i < c.w; i++) {
      const h = c.tops[i];
      px(x0 + i, y - h, "#3f6068", 1, 2);
      px(x0 + i, y - h + 2, "#2b4750", 1, Math.max(0, h - 2));
      px(x0 + i, y, "#223a43", 1, 1 + (i + c.seed) % 2);
    }
  }
}

// El logo de ninja-ide pasado a pixels. Flota y cada tanto parpadea.
const NINJA = new Image();
NINJA.src = "/ninja-ide.png";
const NINJA_SIZE = 60;

function ninja() {
  const { x, alt } = spots[SKIES];
  const y = rowOf(alt + (still ? 0 : Math.sin(frame / 14) * 3)) - NINJA_SIZE / 2;
  if (!visible(y, NINJA_SIZE)) return;
  const x0 = x - NINJA_SIZE / 2;
  ctx.drawImage(NINJA, x0, y);
  if (still || frame % 52 > 1) return;
  px(x0 + 23, y + 8, "#e3262e", 3, 4);
  px(x0 + 34, y + 45, "#e3262e", 4, 3);
}

// Borde de la atmósfera, visto de canto: abajo queda el aire, arriba el espacio.
function airglow() {
  const base = spots[ORBIT].alt - Math.min(68, H * 0.33);
  if (!visible(rowOf(base), 60)) return;
  const tones = ["#d9f99d", "#5eead4", "#2f8f8a", "#24607a", "#23457a", "#1f3468"];
  for (let x = 0; x < W; x++) {
    const curve = ((x - W / 2) / W) ** 2 * 34;
    const y = rowOf(base - curve);
    tones.forEach((color, i) => {
      for (let k = i * 3; k < i * 3 + 3; k++) if (i < 2 ? k === i * 3 : bayer(x, y + k) > k * 0.045) px(x, y + k, color);
    });
  }
}

// El satélite se dibuja una vez, nivelado; en cada cuadro se inclina corriendo sus columnas.
const craft = document.createElement("canvas");
craft.width = 78;
craft.height = 46;

function buildCraft() {
  const g = craft.getContext("2d");
  const put = (x, y, color, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(39 + x, 23 + y, w, h);
  };
  put(-34, 0, "#a8a29e", 68);
  for (const x0 of [-38, 13]) {
    put(x0, -8, "#c7d2fe", 26, 17);
    for (let i = 0; i < 8; i++) put(x0 + 1 + (i >> 1) * 6 + (i >> 2), -7 + (i % 2) * 8, ((i >> 1) + i) % 2 ? "#1d4ed8" : "#1e40af", 5, 7);
  }
  // cuerpo con manta térmica dorada
  for (let dy = -11; dy < 11; dy++) {
    for (let dx = -9; dx < 9; dx++) {
      const v = 0.75 - dx / 24 - dy / 40 + (hash(dx * 5 + dy * 13) - 0.5) * 0.5;
      put(dx, dy, v > 0.95 ? "#fde68a" : v > 0.65 ? "#f59e0b" : v > 0.4 ? "#b45309" : "#7c2d12");
    }
  }
  put(-9, -3, "#e7e5e4", 18, 5);
  // cámara apuntando a la Tierra
  put(-5, 11, "#a8a29e", 10, 3);
  put(-4, 14, "#44403c", 8, 4);
  put(-2, 17, "#5eead4", 4);
  // star tracker: un tubo que mira para el otro lado
  put(-4, -16, "#57534e", 8, 5);
  put(-5, -18, "#a8a29e", 10, 2);
  put(-3, -18, "#0b0c0e", 6);
}
buildCraft();

// Estrellas que reconoce el star tracker, desde el centro del satélite.
const PATTERN = [[-40, -46], [-22, -62], [-3, -48], [17, -64], [36, -45]];

function satellite() {
  const { x: cx, alt } = spots[ORBIT];
  const cy = rowOf(alt - 16);
  if (!visible(cy, 80)) return;
  // busca, reconoce las cinco y recién ahí queda nivelado
  const t = still ? 100 : frame % 170;
  const found = Math.min(PATTERN.length, Math.floor(t / 11));
  const locked = found === PATTERN.length;
  const lost = Math.max(0, 1 - t / 62);
  const tilt = locked ? 0 : lost * (0.3 + 0.12 * Math.sin(t / 5));
  if (!locked) {
    for (const [dx, dy] of PATTERN.slice(found, found + 1)) line(cx, cy - 19, cx + dx, cy + dy, "#2a5a5a");
  }
  if (locked) PATTERN.forEach((s, i) => i && line(cx + PATTERN[i - 1][0], cy + PATTERN[i - 1][1], cx + s[0], cy + s[1], "#2f8f8a"));
  PATTERN.forEach(([dx, dy], i) => {
    px(cx + dx - 1, cy + dy, "#fef9c3", 3);
    px(cx + dx, cy + dy - 1, "#fef9c3", 1, 3);
    if (i >= found) return;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      px(cx + dx + sx * 4 - (sx > 0 ? 1 : 0), cy + dy + sy * 4, "#5eead4", 2);
      px(cx + dx + sx * 4, cy + dy + sy * 4 - (sy > 0 ? 1 : 0), "#5eead4", 1, 2);
    }
  });
  if (locked) write("LOCKED", cx - 11, cy - 36, "#5eead4");
  for (let i = 0; i < craft.width; i++) ctx.drawImage(craft, i, 0, 1, 46, cx - 39 + i, cy - 23 + Math.round((i - 39) * tilt), 1, 46);
}

// El mismo satélite visto desde el fuego: cruza el cielo entre el menú y el nombre. Tocarlo sube hasta
// su parada.
const PASS_EVERY = 420;
const PASS_FRAMES = 230;
const PASS = ["bb.www.bb", "bbwwgwwbb", "bb.www.bb"];
let passY = 0;

function pass() {
  const t = still ? 0.72 : ((frame + PASS_EVERY - 30) % PASS_EVERY) / PASS_FRAMES;
  passButton.hidden = t >= 1;
  if (t >= 1) return;
  const x = Math.round(t * (W + 24)) - 12;
  const y = passY - Math.round(Math.sin(t * Math.PI) * 4);
  passButton.style.left = `${x * SCALE - 24}px`;
  passButton.style.top = `${stops[FIRE].offsetTop + y * SCALE - 24}px`;
  const glint = !still && frame % 14 < 3;
  sprite(PASS, { b: glint ? "#dbeafe" : "#5b8fd6", w: "#e7e5e4", g: "#f59e0b" }, x - 4, y - 1 + height);
  if (glint) for (const [dx, dy] of [[0, -3], [0, 3], [0, -2], [0, 2]]) px(x + dx, y + dy + height, "#fef9c3");
}

// Parches de las misiones, dibujados a partir de los bordados de verdad.
const PATCHES = [
  // ÑuSat 6: globo con órbitas y el satélite marrón
  (dx, dy) => {
    if (dx > 0.05 && dx < 0.5 && dy > -0.55 && dy < -0.1) return (dx * 9 + dy * 9) & 1 ? "#6b3f2a" : "#9a6240";
    const d = Math.hypot(dx, dy);
    if (d > 0.74) return Math.abs(Math.sin(Math.atan2(dy, dx) * 5)) > 0.93 && d < 0.95 ? "#d6b25e" : null;
    if (d > 0.64) return "#3b78b8";
    if (Math.hypot(dx + 0.15, dy - 0.3) < 0.24) return "#2f6fb0";
    return [[-0.3, -0.3], [0.3, 0.3], [-0.42, 0.2]].some(([x, y]) => Math.abs(Math.hypot(dx - x, dy - y) - 0.2) < 0.05) ? "#a9b4c4" : null;
  },
  // ÑuSat 9-18: cohete en diagonal sobre la Tierra
  (dx, dy) => {
    const along = dx * 0.96 - dy * 0.28;
    const across = dx * 0.28 + dy * 0.96;
    if (Math.abs(across) < 0.11 && Math.abs(along) < 0.72) return along > 0.5 ? "#c0504d" : along < -0.55 ? "#f59e0b" : "#ece9e2";
    if (Math.hypot(dx, dy) > 0.78) return null;
    if (dy > 0.28) return dy > 0.42 && dy < 0.54 && Math.round(dx * 12) % 3 === 0 ? "#f5f5f4" : "#8b2f3c";
    return Math.sin(dx * 6 + 1) + Math.sin(dy * 7) > 0.5 ? "#3f8f4f" : "#27508f";
  },
  // ÑuSat 19-22: estrella naranja de cuatro puntas
  (dx, dy) => {
    if (Math.sqrt(Math.abs(dx)) + Math.sqrt(Math.abs(dy)) < 0.84) return "#e07b39";
    if (Math.hypot(dx, dy) > 0.8) return null;
    return hash(Math.round(dx * 13) * 7 + Math.round(dy * 13) * 31) > 0.9 ? "#e7e5e4" : dx < 0 ? "#1f3f8f" : "#182a5c";
  },
  // ÑuSat 23-27: pentágono con el globo abajo
  (dx, dy) => {
    const globe = Math.hypot(dx, dy - 0.6);
    if (globe < 0.42) return Math.abs(globe - 0.25) < 0.05 ? "#a9b4c4" : "#0d1120";
    if (globe < 0.52) return "#3b78b8";
    return Math.abs(dy + 0.12) < 0.06 && Math.abs(dx) < 0.45 && Math.round(dx * 12) % 3 === 0 ? "#f5f5f4" : null;
  },
  // ÑuSat 28-31: tres franjas y el globo cuadriculado
  (dx, dy) => {
    const globe = Math.hypot(dx, dy - 0.75);
    if (globe < 0.68 && dy < 0.75) return Math.abs(globe - 0.62) < 0.06 || Math.abs(dx) < 0.05 || Math.abs(dy - 0.45) < 0.05 ? "#a9b4c4" : "#141a2e";
    if (Math.hypot(dx, dy) > 0.8) return null;
    if ([[-0.45, -0.1], [0.02, -0.25], [0.48, -0.2]].some(([x, y]) => Math.abs(dx - x) < 0.12 && Math.abs(dy - y) < 0.16)) return "#ece9e2";
    return dx < -0.25 ? "#1f5f8f" : dx < 0.25 ? "#2f8f7a" : "#4f9f4a";
  },
];

function patches() {
  const { r, step } = patchRow;
  const cy = rowOf(patchRow.alt);
  if (!visible(cy, r)) return;
  PATCHES.forEach((paint, i) => {
    const cx = Math.round(patchRow.x + i * step);
    const pentagon = i === 3;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        // qué tan cerca del borde, de 0 a 1
        const d = pentagon
          ? Math.max(...[0, 1, 2, 3, 4].map((k) => Math.sin(((k * 2 + 1) * Math.PI) / 5) * dx - Math.cos(((k * 2 + 1) * Math.PI) / 5) * dy)) / (r * 0.84)
          : Math.hypot(dx, dy) / (r + 0.3);
        if (d > 1) continue;
        const edge = d > 1 - 1.1 / r;
        const trim = pentagon && d > 0.72 && d < 0.84 ? (dy > r * 0.5 ? "#d6c94a" : dx < 0 ? "#b5404a" : "#d9803f") : null;
        px(cx + dx, cy + dy, edge ? "#46507a" : (trim ?? paint(dx / r, dy / r) ?? "#141a2e"));
      }
    }
  });
}

// Un planeta hecho de plaqueta: pistas de cobre, chips y leds que titilan mientras gira.
function boardAt(u, v) {
  const [cu, cv] = [Math.floor(u / 12), Math.floor(v / 10)];
  const [iu, iv] = [u - cu * 12, v - cv * 10];
  // la vuelta completa mide 12 celdas
  const seed = hash((((cu % 12) + 12) % 12) * 17 + cv * 5 + 3);
  if (seed > 0.62 && iu > 1 && iu < 10 && iv > 1 && iv < 8) {
    if (iv === 2 || iv === 7) return iu % 2 ? "#cbd5d1" : null;
    return iu === 3 && iv === 4 ? "#6b7280" : "#17181c";
  }
  if (seed < 0.2 && iu > 3 && iu < 7 && iv > 3 && iv < 6) {
    const on = still || Math.floor(frame / 6 + seed * 50) % 4 === 0;
    return on ? (seed < 0.1 ? "#f87171" : "#fde047") : "#5b2a1c";
  }
  if (iv === 0 || (iu === 0 && seed > 0.35)) return "#c98f3c";
  return iu === 6 && iv === 1 ? "#ecd39a" : null;
}

function board() {
  const { x: cx, alt } = spots[BOARD];
  const cy = rowOf(alt);
  const r = Math.round(clamp(W * 0.13, 26, 42));
  if (!visible(cy, r + 20)) return;
  const spin = still ? 0 : frame * 0.4;
  const greens = ["#04160f", "#082a1b", "#0d4029", "#14583a", "#22784f"];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = (dx * dx + dy * dy) / ((r + 0.4) * (r + 0.4));
      if (d2 > 1) continue;
      const light = (-0.55 * dx - 0.5 * dy) / r + 0.65 * Math.sqrt(1 - d2);
      const [x, y] = [cx + dx, cy + dy];
      // de la esfera a la plaqueta: longitud y latitud, con 144 pixels por vuelta
      const lat = Math.asin(clamp(dy / (r + 0.4), -1, 1));
      const lon = Math.asin(clamp(dx / Math.max(1, (r + 0.4) * Math.cos(lat)), -1, 1));
      const part = boardAt(Math.floor((lon * 144) / (2 * Math.PI) + spin), Math.floor((lat * 144) / (2 * Math.PI)));
      const shade = clamp(light, 0, 0.999) * 4 + bayer(x, y) * 0.9;
      px(x, y, part && light > 0.12 + bayer(x, y) * 0.2 ? part : greens[Math.min(4, Math.floor(shade))]);
    }
  }
  sensor(cx, cy, r);
}

// Un sensor en órbita que le manda datos al planeta.
function sensor(cx, cy, r) {
  const turn = still ? 5.4 : 4.1 + 1.2 * Math.sin(frame / 60);
  const [x, y] = [cx + Math.round(Math.cos(turn) * r * 1.55), cy + Math.round(Math.sin(turn) * r * 1.35)];
  px(x - 5, y - 3, "#1d4f8f", 11, 7);
  px(x - 5, y - 3, "#4d86c6", 11);
  px(x - 3, y - 1, "#17181c", 4, 3);
  px(x + 3, y - 1, still || frame % 12 < 4 ? "#bef264" : "#3f6212", 2, 2);
  px(x + 5, y - 8, "#cbd5d1", 1, 5);
  for (let i = 0; i < 4; i++) px(x - 4 + i * 3, y + 4, "#c98f3c", 1, 2);
  // paquetes que viajan
  for (let i = 0; i < 3; i++) {
    const t = still ? (i + 1) / 4 : (frame / 26 + i / 3) % 1;
    px(Math.round(x + (cx - x) * t * 0.36), Math.round(y + 6 + (cy - y - 6) * t * 0.36), "#fdba74", 2, 2);
  }
}

// El sol se vuelve gigante roja a lo largo del ciclo; al final colapsa a un punto y explota.
const SUN_RAMPS = [
  [0.4, ["#d97706", "#f59e0b", "#fbbf24", "#fde047", "#fef9c3"]],
  [0.7, ["#c2410c", "#ea580c", "#f97316", "#fb923c", "#fed7aa"]],
  [1.01, ["#7f1d1d", "#b91c1c", "#dc2626", "#ea580c", "#fb923c"]],
];

function sunRadius(p) {
  const base = Math.min(W * 0.17, H * 0.17);
  const grown = base * (0.75 + p * (narrow.matches ? 0.7 : 1.35));
  return Math.round(collapse ? grown * Math.max(0, 1 - (performance.now() - collapse) / 2000) : grown);
}

function sun(p) {
  const { x: cx, alt } = spots[SUN];
  const cy = rowOf(alt);
  const r = sunRadius(p);
  if (!visible(cy, r * 1.6)) return;
  if (r < 2) return px(cx - 1, cy - 1, rand(2) ? "#ffffff" : "#e0f2fe", 3, 3);
  glow(cx, cy, Math.round(r * 1.55), p < 0.7 ? "#7c2d12" : "#6b1420", 1.25);
  const ramp = collapse ? ["#7dd3fc", "#bae6fd", "#e0f2fe", "#ffffff"] : SUN_RAMPS.find(([until]) => p < until)[1];
  const t = still ? 0 : frame * 0.05;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = (dx * dx + dy * dy) / ((r + 0.4) * (r + 0.4));
      if (d2 > 1) continue;
      // la superficie hierve
      const boil = Math.sin(dx * 0.31 + t) + Math.sin(dy * 0.37 - t * 0.7) + Math.sin((dx + dy) * 0.23 + t * 0.5);
      const v = clamp(Math.sqrt(1 - d2) * 0.95 + boil * 0.09, 0, 0.99) * ramp.length + bayer(cx + dx, cy + dy) - 0.5;
      px(cx + dx, cy + dy, ramp[clamp(Math.floor(v), 0, ramp.length - 1)]);
    }
  }
  // protuberancias
  for (let i = 0; i < 5; i++) {
    const a = hash(i * 7 + Math.floor(frame / 60)) * Math.PI * 2;
    const reach = 2 + Math.round(3 * Math.abs(Math.sin(frame / 12 + i)));
    for (let k = 1; k <= reach; k++) px(Math.round(cx + Math.cos(a + k * 0.03) * (r + k)), Math.round(cy + Math.sin(a + k * 0.03) * (r + k)), ramp[1], 2, 2);
  }
}

// Como Gargantua: sombra redonda, un anillo fino de luz doblada y el disco de canto, casi una línea.
const HOT = ["#431407", "#7c2d12", "#c2410c", "#f97316", "#fdba74", "#fef9c3"];
const holeRadius = () => Math.round(clamp(Math.min(W * 0.06, H * 0.09), 10, 18));

function hole() {
  const { x: cx, alt } = spots[HOLE];
  const cy = rowOf(alt);
  const r = holeRadius();
  const reach = Math.round(r * 3.2);
  if (!visible(cy, reach)) return;
  const spin = still ? 0 : frame * 0.05;
  const heatAt = (x, y, v) => {
    const i = Math.floor(clamp(v, 0, 0.999) * HOT.length + bayer(x, y) - 0.5);
    if (i >= 0) px(x, y, HOT[Math.min(i, HOT.length - 1)]);
  };
  const high = Math.round(r * 1.5);
  for (let dy = -high; dy <= high; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const [x, y] = [cx + dx, cy + dy];
      const d = Math.hypot(dx, dy) / r;
      if (d < 1) px(x, y, "#000000");
      // la luz de atrás, doblada: un poco más ancha arriba
      const width = dy < 0 ? 0.42 : 0.24;
      if (d >= 1 && d < 1 + width) heatAt(x, y, 1.05 - ((d - 1) / width) * 1.05);
      // disco: fino, se afila hacia las puntas y pasa por delante de la sombra
      const u = Math.abs(dx) / reach;
      const thick = clamp(r * 0.17 * (1 - u) ** 0.7, 0.5, r * 0.16);
      if (Math.abs(dy - 1) > thick) continue;
      const clumps = 0.12 * Math.sin(dx * 0.45 - spin * 6) * u;
      heatAt(x, y, 1.15 - u * 1.05 - (Math.abs(dy - 1) / thick) * 0.25 + clumps);
    }
  }
}

// Guiños a Outer Wilds: planetas chicos alrededor de las últimas paradas.
// [parada, dibujo, [x, alto] en ancho, [x, alto] en angosto]: fracciones de la pantalla, el alto desde el centro de la parada.
const PLANETS = [
  [BOARD, hearth, [0.14, -0.25], [0.2, -0.22]],
  [BOARD, deep, [0.44, 0.27], [0.82, -0.21]],
  [HOLE, brittle, [0.16, -0.27], [0.2, -0.2]],
  [HOLE, bramble, [0.44, 0.27], [0.8, -0.22]],
];

function planets(p) {
  for (const [stop, paint, wide, tight] of PLANETS) {
    const [x, up] = narrow.matches ? tight : wide;
    // en pantallas bajas suben un poco, así no los tapa la barra
    const floor = levels[stop] + ground + 11;
    const cy = rowOf(Math.max(floor, spots[stop].alt + Math.round(up * H)));
    if (visible(cy, 24)) paint(Math.round(x * W), cy, p);
  }
}

// Luna en órbita. behind dice si le toca pasar por detrás.
function moon(cx, cy, reach, speed, color, shade) {
  const turn = still ? 5.6 : frame / speed;
  const [x, y] = [cx + Math.round(Math.cos(turn) * reach), cy + Math.round(Math.sin(turn) * reach * 0.35)];
  px(x - 1, y - 1, color, 3, 3);
  px(x + 1, y, shade, 1, 2);
  px(x, y + 1, shade);
}
const behind = (speed) => Math.sin(still ? 5.6 : frame / speed) < 0;

// Lumbre: bosque, cráteres, un géiser y la luna.
function hearth(cx, cy, p) {
  const r = 11;
  const luna = () => moon(cx, cy, 20, 38, "#a8a29e", "#57534e");
  if (behind(38)) luna();
  const soil = ["#2a211c", "#4d3b2e", "#7a5c43", "#a88460"];
  const forest = ["#0d1f17", "#1c3b28", "#2f5d3a", "#4d8050"];
  const hollow = ["#17110f", "#2a1f1a", "#43342a", "#5c4636"];
  const water = ["#12303a", "#1d5561", "#2f8291", "#7cc4cc"];
  const craters = [[-4, 2, 3.4], [5, -3, 2.6], [3, 7, 2.2]];
  ball(cx, cy, r, soil, (dx, dy) => {
    // cráter: fondo oscuro y borde de tierra
    const rim = Math.min(...craters.map(([x, y, s]) => Math.hypot(dx - x, dy - y) - s));
    if (rim < -1) return hollow;
    if (rim < 0.6) return null;
    if (Math.hypot(dx - 1, dy - 2) < 1.8) return water;
    return Math.sin(dx * 0.55 + 1) + Math.sin(dy * 0.6 + dx * 0.25) > -0.35 ? forest : null;
  });
  for (const [dx, h] of [[-6, 5], [0, 4], [5, 6]]) {
    const y = cy - Math.round(Math.sqrt(r * r - dx * dx));
    px(cx + dx, y, "#6b4f3a");
    px(cx + dx - 1, y - h + 2, "#4d8050", 3, h - 2);
    px(cx + dx, y - h, "#4d8050", 1, 2);
  }
  // la fogata del pueblo, en el cráter grande; la apagan antes del final
  if (p < 0.93) px(cx - 4, cy + 2, still || frame % 6 < 4 ? "#fdba74" : "#f97316", 1, 2);
  const puff = still ? 5 : frame % 70;
  if (puff < 14) for (let i = 0; i < Math.min(puff, 6); i++) px(cx + 12 + i, cy + 1 - (i >> 1), i % 2 ? "#cfe8ea" : "#8fb3b0");
  if (!behind(38)) luna();
}

// Abismo del gigante: océano en bandas, con ciclones que giran con él.
function deep(cx, cy) {
  const r = 12;
  const t = still ? 0 : frame * 0.12;
  const sea = ["#04231f", "#0b4038", "#176356", "#2f8a72"];
  const foam = ["#0b4038", "#2f8a72", "#6fbf9c", "#b8e6c8"];
  ball(cx, cy, r, sea, (dx, dy) => {
    const wide = Math.sqrt(Math.max(1, r * r - dy * dy));
    const lon = Math.asin(clamp(dx / wide, -1, 1)) * r;
    if (Math.sin(dy * 1.15 + Math.sin(lon * 0.35 + t * 0.4) * 0.9) > 0.72) return foam;
    // tres ciclones por vuelta, cada uno en su latitud
    const at = (((lon + t * 3) % 75) + 75) % 75;
    const k = Math.floor(at / 25);
    const far = Math.hypot(at - k * 25 - 12, (dy - [-4, 5, 1][k]) * 1.5);
    return far < 3.6 && far > 1.2 ? foam : null;
  });
}

// El del agujero negro adentro: la corteza se cae de a pedazos y cada vez se ve más.
function brittle(cx, cy, p) {
  const r = 10;
  const lantern = () => moon(cx, cy, 18, 30, "#f97316", "#7f1d1d");
  if (behind(30)) lantern();
  const crust = ["#1c1a2b", "#38364f", "#5d5f7e", "#8f97b3"];
  ball(cx, cy, r, crust, (dx, dy) => {
    const core = Math.hypot(dx - 2, dy - 1);
    const open = 4.2 + p * 3;
    if (core < 2.6) return ["#000000"];
    if (core < 3.7) return ["#c4b5fd"];
    if (core < open + 1.2 * Math.sin(Math.atan2(dy - 1, dx - 2) * 5)) return ["#120e1f"];
    return Math.abs(Math.sin(dx * 0.7 + Math.sin(dy * 0.9) * 1.6)) < 0.13 ? ["#120e1f"] : null;
  });
  // pedazos que se desprenden y caen al centro
  for (let i = 0; i < 4; i++) {
    const t = still ? i / 4 : (frame / 80 + i / 4) % 1;
    const a = i * 1.7 + 0.4 + t;
    const d = 14 * (1 - t);
    if (d > 3) px(cx + 2 + Math.round(Math.cos(a) * d), cy + 1 + Math.round(Math.sin(a) * d), i % 2 ? "#8f97b3" : "#5d5f7e", 2, 1 + (i & 1));
  }
  if (!behind(30)) lantern();
}

// Espino oscuro: hielo partido, ramas con espinas y una luz en la niebla que conviene no seguir.
const VINES = Array.from({ length: 9 }, (_, i) => {
  const out = [];
  let a = (i / 9) * Math.PI * 2 + hash(i + 40) * 0.5;
  let [x, y] = [0, 0];
  const bend = (hash(i * 3 + 7) - 0.5) * 0.26;
  const length = 13 + Math.floor(hash(i * 5 + 2) * 6);
  for (let k = 0; k < length; k++) {
    x += Math.cos(a);
    y += Math.sin(a);
    a += bend;
    out.push([Math.round(x), Math.round(y), k > 9 ? "#5f6b62" : "#3d4740"]);
    if (k > 5 && k % 3 === 0) out.push([Math.round(x - Math.sin(a) * 1.5), Math.round(y + Math.cos(a) * 1.5), "#7d8a7c"]);
  }
  return out;
});

function bramble(cx, cy) {
  const ice = ["#1b2a30", "#3f5a63", "#7fa0a6", "#c5dcdc"];
  ball(cx, cy, 8, ice, (dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d < 3.2) return ["#e8e4c4"];
    return d < 5 + Math.sin(Math.atan2(dy, dx) * 4) ? ["#8d9a86"] : null;
  });
  for (const vine of VINES) for (const [dx, dy, color] of vine) if (Math.hypot(dx, dy) > 3) px(cx + dx, cy + dy, color);
  if (still || frame % 50 < 36) px(cx - 1, cy, "#ffffff", 2, 2);
}

// Gemelos ceniza: dan vueltas al sol y la arena pasa de uno al otro durante el loop.
function twins(p, front) {
  const { x, alt } = spots[SUN];
  const turn = still ? 0.45 : frame / 45;
  if (Math.sin(turn) > 0 !== front || collapse) return;
  const reach = W * (narrow.matches ? 0.34 : 0.17);
  // al final, en pantallas anchas, el sol se los traga
  if (sunRadius(p) > reach) return;
  const cx = x + Math.round(Math.cos(turn) * reach);
  const cy = rowOf(alt) + Math.round(Math.sin(turn) * reach * 0.3);
  if (!visible(cy, 20)) return;
  const sand = ["#6b4a1f", "#a87a35", "#d9ab57", "#f3d58e"];
  const rock = ["#3b1410", "#6b2a1c", "#9c4a2c", "#c46f45"];
  const [ax, bx, y] = [cx - 9, cx + 9, cy];
  for (let i = ax; i <= bx; i++) {
    const sag = Math.round(Math.sin(((i - ax) / (bx - ax)) * Math.PI) * 2);
    px(i, y - sag, (i - frame) & 3 ? "#d9ab57" : "#f3d58e", 1, 2);
  }
  ball(ax, y, Math.round(6 - p * 2), sand, () => null);
  // el cañón del otro se va llenando
  ball(bx, y, 5, rock, (dx, dy) => (Math.abs(dy - Math.sin(dx)) < 1 ? (p > 0.5 ? sand : ["#1f0a08"]) : dy > 5 - p * 6 ? sand : null));
}

function scene() {
  const y = rowOf(ground) - GROUND;
  if (!visible(y + 26, 60)) return;
  px(0, y + GROUND + 1, "#1e1a1d", W, 2);
  px(0, y + GROUND + 3, "#161316", W, ground);
  ctx.setTransform(1, 0, 0, 1, sceneX, y);
  for (const [x, dy, color] of embers) px(x, GROUND + dy, color);
  laptop();
  fire();
  traveler();
  for (const n of notes) sprite(NOTE, { x: n.life > 20 ? "#e7e5e4" : n.life > 10 ? "#a8a29e" : "#57534e" }, n.x, n.y);
  marshmallow();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Del otro lado del fuego, un tronco libre con la notebook encima, en Arch.
const ARCH = ["...x...", "..xxx..", "..xxx..", ".xx.xx.", "xx...xx"];

function laptop() {
  const [x, y] = [82, 46];
  sprite(LOG, BARK, x - 1, y);
  px(x, y - 10, "#3a3a40", 13, 9);
  px(x + 1, y - 9, "#0c1418", 11, 7);
  sprite(ARCH, { x: "#1793d1" }, x + 3, y - 8);
  // el lado que mira al fuego se entibia
  px(x, y - 10, rand(3) ? "#a8643a" : "#8f5230", 1, 9);
  px(x - 1, y - 1, "#57534e", 15);
  px(x + 11, y - 1, still || frame % 30 < 24 ? "#bef264" : "#4d7c0f");
}

// Brasas bajo los leños y el resplandor que tiran sobre el suelo, más cerca más seguido.
// Se sortean cada 300 ms y no en cada cuadro, si no titilan demasiado rápido.
function kindle() {
  const out = [];
  for (let x = 30; x < 90; x++) {
    const d = Math.abs(x - 59);
    if (still ? d < 20 && x % 3 === 0 : rand(2) === 0 && rand(30) > d) out.push([x, 0, rand(2) ? "#7c2d12" : "#9a3412"]);
    if (still ? d < 9 && x % 3 === 1 : rand(3) === 0 && rand(18) > d) out.push([x, 1, "#5b210c"]);
  }
  for (let x = 50; x < 68; x++) out.push([x, 0, rand(5) ? "#7c2d12" : "#c2410c"]);
  return out;
}
let embers = kindle();

// Caer en el agujero negro: se apagan las estrellas y queda una brasa. De ahí salen los recuerdos de lo
// que se subió, del último al primero. La brasa queda como cursor de un
// buffer vacío, y ahí se escribe el loop nuevo.
// Cuándo termina cada parte, en ms.
const [DUSK, MEMORIES, TYPING, WRITTEN, DAWN] = [1400, 5800, 6300, 7900, 9100];
const ease = (t) => t * t * (3 - 2 * t);
const dice = Array.from({ length: 64 }, (_, i) => hash(i * 3 + 5));
const rgba = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r;

// La escena entera, tal como se ve ahora.
function look() {
  paint();
  const copy = document.createElement("canvas");
  [copy.width, copy.height] = [W, H];
  copy.getContext("2d", { willReadFrequently: true }).drawImage(canvas, 0, 0);
  return copy;
}

// Una captura de cada parada. La fogata no: es a donde se vuelve.
function remember() {
  const here = height;
  const shots = stops.map((_, i) => {
    if (i === FIRE) return null;
    height = Math.round(levels[i]);
    return look();
  });
  height = here;
  return shots;
}

// Las estrellas se apagan de a una, cada una a su turno; después el disco, de las puntas al centro.
function dusk(t) {
  const reach = holeRadius() * 3.3;
  ctx.fillStyle = "#000000";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - falling.x, (y - falling.y) * 1.8) / reach;
      const start = d < 1 ? 0.75 - d * 0.3 : dice[((x >> 2) * 7 + (y >> 2) * 13) & 63] * 0.45;
      if ((t - start) * 4.5 > bayer(x, y)) ctx.fillRect(x, y, 1, 1);
    }
  }
  if (t > 0.6) px(falling.x - 1, falling.y, t < 0.75 ? "#7c2d12" : rand(3) ? "#f97316" : "#fbbf24", 2, 2);
}

// Capturas colgadas a los costados, como las paredes de un pasillo que termina en la brasa: el borde de
// adentro queda más lejos. Se alternan, y ninja-ide y el satélite caen a la izquierda, donde hay más lugar.
const [NEAREST, SPACING, SIZE, ANGLE] = [2.4, 0.95, 0.66, 0.95];

// Una captura girada, dibujada de a una columna: cada una tiene su propia distancia.
function panel(shot, side, depth, cx, cy) {
  // en pantallas anchas entra la parte derecha, que es donde está el dibujo
  const crop = Math.min(W, Math.round(H * 1.25));
  const half = (crop * SIZE) / 2;
  const centre = side < 0 ? cx * -0.55 : (W - cx) * 0.8;
  const [cos, sin] = [Math.cos(ANGLE), (-side * Math.sin(ANGLE)) / (Math.min(W, H) * 0.9)];
  for (let x = 0; x < W; x++) {
    const u = x - cx;
    const a = (u * depth - centre) / (cos - u * sin);
    const z = depth + a * sin;
    if (Math.abs(a) >= half || z < 0.12) continue;
    const h = (H * SIZE) / z;
    const y = cy + (H * 0.44 - cy) / z - h / 2;
    // lo que ocupa una columna de pantalla en la captura
    const step = Math.max(1, z / SIZE / cos);
    const from = W - crop + ((a + half) / (2 * half)) * crop;
    px(x, y - 1, "#57534e", 1, h + 2);
    if (half - Math.abs(a) > step * SIZE) ctx.drawImage(shot, Math.min(from, W - step), 0, step, H, x, y, 1, h);
  }
}

// Las líneas del pasillo: nacen en la brasa y se abren hasta los bordes. Las luces van hacia el fondo,
// porque los recuerdos se ven para atrás.
const [THREAD, PULSE] = [rgba(92, 40, 20), rgba(253, 186, 116)];
const STRANDS = Array.from({ length: 32 }, (_, i) => {
  const along = (i % 8) / 4 - 1;
  return [[along, -1], [1, along], [-along, 1], [-1, -along]][i >> 3];
});

function threads(t, travel, cx, cy) {
  const out = new Uint32Array(skyImage.data.buffer).fill(0xff000000);
  const unit = 2 / Math.min(W, H);
  // crecen hacia quien mira
  const grown = 7 * (1 - ease(clamp(t * 5, 0, 1)));
  const light = clamp((1 - t) * 6, 0, 1);
  STRANDS.forEach(([dx, dy], i) => {
    for (let m = 0.16; ; m += unit) {
      const [x, y] = [Math.round(cx + (dx * m) / unit), Math.round(cy + (dy * m) / unit)];
      // del lado que ya se salió no vuelve a entrar
      if (x < 0 || x >= W || y < 0 || y >= H) break;
      const z = 1 / m;
      if (z < grown || (1.25 - z / 6) * light <= bayer(x, y)) continue;
      const pulse = (z * 0.6 + travel) * 0.35 - t * 3 + dice[(i * 5) & 63];
      out[y * W + x] = pulse - Math.floor(pulse) < 0.05 ? PULSE : THREAD;
    }
  });
  ctx.putImageData(skyImage, 0, 0);
}

function memories(t) {
  const far = ease(t);
  const cx = falling.x + (sceneX + FIRE_X + 5 - falling.x) * far;
  const cy = falling.y + (H - ground - 5 - falling.y) * far;
  const travel = (NEAREST + (HOLE - PHONES) * SPACING - 0.6) * (t * 0.7 + far * 0.3);
  threads(t, travel, cx, cy);
  px(Math.round(cx) - 1, Math.round(cy), rand(3) ? "#f97316" : "#fbbf24", 2, 2);
  ctx.imageSmoothingEnabled = true;
  // de la más lejana a la más cercana
  for (let stop = PHONES; stop <= HOLE; stop++) {
    const depth = NEAREST + (HOLE - stop) * SPACING - travel;
    const shown = Math.min(1, (depth - 0.6) * 3.5, (4.2 - depth) * 0.6, t * 8);
    if (shown <= 0) continue;
    ctx.globalAlpha = shown;
    panel(falling.shots[stop], (HOLE - stop) % 2 ? -1 : 1, depth, cx, cy);
  }
  ctx.imageSmoothingEnabled = false;
  // si viene de la supernova, el blanco se va
  ctx.globalAlpha = falling.nova ? Math.max(0, 1 - t * 7) : 0;
  px(0, 0, "#e0f2fe", W, H);
  ctx.globalAlpha = 1;
}

// Lo que se escribe es el código que dibuja la escena.
const SOURCE = [paint, sky, stars, clouds, phones, ninja, scene, kindle, hole, sun, satellite]
  .map(String)
  .join(" ")
  .replace(/\/\/.*/g, "")
  .replace(/\s+/g, " ")
  .toUpperCase();
const [CELL_W, CELL_H] = [4, 6];
const [VOID, FAINT, CURSOR] = [rgba(12, 10, 9), rgba(68, 64, 60), rgba(249, 115, 22)];

// Un buffer vacío, con sus "~". El cursor escribe el código con los colores de la escena, línea por línea,
// y al guardar cada letra se vuelve un pedazo de mundo.
function buffer(at) {
  const out = new Uint32Array(skyImage.data.buffer);
  const [cols, rows] = [Math.ceil(W / CELL_W), Math.ceil(H / CELL_H)];
  const typed = clamp((at - TYPING) / (WRITTEN - TYPING), 0, 1) * rows * cols;
  const saved = (at - WRITTEN - 250) / (DAWN - WRITTEN - 250);
  const home = Math.floor((H - ground - 5) / CELL_H) * cols + Math.floor((sceneX + FIRE_X + 5) / CELL_W);
  const cursor = at < TYPING ? home : Math.min(rows * cols - 1, Math.floor(typed));
  for (let cell = 0; cell < rows * cols; cell++) {
    const [x0, y0] = [(cell % cols) * CELL_W, Math.floor(cell / cols) * CELL_H];
    const real = saved > hash(cell * 7 + 3);
    let [glyph, ink] = [cell % cols ? null : FONT["~"], FAINT];
    if (cell < typed && !real) {
      let [r, g, b, n] = [0, 0, 0, 0];
      for (let y = y0; y < Math.min(H, y0 + CELL_H); y++) {
        for (let x = x0; x < Math.min(W, x0 + CELL_W); x++) {
          const c = falling.home[y * W + x];
          r += c & 255;
          g += (c >> 8) & 255;
          b += (c >> 16) & 255;
          n += 1;
        }
      }
      const peak = Math.max(r, g, b) / n;
      // el color es el de la escena, con más luz porque la letra cubre poco
      const lift = Math.min(255, Math.max(75, peak * 1.6)) / Math.max(1, peak) / n;
      ink = rgba(Math.round(r * lift), Math.round(g * lift), Math.round(b * lift));
      glyph = FONT[SOURCE[cell % SOURCE.length]];
    }
    for (let y = y0; y < Math.min(H, y0 + CELL_H); y++) {
      for (let x = x0; x < Math.min(W, x0 + CELL_W); x++) {
        const [i, j] = [x - x0, y - y0];
        let color = i < 3 && j < 5 && Number(glyph?.[j] ?? 0) & (4 >> i) ? ink : VOID;
        if (real) color = falling.home[y * W + x];
        else if (cell === cursor) color = CURSOR;
        out[y * W + x] = color;
      }
    }
  }
  ctx.putImageData(skyImage, 0, 0);
}

function draw() {
  readout(progress());
  if (!falling || falling.at >= DAWN) return paint();
  if (falling.at < DUSK) {
    paint();
    return dusk(falling.at / DUSK);
  }
  if (!falling.landed) return memories(Math.min(1, (falling.at - DUSK) / (MEMORIES - DUSK)));
  // la escena sigue viva mientras se escribe
  if (falling.frame !== frame) {
    falling.frame = frame;
    falling.home = new Uint32Array(look().getContext("2d").getImageData(0, 0, W, H).data.buffer);
  }
  buffer(falling.at);
}

function paint() {
  const p = progress();
  sky(p);
  stars();
  constellation();
  pass();
  airglow();
  planets(p);
  hole();
  twins(p, false);
  sun(p);
  twins(p, true);
  board();
  tree();
  satellite();
  patches();
  clouds();
  plume();
  const y = rowOf(landTop);
  if (y < H) ctx.drawImage(land, 0, y);
  phones();
  ninja();
  scene();
}

// Statusline: lugar, altura, fase del sol y cuenta regresiva.
const phase = document.querySelector(".phase");
const place = document.querySelector(".place");
const altitude = document.querySelector(".altitude");
const countdown = document.querySelector(".countdown");
const PHASES = [
  [0.08, "dawn", "amanecer"],
  [0.3, "yellow dwarf", "enana amarilla"],
  [0.45, "burning steady", "ardiendo parejo"],
  [0.7, "swelling", "creciendo"],
  [0.93, "red giant", "gigante roja"],
  [1.01, "unstable", "inestable"],
];
// Lo que dura un momento (una estrella fugaz) queda escrito unos segundos, así da tiempo a leerlo.
let moment = null;
// Después de una supernova el loop arranca de nuevo: el primer tramo no es "dawn" sino un comienzo.
let reborn = false;
const meters = stops.map((stop) => Number(stop.dataset.meters));
const LIGHT_YEAR = 9.46e15;
const format = (lang) => new Intl.NumberFormat(lang, { maximumSignificantDigits: 3 });
const formats = { en: format("en"), es: format("es-AR") };

function distance(m) {
  const count = tr(formats.en, formats.es);
  if (m < 1000) return `${Math.round(m)} m`;
  if (m < 1e9) return `${count.format(m / 1000)} km`;
  if (m < LIGHT_YEAR) return `${count.format(m / 1e9)} ${tr("million km", "millones de km")}`;
  return `${count.format(m / LIGHT_YEAR)} ${tr("light years", "años luz")}`;
}

const put = (el, text) => el.textContent !== text && (el.textContent = text);

function readout(p) {
  if (moment && performance.now() > moment.until) moment = null;
  let text = tr(...PHASES.find(([until]) => p < until).slice(1));
  if (reborn && p < 0.08) text = tr("a new beginning", "un nuevo comienzo");
  if (charring > 0) text = tr("something is burning", "algo se quema");
  if (moment) text = moment.text;
  if (collapse) text = tr("collapsing", "colapsando");
  if (falling && !falling.landed) text = falling.at < DUSK ? tr("it ends", "se termina") : tr("memories", "recuerdos");
  put(phase, text);
  const left = Math.ceil(((1 - p) * LOOP_MS) / 1000);
  put(countdown, `T-${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`);
  // entre paradas la altura crece por potencias: del suelo al agujero negro hay 20 órdenes de magnitud
  const next = levels.findIndex((level) => level > height);
  if (next === 0) return;
  const i = next === -1 ? levels.length - 1 : next - 1;
  const along = next === -1 ? 0 : (height - levels[i]) / (levels[next] - levels[i]);
  put(altitude, distance(next === -1 ? meters[i] : meters[i] * (meters[next] / meters[i]) ** along));
  const { name, es } = stops[along > 0.5 ? next : i].dataset;
  put(place, tr(name, es));
}
// Cuánto hay que subir para que cada parada quede centrada.
let levels = [0];

// El loop es de quien visita, no de la pestaña: se guarda en el navegador y al volver sigue donde
// estaba, con el tiempo que pasó afuera. "learned" cuenta los loops terminados.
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

load();

const drift = (list) => list.splice(0, list.length, ...list.filter((s) => s.life > 0));

function tick() {
  frame += 1;
  if (frame % 50 === 0) save();
  if (frame % 3 === 0) embers = kindle();
  if (frame % 2 === 0) {
    const reach = stoked ? 5 : 3;
    flames.forEach((h, i) => (flames[i] = Math.min(FIRE_HEIGHTS[i] + reach, Math.max(FIRE_HEIGHTS[i], h + rand(3) - 1))));
  }
  // Cada golpe empuja la llama de una; después baja sola de a 1px.
  if (beat > 0.2) flames.forEach((h, i) => (flames[i] = Math.max(h, FIRE_HEIGHTS[i] + 2 + Math.round(beat * 5))));
  if (rand(stoked ? 2 : 3) === 0) sparks.push({ x: FIRE_X + 2 + rand(6), y: 37, life: 8 + rand(10) });
  for (const s of sparks) {
    s.y -= 1 + rand(2);
    s.x += rand(3) - 1;
    s.life -= 1;
  }
  drift(sparks);
  if (document.querySelector(".player .playing") && rand(25) === 0) notes.push({ x: 18 + rand(10), y: 16, life: 30 });
  for (const n of notes) {
    if (n.life % 2) n.y -= 1;
    if (rand(5) === 0) n.x += rand(3) - 1;
    n.life -= 1;
  }
  drift(notes);

  // cada 2 s se tuesta un punto; al quinto se prende fuego
  if (toast < TOAST.length - 1 && ++heat % 20 === 0 && ++toast === TOAST.length - 1) charring = 30;
  if (charring > 0 && --charring === 0) toast = 0;

  // estrella fugaz cada minuto y medio, más o menos
  if (!meteor && rand(900) === 0) {
    meteor = { x: W * 0.4 + rand(W * 0.6), y: rand(H * 0.3), life: 18 };
    moment = { text: tr("make a wish", "pedí un deseo"), until: performance.now() + 4000 };
  }
  if (meteor) {
    meteor.x -= 4;
    meteor.y += 2;
    if (--meteor.life === 0) meteor = null;
  }
  draw();
  beat = 0;
}

// Pixels parejos: cada pixel del dibujo mide una cantidad entera de pixels físicos.
function layout() {
  const dpr = devicePixelRatio;
  const [vw, vh] = [innerWidth, climbBox.clientHeight];
  const size = narrow.matches ? vw / 130 : Math.min(vw / 300, vh / 165);
  SCALE = Math.max(1, Math.floor(size * dpr)) / dpr;
  W = canvas.width = Math.ceil(vw / SCALE);
  // una fila de más, para correr el canvas entre pixel y pixel
  H = canvas.height = Math.ceil(vh / SCALE) + 1;
  canvas.style.width = `${W * SCALE}px`;
  canvas.style.top = `${vh - H * SCALE}px`;
  skyImage = ctx.createImageData(W, H);

  const climbed = -climbBox.scrollTop;
  const range = climbBox.scrollHeight - vh;
  top = Math.max(1, range / SCALE);
  const altOf = (y) => (vh - y + climbed) / SCALE;
  spots = stops.map((stop) => {
    const box = stop.querySelector(".view").getBoundingClientRect();
    return { x: Math.round((box.left + box.width / 2) / SCALE), alt: Math.round(altOf(box.top + box.height / 2)) };
  });
  const row = patchBox.getBoundingClientRect();
  const step = row.width / 5 / SCALE;
  patchRow = { x: row.left / SCALE + step / 2, alt: altOf(row.top + row.height / 2), step, r: Math.floor(step / 2) - 1 };
  levels = stops.map((stop) => {
    const box = stop.getBoundingClientRect();
    return clamp((altOf(box.top + box.height / 2) * SCALE - vh / 2) / SCALE, 0, top);
  });
  quiet = [...climbBox.querySelectorAll(".text")].map((el) => {
    const box = el.getBoundingClientRect();
    const y = (value) => H - altOf(value);
    return { x0: box.left / SCALE, x1: box.right / SCALE, y0: y(box.top) - 3, y1: y(box.bottom - parseFloat(getComputedStyle(el).paddingBottom)) + 3 };
  });

  const nav = document.querySelector(".links").getBoundingClientRect();
  menu = { x0: nav.left / SCALE - 2, x1: nav.right / SCALE + 2, y1: nav.bottom / SCALE + 4 };

  passY = Math.round((menu.y1 + quiet[FIRE].y0) / 2) + 2;

  // si el reproductor flota abajo, el suelo sube lo que ocupa
  const player = document.querySelector(".player").getBoundingClientRect();
  const taken = player.top > vh / 2 ? vh - player.top + 4 : document.querySelector(".bar").offsetHeight;
  ground = Math.round(taken / SCALE) + 7;
  // en angosto se centra todo: viajero, fogata y notebook
  sceneX = Math.round(spots[FIRE].x - (narrow.matches ? 58 : 52));
  Object.assign(button.style, {
    left: `${(sceneX + 18) * SCALE}px`,
    top: `${stops[0].offsetTop + stops[0].offsetHeight - (ground + 34) * SCALE}px`,
    width: `${52 * SCALE}px`,
    height: `${38 * SCALE}px`,
  });
  buildLand();
  follow();
}

// El canvas acompaña al scroll: salta de a un pixel del dibujo y el resto lo corre el CSS.
function follow() {
  const climbed = Math.max(0, -climbBox.scrollTop);
  height = Math.floor(climbed / SCALE);
  canvas.style.transform = `translateY(${climbed - height * SCALE}px)`;
  draw();
}

let queued = false;
climbBox.addEventListener("scroll", () => {
  if (queued || falling) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    follow();
  });
});

// editor.js muestra el mensaje en la cmdline.
const say = (text) => document.dispatchEvent(new CustomEvent("echo", { detail: text }));
const golden = (t) => t === 2 || t === 3;

// Click: comerse el malvavisco. Sin animación no se tuesta solo: cada click tuesta un punto.
button.addEventListener("click", () => {
  if (charring > 0) return say(tr("it's on fire! wait for a new one", "¡se prende fuego! esperá uno nuevo"));
  if (still) toast += 1;
  const perfect = golden(toast);
  if (perfect) say(tr("golden. short life, long loop, enjoy the marshmallow ::)", "dorado. vida corta, loop largo, disfrutá el malvavisco ::)"));
  else if (!still) say(toast < 2 ? tr("too raw, give it a few seconds", "muy crudo, dale unos segundos") : tr("burnt. eat it when golden", "quemado. comelo cuando esté dorado"));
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

// player.js manda la fuerza de cada golpe de la música; queda el más fuerte hasta el próximo cuadro.
document.addEventListener("beat", (event) => (beat = Math.max(beat, event.detail)));

// Todo vuelve a empezar junto al fuego, sin recargar: la música sigue. editor.js escucha "loop" para
// devolver el cursor a su lugar.
function wake(earned) {
  collapse = null;
  toast = 0;
  heat = 0;
  charring = 0;
  meteor = null;
  moment = null;
  reborn = true;
  if (earned) learned += 1;
  sparks.length = 0;
  notes.length = 0;
  clock();
  loopTime = 0;
  save();
  climbBox.scrollTo({ top: 0, behavior: "instant" });
  follow();
  document.dispatchEvent(new Event("loop"));
}

const ending = () => collapse || falling || document.body.classList.contains("supernova");

// El sol colapsa (2 s), queda un punto medio segundo y después el destello. La supernova que llega
// sola deja estrella; la de ":supernova" se adelantó.
function supernova(earned) {
  if (ending()) return;
  collapse = performance.now();
  say(tr("it ends. what you learned stays.", "se termina. lo que aprendiste queda."));
  setTimeout(() => {
    // el blanco nace del sol, o del borde de la pantalla más cercano a donde está
    document.body.style.setProperty("--nova-x", `${spots[SUN].x * SCALE}px`);
    document.body.style.setProperty("--nova-y", `${clamp(rowOf(spots[SUN].alt), 0, H) * SCALE}px`);
    document.body.classList.add("supernova");
    setTimeout(() => {
      collapse = null;
      if (still) wake(earned);
      else rebirth(earned, SUN);
      document.body.classList.remove("supernova");
    }, 3000);
  }, still ? 0 : 2500);
}
document.addEventListener("supernova", () => supernova(false));
if (!still) setInterval(() => progress() >= 1 && supernova(true), 1000);

// Llegar arriba de todo también termina el loop, y también deja estrella.
function fall() {
  if (ending()) return;
  if (still) return wake(true);
  rebirth(true, HOLE);
}

// El mismo final para los dos caminos. Desde la supernova ya está todo apagado: va directo a los recuerdos.
function rebirth(earned, origin) {
  const time = clock();
  const nova = origin === SUN;
  const { x, alt } = spots[origin];
  falling = { at: nova ? DUSK : 0, landed: false, nova, x, y: clamp(rowOf(alt), 0, H) };
  falling.shots = remember();
  document.body.classList.add("falling");
  let start = performance.now() - falling.at;
  let ticked = 0;
  // quien ya lo vio lo saltea con cualquier tecla o toque
  const skip = (e) => {
    if (!e.repeat && falling.at < MEMORIES) start = performance.now() - MEMORIES;
  };
  for (const name of ["keydown", "pointerdown"]) document.addEventListener(name, skip);
  const step = (now) => {
    falling.at = Math.max(0, now - start);
    if (falling.at < MEMORIES) {
      loopTime = time * (1 - ease(clamp((falling.at - DUSK) / (MEMORIES - DUSK), 0, 1)));
      draw();
      return requestAnimationFrame(step);
    }
    if (!falling.landed) {
      falling.landed = true;
      for (const name of ["keydown", "pointerdown"]) document.removeEventListener(name, skip);
      wake(earned);
      // empieza otro: el bosque ya no es el mismo
      buildLand();
      say(":e fogata");
    }
    if (falling.at > WRITTEN && !falling.saved) {
      falling.saved = true;
      say(tr(":w  a new loop, written ::)", ":w  un loop nuevo, escrito ::)"));
    }
    if (falling.at > DAWN - 500 && document.body.classList.contains("falling")) {
      document.body.classList.remove("falling");
    }
    if (falling.at > DAWN) {
      falling = null;
      return draw();
    }
    // el fuego sigue a su ritmo mientras se escribe
    if (now - ticked > 100) {
      ticked = now;
      tick();
    } else draw();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
document.addEventListener("fall", fall);
document.querySelector(".act.fall").addEventListener("click", fall);
// Seguir subiendo con la rueda desde el tope también cae.
let push = 0;
climbBox.addEventListener(
  "wheel",
  (event) => {
    if (event.deltaY >= 0 || height < Math.floor(top) - 1) return (push = 0);
    push -= event.deltaY;
    if (push < 600) return;
    push = 0;
    fall();
  },
  { passive: true },
);

// ":speed 10" desde editor.js: el loop corre más rápido; el fuego y lo demás siguen a su ritmo.
document.addEventListener("speed", (event) => {
  clock();
  loopSpeed = event.detail;
  draw();
});

document.addEventListener("visibilitychange", () => (document.hidden ? save() : draw()));
addEventListener("pagehide", save);
// la letra cambia el alto de los textos: se mide de nuevo cuando carga
document.fonts.ready.then(layout);
new ResizeObserver(layout).observe(climbBox);
// el español ocupa otro alto
document.addEventListener("lang", layout);
layout();
if (!still) setInterval(() => !document.hidden && !falling && tick(), 100);
