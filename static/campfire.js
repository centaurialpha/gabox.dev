// Fogata pixel art, logo del fetch. El malvavisco se tuesta solo; comerlo dorado revela la foto.
const button = document.querySelector(".campfire");
const logo = button.parentElement;
const canvas = button.querySelector("canvas");
const ctx = canvas.getContext("2d");
// El escenario se dibuja a media resolución (pixels de 2x2); el viajero, a resolución completa.
const W = canvas.width / 2;
// La escena mide 28px de alto; si el canvas es más alto, lo que sobra es cielo.
const SKY = canvas.height / 2 - 28;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (n) => Math.floor(Math.random() * n);

const TOAST = ["#fafaf9", "#fef3c7", "#fcd34d", "#d97706", "#92400e", "#1c1917"];
const FLAME = ["#fde047", "#f97316", "#dc2626"];
const FIRE_X = 27;
const FIRE_HEIGHTS = [2, 4, 6, 7, 6, 4, 2];

const stars = Array.from({ length: 16 + SKY / 2 }, () => [rand(W), rand(12 + SKY) - SKY]);
const sparks = [];
let toast = 0;
let heat = 0;
let charring = 0;
let nova = null;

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

function sky() {
  for (const [x, y] of stars) px(x, y, rand(12) ? "#52525b" : "#a1a1aa");
  // planetita con anillo
  const py = 4 - SKY / 2;
  px(51, py, "#475569", 4, 4);
  px(50, py + 1, "#475569", 6, 2);
  line(48, py + 3, 57, py, "#64748b");
  if (!nova) return;
  const r = nova.t < 6 ? nova.t >> 1 : Math.max(0, 3 - ((nova.t - 6) >> 2));
  const color = nova.t < 10 ? "#e0f2fe" : "#7dd3fc";
  line(nova.x - r, nova.y, nova.x + r, nova.y, color);
  line(nova.x, nova.y - r, nova.x, nova.y + r, color);
}

// Viajero sentado mirando al fuego, a resolución completa. L es la luz del fuego sobre el traje;
// R, el reflejo en el visor. Las filas se completan con "." a la derecha.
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
const HAND = [27, 36];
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
};

// Cambia entre el escenario (escala 2) y el viajero (escala 1), con el mismo corrimiento de cielo.
const lowRes = () => ctx.setTransform(2, 0, 0, 2, 0, SKY * 2);
const highRes = () => ctx.setTransform(1, 0, 0, 1, 0, SKY * 2);

function traveler() {
  // tronco donde está sentado
  px(7, 22, "#92400e", 9, 1);
  px(7, 23, "#78350f", 9, 2);
  highRes();
  TRAVELER.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === ".") return;
      const color = ch === "R" ? FLAME[rand(2)] : ch === "L" ? (rand(4) ? "#fdba74" : "#fb923c") : SUIT[ch];
      px(10 + c, 23 + r, color);
    });
  });
}

function fire() {
  px(24, 26, rand(3) ? "#431407" : "#7c2d12", 12, 1);
  line(25, 25, 34, 24, "#78350f");
  line(25, 24, 34, 25, "#57534e");
  FIRE_HEIGHTS.forEach((base, i) => {
    const h = base + (still ? 0 : rand(3));
    for (let j = 0; j < h; j++) {
      const color = j >= h - 1 ? FLAME[2] : j >= h / 2 ? FLAME[1] : FLAME[0];
      px(FIRE_X + i, 23 - j, color);
    }
  });
  for (const s of sparks) px(s.x, s.y, "#fbbf24");
}

function marshmallow() {
  // el palito va fino, a resolución completa, igual que el viajero
  line(HAND[0], HAND[1], 56, 26, "#a16207");
  lowRes();
  px(28, 12, TOAST[toast], 3, 2);
  if (charring > 15) px(28 + rand(3), 11 - rand(2), FLAME[rand(3)]);
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  lowRes();
  sky();
  px(0, 26, "#27272a", W, 1);
  fire();
  traveler();
  marshmallow();
}

function tick() {
  if (rand(3) === 0) sparks.push({ x: FIRE_X + 2 + rand(3), y: 17, life: 4 + rand(6) });
  for (const s of sparks) {
    s.y -= 1;
    s.x += rand(3) - 1;
    s.life -= 1;
  }
  sparks.splice(0, sparks.length, ...sparks.filter((s) => s.life > 0));

  // cada 2 s se tuesta un punto; al quinto se prende fuego
  if (toast < TOAST.length - 1 && ++heat % 20 === 0 && ++toast === TOAST.length - 1) charring = 30;
  if (charring > 0 && --charring === 0) toast = 0;

  // de vez en cuando explota una estrella lejana
  if (!nova && rand(400) === 0) nova = { x: 4 + rand(40), y: 2 + rand(8 + SKY) - SKY, t: 0 };
  if (nova && ++nova.t > 22) nova = null;

  draw();
}

const golden = (t) => t === 2 || t === 3;

// Click: comerse el malvavisco. Sin animación no se tuesta solo: cada click tuesta un punto.
button.addEventListener("click", () => {
  if (charring > 0) return;
  if (still) toast += 1;
  const perfect = golden(toast);
  if (perfect) logo.classList.add("face");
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

logo.querySelector(".profile").addEventListener("click", () => logo.classList.remove("face"));

// Solo anima si la escena está en pantalla y la pestaña visible: ahorra batería en celular.
let onScreen = true;
new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting)).observe(canvas);

draw();
if (!still) setInterval(() => onScreen && !document.hidden && tick(), 100);

// Cada 22 minutos el sol explota y todo vuelve a empezar, sin recargar: la música sigue.
// ":supernova" lo adelanta. editor.js escucha "loop" para devolver el cursor a su lugar.
const LOOP_MS = 22 * 60 * 1000;
let loopTimer;

function supernova() {
  if (document.body.classList.contains("supernova")) return;
  clearTimeout(loopTimer);
  document.body.classList.add("supernova");
  setTimeout(() => {
    toast = 0;
    heat = 0;
    charring = 0;
    nova = null;
    sparks.length = 0;
    logo.classList.remove("face");
    draw();
    document.body.classList.remove("supernova");
    document.dispatchEvent(new Event("loop"));
    if (!still) loopTimer = setTimeout(supernova, LOOP_MS);
  }, 3000);
}
document.addEventListener("supernova", supernova);
if (!still) loopTimer = setTimeout(supernova, LOOP_MS);
