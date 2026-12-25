// Reproductor propio, siempre a la vista. Avisa por eventos, igual que el resto: "beat" lleva la fuerza
// del golpe a la fogata. Sin pista queda apagado. Al tenerla: archivo en static/ y
// TRACK = { src: "/pista.m4a", title: "nombre" }.
const TRACK = null;

const PIXEL = 3;
const COLORS = { played: "#f97316", hover: "#fed7aa", rest: "#57534e" };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const box = document.querySelector(".player");
const toggle = box.querySelector("button");
const canvas = box.querySelector("canvas");
const seek = box.querySelector("input");
const clock = box.querySelector(".clock");
const ctx = canvas.getContext("2d");
const audio = TRACK && new Audio();

let peaks = [];
let hover = -1;

// Onda en pixels: una columna por pico, lo que ya sonó en naranja. Sin picos queda una línea.
function draw() {
  const w = (canvas.width = Math.max(1, Math.floor(canvas.clientWidth / PIXEL)));
  const h = (canvas.height = Math.max(1, Math.floor(canvas.clientHeight / PIXEL)));
  const played = audio?.duration ? (audio.currentTime / audio.duration) * w : 0;
  for (let x = 0; x < w; x += 2) {
    const peak = peaks[Math.floor((x / w) * peaks.length)] ?? 0;
    const size = Math.max(1, Math.round(peak * h));
    ctx.fillStyle = x < played ? COLORS.played : x <= hover ? COLORS.hover : COLORS.rest;
    ctx.fillRect(x, Math.floor((h - size) / 2), 1, size);
  }
}

function setup() {
  box.querySelector(".track").textContent = TRACK.title;
  toggle.disabled = seek.disabled = false;
  audio.loop = true;
  // Al entrar solo se baja la duración; la pista entera, recién con el primer play.
  audio.preload = "metadata";

  let context = null;
  let analyser;
  let bins;

  // El navegador no deja crear audio antes de un gesto: se arma con el primer play.
  function connect() {
    context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.fftSize = 512;
    bins = new Uint8Array(analyser.frequencyBinCount);
    context.createMediaElementSource(audio).connect(analyser).connect(context.destination);
    loadPeaks().catch(() => {});
  }

  // Los picos salen del mismo archivo, así cambiar la pista no pide regenerar nada.
  async function loadPeaks() {
    const response = await fetch(TRACK.src);
    if (!response.ok) return;
    const samples = (await context.decodeAudioData(await response.arrayBuffer())).getChannelData(0);
    const size = Math.floor(samples.length / 120);
    const raw = Array.from({ length: 120 }, (_, i) => {
      let sum = 0;
      for (let j = i * size; j < (i + 1) * size; j++) sum += samples[j] ** 2;
      return Math.sqrt(sum / size);
    });
    const max = Math.max(...raw) || 1;
    peaks = raw.map((v) => v / max);
    draw();
  }

  function play() {
    if (!context) connect();
    context.resume();
    audio.play().catch(() => {});
  }

  function refresh() {
    toggle.classList.toggle("playing", !audio.paused);
    toggle.setAttribute("aria-label", audio.paused ? "play" : "pause");
    if (audio.duration) {
      seek.max = Math.floor(audio.duration);
      seek.value = Math.floor(audio.currentTime);
      clock.textContent = `${minutes(audio.currentTime)}/${minutes(audio.duration)}`;
      seek.setAttribute("aria-valuetext", clock.textContent.replace("/", " of "));
    }
    draw();
  }
  for (const name of ["play", "pause", "timeupdate", "seeked", "loadedmetadata"]) audio.addEventListener(name, refresh);
  audio.addEventListener("error", () => (clock.textContent = "can't open tape"));
  audio.src = TRACK.src;

  toggle.addEventListener("click", () => (audio.paused ? play() : audio.pause()));
  seek.addEventListener("input", () => {
    audio.currentTime = Number(seek.value);
    refresh();
  });
  // Con el foco acá las flechas adelantan la pista; si llegan a editor.js, las frena.
  seek.addEventListener("keydown", (e) => e.key !== ":" && e.stopPropagation());
  seek.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    hover = (e.clientX - canvas.getBoundingClientRect().left) / PIXEL;
    draw();
  });
  seek.addEventListener("pointerleave", () => {
    hover = -1;
    draw();
  });

  document.addEventListener("music", play);
  document.addEventListener("music-stop", () => {
    audio.pause();
    audio.currentTime = 0;
  });
  // Arranca con la primera interacción en cualquier lado; después manda lo que elija quien visita.
  // Los links no cuentan: se está yendo. El reproductor tampoco: tiene sus propios controles.
  const gestures = ["click", "keydown"];
  const first = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("a, .player")) return;
    play();
  };
  for (const name of gestures) document.addEventListener(name, first, { capture: true });
  // Recién al sonar se deja de escuchar: teclas como Esc no alcanzan para que el navegador lo permita.
  audio.addEventListener("play", () => gestures.forEach((name) => document.removeEventListener(name, first, { capture: true })), { once: true });

  // El golpe es cuánto saltan los graves sobre su promedio reciente: no hace falta saber el BPM.
  let average = 0;
  setInterval(() => {
    if (audio.paused || calm || !context) return;
    analyser.getByteFrequencyData(bins);
    const bass = (bins[0] + bins[1] + bins[2]) / 765;
    const beat = Math.min(1, Math.max(0, bass - average) * 4);
    average += (bass - average) * 0.2;
    document.dispatchEvent(new CustomEvent("beat", { detail: beat }));
  }, 50);
}

new ResizeObserver(draw).observe(canvas);
if (TRACK) setup();
