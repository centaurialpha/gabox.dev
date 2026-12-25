// Textos en los dos idiomas; el <head> de la home ya eligió cuál.
const tr = (en, es) => (document.documentElement.lang === "es" ? es : en);
// Las paradas van en el HTML de abajo hacia arriba; el buffer se numera como se ve, de arriba hacia abajo.
const climb = document.querySelector(".climb");
const stops = [...climb.querySelectorAll(".stop")].reverse();
const spoken = (el) => !el.lang || el.lang === document.documentElement.lang;
const linesOf = () => stops.flatMap((stop) => [...stop.querySelectorAll(".line")].filter(spoken));
let rows = linesOf();
const pos = document.querySelector(".pos");
const statusline = document.querySelector(".statusline");
const msg = document.querySelector(".msg");
const mode = document.querySelector(".statusline .mode");
const arrows = { ArrowLeft: "h", ArrowDown: "j", ArrowUp: "k", ArrowRight: "l" };

let row = rows.findIndex((r) => r.classList.contains("current"));
let col = rows[row].textContent.length - 1;
let want = col;
let lastKey = "";

const len = () => rows[row].textContent.length;

const moves = {
  h: () => (want = Math.max(col - 1, 0)),
  l: () => (want = Math.min(col + 1, len() - 1)),
  j: () => (row = Math.min(row + 1, rows.length - 1)),
  // Más arriba de la primera línea solo queda el agujero negro.
  k: () => (row ? (row -= 1) : document.dispatchEvent(new Event("fall"))),
  0: () => (want = 0),
  $: () => (want = Infinity),
  G: () => (row = rows.length - 1),
};

function textNodes(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

function cursorRange() {
  let rest = col;
  for (const node of textNodes(rows[row])) {
    if (rest < node.length) {
      const range = document.createRange();
      range.setStart(node, rest);
      range.setEnd(node, rest + 1);
      return range;
    }
    rest -= node.length;
  }
}

function caretAt(x, y) {
  if (document.caretPositionFromPoint) {
    const caret = document.caretPositionFromPoint(x, y);
    return caret && [caret.offsetNode, caret.offset];
  }
  const range = document.caretRangeFromPoint(x, y);
  return range && [range.startContainer, range.startOffset];
}

function renderLines() {
  rows.forEach((r, i) => {
    r.classList.toggle("current", i === row);
    r.dataset.ln = i === row ? i + 1 : Math.abs(i - row);
  });
  pos.textContent = `${row + 1}:${col + 1} All`;
}

renderLines();

let echoTimer;
const echo = (text) => {
  msg.textContent = text;
  statusline.classList.add("echo");
  clearTimeout(echoTimer);
  // tiempo para leerlo: 3 s como mínimo y más cuanto más largo
  echoTimer = setTimeout(() => statusline.classList.remove("echo"), Math.max(3000, 1500 + text.length * 60));
};
// campfire.js avisa cómo quedó el malvavisco.
document.addEventListener("echo", (event) => echo(event.detail));

// Etiquetas para lectores de pantalla: el inglés está en aria-label y el español en data-es-label.
const labels = [...document.querySelectorAll("[data-es-label]")].map((el) => [el, el.ariaLabel, el.dataset.esLabel]);
const label = () => labels.forEach(([el, en, es]) => (el.ariaLabel = tr(en, es)));
label();

// Cambia el idioma y lo recuerda. campfire.js y activity.js escuchan "lang".
function speak(lang) {
  document.documentElement.lang = lang;
  try {
    localStorage.setItem("lang", lang);
  } catch {
    // sin almacenamiento dura hasta cerrar la pestaña
  }
  label();
  // cada línea tiene su par en el otro idioma: el cursor queda en la misma
  rows = linesOf();
  want = Math.min(want, len() - 1);
  col = want;
  renderLines();
  document.dispatchEvent(new Event("lang"));
  return tr("english it is", "listo, en español");
}
document.querySelector(".lang").addEventListener("click", () => echo(speak(tr("es", "en"))));

function hurry(speed) {
  document.dispatchEvent(new CustomEvent("speed", { detail: speed }));
  return tr(`loop at ${speed}x`, `loop a ${speed}x`);
}

// Cmdline mínima.
const commands = {
  help: () => tr("k climbs, j goes down, G is home. try :play or :help supernova", "k sube, j baja, G vuelve al fuego. probá :play o :help supernova"),
  // player.js maneja la música; sin pista el reproductor está escondido.
  play: () => {
    document.dispatchEvent(new Event("music"));
    return document.querySelector(".player").hidden ? tr("no tape yet", "sin casete") : tr(":stop to stop", ":stop para frenar");
  },
  stop: () => {
    document.dispatchEvent(new Event("music-stop"));
    return "";
  },
  // Tampoco figuran en :help: lo que no entró en el recorrido. Aparecen con Tab después de "help ".
  "help edis": () => tr("a C IDE i wrote with Qt. there was also MPStress, a music player", "un IDE para C que hice con Qt. también hubo un reproductor, MPStress"),
  "help pycon": () => tr("i gave a talk, El Tour de PyQt. we built a web browser live", "di una charla, El Tour de PyQt. armamos un navegador web en vivo"),
  "help patches": () => tr("ÑuSat 6, 9-18, 19-22, 23-27 and 28-31. per aspera ad astra", "ÑuSat 6, 9-18, 19-22, 23-27 y 28-31. per aspera ad astra"),
  "help rice": () => tr("arch, qtile & dwm, st, nvim. my dwm and st are on github", "arch, qtile y dwm, st, nvim. mi dwm y mi st están en github"),
  "help supernova": () =>
    tr("every 22 minutes it all starts over. :supernova if you can't wait", "cada 22 minutos todo vuelve a empezar. :supernova si no podés esperar"),
  "help loop": () =>
    tr(
      "22 minutes: a fire, the stars, then it ends. you wake up knowing a bit more. :speed to hurry it",
      "22 minutos: un fuego, las estrellas y se termina. despertás sabiendo un poco más. :speed para apurarlo",
    ),
  "lang en": () => speak("en"),
  "lang es": () => speak("es"),
  supernova: () => {
    document.dispatchEvent(new Event("supernova"));
    return "";
  },
  speed: () => tr("try :speed 10, :speed 60 or :speed 1", "probá :speed 10, :speed 60 o :speed 1"),
  // Apura el loop sin tocar el resto de la escena. Tab después de "speed " muestra las opciones.
  "speed 1": () => hurry(1),
  "speed 10": () => hurry(10),
  "speed 60": () => hurry(60),
  q: () => "E37: No write since last change (add ! to override)",
};
let cmd = null;
// Lo que escribió el usuario, para que Tab recorra las coincidencias sin perder el prefijo.
let typed = "";
let tabIndex = -1;

const matches = () => (typed ? Object.keys(commands).filter((name) => name.startsWith(typed)) : []);
// En pantallas táctiles no hay Tab ni ":" a mano: con la cmdline vacía se sugiere "help", y tocar la
// sugerencia la acepta.
const touch = matchMedia("(hover: none)").matches;
const suggestion = () => (tabIndex !== -1 ? undefined : (matches()[0] ?? (touch && cmd === "" ? "help" : undefined)));

// Se escribe en un input oculto: así hay teclado en celular y qutebrowser/Vimium pasan a modo
// inserción en vez de comerse las teclas. Lo que se ve es msg, dibujado por renderCmd.
const cmdline = document.querySelector(".cmdline");
const input = document.createElement("input");
input.className = "cmd-input";
input.autocomplete = "off";
input.autocapitalize = "off";
input.spellcheck = false;
// iOS corrige y Android sugiere palabras aunque spellcheck esté apagado; "go" pone ese botón en el teclado.
input.setAttribute("autocorrect", "off");
input.enterKeyHint = "go";
input.setAttribute("aria-label", "command");
cmdline.append(input);

// Sugerencia en gris como fish: el resto de la primera coincidencia. Tab recorre, flecha derecha acepta.
// Como en vim, mientras se escribe el comando el cursor deja el buffer y pasa a la cmdline.
function renderCmd() {
  clearTimeout(echoTimer);
  statusline.classList.toggle("echo", cmd !== null);
  document.documentElement.classList.toggle("cmdmode", cmd !== null);
  mode.textContent = cmd === null ? "NOR" : "CMD";
  if (cmd === null) return;
  window.CSS.highlights?.delete("cursor");
  const rest = suggestion()?.slice(cmd.length) ?? "";
  const cursor = document.createElement("span");
  cursor.className = "cmd-cursor";
  cursor.textContent = rest[0] ?? " ";
  const ghost = document.createElement("span");
  ghost.className = "ghost";
  ghost.textContent = rest.slice(1);
  msg.replaceChildren(`:${cmd}`, cursor, ghost);
}

function openCmd() {
  cmd = typed = input.value = "";
  tabIndex = -1;
  input.focus();
  renderCmd();
}

function closeCmd() {
  cmd = null;
  input.blur();
  renderCmd();
}

const setCmd = (value) => {
  cmd = input.value = value;
  renderCmd();
};

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || cmd !== null || e.key !== ":") return;
  e.preventDefault();
  e.stopImmediatePropagation();
  openCmd();
});

cmdline.addEventListener("click", (e) => {
  if (cmd === null && !e.target.closest("a")) openCmd();
});

input.addEventListener("keydown", (e) => {
  // las teclas del comando no llegan al buffer (hjkl, gg, etc.)
  e.stopPropagation();
  const found = matches();
  if (e.key === "Enter") {
    e.preventDefault();
    // el teclado del celular puede poner mayúscula inicial o un espacio al final
    const name = cmd.trim().toLowerCase();
    closeCmd();
    const run = commands[name];
    // Un comando que devuelve "" no pisa lo que haya mostrado otro script (ej. :supernova).
    const out = run ? run() : `E492: Not an editor command: ${name}`;
    if (out) echo(out);
  } else if (e.key === "Escape" || (e.key === "Backspace" && !input.value)) {
    e.preventDefault();
    closeCmd();
  } else if (e.key === "Tab") {
    e.preventDefault();
    if (!found.length) return;
    tabIndex = (tabIndex + 1) % found.length;
    setCmd(found[tabIndex]);
  } else if (e.key === "ArrowRight" && tabIndex === -1 && found.length) {
    e.preventDefault();
    typed = found[0];
    setCmd(found[0]);
  }
});

// No se reescribe input.value acá: en Android el teclado está componiendo la palabra y pisarle el valor
// le rompe la composición, y lo escrito sale duplicado o cualquier cosa.
input.addEventListener("input", () => {
  typed = cmd = input.value;
  tabIndex = -1;
  renderCmd();
});

input.addEventListener("blur", () => cmd !== null && closeCmd());

// Tocar la sugerencia la acepta. Va en touchstart con preventDefault: si no, el toque le saca el foco
// al input y la cmdline se cierra antes del click.
msg.addEventListener(
  "touchstart",
  (e) => {
    const next = cmd === null ? undefined : suggestion();
    if (!next) return;
    e.preventDefault();
    typed = next;
    setCmd(next);
  },
  { passive: false },
);

if (!("highlights" in CSS)) {
  // Sin Highlight API: cursor fijo en su posición inicial.
  const span = document.createElement("span");
  span.className = "cursor";
  cursorRange().surroundContents(span);
} else {
  const cursor = new Highlight();
  const blinks = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer;

  const render = () => {
    col = Math.min(want, len() - 1);
    renderLines();
    cursor.clear();
    cursor.add(cursorRange());
    CSS.highlights.set("cursor", cursor);
    clearInterval(timer);
    if (!blinks) return;
    timer = setInterval(() => {
      // en modo comando el cursor vive en la cmdline: el del buffer queda apagado
      const cmdMode = document.documentElement.classList.contains("cmdmode");
      if (cmdMode || CSS.highlights.has("cursor")) CSS.highlights.delete("cursor");
      else CSS.highlights.set("cursor", cursor);
    }, 600);
  };

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Las flechas mueven igual, pero como kickstart.nvim piden usar hjkl.
    const key = arrows[e.key] ?? e.key;
    const gg = key === "g" && lastKey === "g";
    lastKey = gg ? "" : key;
    const move = gg ? () => (row = 0) : moves[key];
    if (!move) return;
    e.preventDefault();
    move();
    statusline.classList.remove("echo");
    render();
    reveal();
    if (e.key in arrows) echo(`Use ${key} to move!!`);
  });

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Viaje de una parada a otra, con la misma curva en todos los navegadores: arranca suave y frena suave.
  // Desde un gesto del dedo ya viene con envión, así que solo frena.
  let gliding = 0;
  const halt = () => {
    cancelAnimationFrame(gliding);
    gliding = 0;
  };
  const reveal = (thrown = false) => {
    halt();
    // mientras se cae manda campfire.js
    if (document.body.classList.contains("falling")) return;
    const box = rows[row].closest(".stop").getBoundingClientRect();
    const from = climb.scrollTop;
    const lowest = climb.clientHeight - climb.scrollHeight;
    const to = Math.min(0, Math.max(lowest, from + (box.top + box.bottom - climb.clientHeight) / 2));
    const far = Math.abs(to - from);
    if (far < 1) return;
    if (calm) return void (climb.scrollTop = to);
    const time = Math.min(1800, 600 + (300 * far) / climb.clientHeight) * (thrown ? 0.75 : 1);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / time));
      const eased = thrown ? 1 - (1 - t) ** 3 : t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      climb.scrollTop = from + (to - from) * eased;
      gliding = t < 1 ? requestAnimationFrame(step) : 0;
    };
    gliding = requestAnimationFrame(step);
  };
  document.addEventListener("loop", halt);
  const visit = (stop, thrown) => {
    row = rows.findIndex((r) => r.closest(".stop") === stop);
    render();
    reveal(thrown);
  };
  // Lo mismo que tocar k desde el fuego: sube a la primera parada.
  const lookUp = () => visit(stops.at(-2));
  for (const el of document.querySelectorAll('a[href="#orbit"], .pass')) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      // si llega al buffer, el cursor vuelve a la línea del link
      e.stopPropagation();
      visit(document.querySelector("#orbit"));
    });
  }
  document.querySelector(".act.up").addEventListener("click", lookUp);

  // Como en vim, el cursor nunca queda fuera de pantalla: al terminar el scroll pasa a la parada que se ve.
  const nearestStop = () => {
    const middle = climb.clientHeight / 2;
    const distance = (stop) => {
      const { top, bottom } = stop.getBoundingClientRect();
      return Math.abs((top + bottom) / 2 - middle);
    };
    return stops.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  };
  const settle = () => {
    const nearest = nearestStop();
    if (rows[row].closest(".stop") === nearest) return;
    row = rows.findIndex((r) => r.closest(".stop") === nearest);
    render();
  };
  // Con un timer y no con "scrollend", que falta en varios Safari.
  let settling;
  climb.addEventListener(
    "scroll",
    () => {
      clearTimeout(settling);
      settling = setTimeout(settle, 150);
    },
    { passive: true },
  );
  document.addEventListener("lang", render);

  // Acá la página empieza abajo de todo: a quien baja por costumbre se le muestra, una vez, para dónde es.
  let warned = false;
  const wrongWay = () => {
    if (warned) return;
    warned = true;
    echo(tr("nothing down there but roots. look up", "ahí abajo solo hay raíces. mirá para arriba"));
    lookUp();
  };
  const falling = () => document.body.classList.contains("falling");
  const travel = (next, thrown) => {
    if (falling()) return;
    if (next < 0) document.dispatchEvent(new Event("fall"));
    else if (next === stops.length) wrongWay();
    else visit(stops[next], thrown);
  };

  // Con la rueda o el trackpad, un gesto también es una parada. La inercia del trackpad sigue mandando
  // eventos cada vez más chicos: solo cuenta como gesto nuevo tras una pausa o si vuelve a empujar fuerte.
  let last = 0;
  let push = 0;
  let sum = 0;
  let armed = false;
  climb.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const delta = e.deltaY * [1, 40, 800][e.deltaMode];
      const size = Math.abs(delta);
      if (e.timeStamp - last > 220 || (size >= push && size >= 50)) {
        armed = true;
        sum = 0;
      }
      last = e.timeStamp;
      push = size;
      if (gliding) armed = false;
      if (!armed) return;
      sum += delta;
      if (Math.abs(sum) < 20) return;
      armed = false;
      travel(stops.indexOf(nearestStop()) + Math.sign(sum));
    },
    { passive: false },
  );

  // Espacio y AvPág avanzan igual, salvo que el foco esté en un control.
  const pages = { " ": -1, PageUp: -1, PageDown: 1 };
  document.addEventListener("keydown", (e) => {
    const way = pages[e.key];
    if (!way || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("a, button, input")) return;
    e.preventDefault();
    if (!gliding) travel(stops.indexOf(nearestStop()) + (e.shiftKey ? -way : way));
  });

  // Con el dedo, un gesto es una parada. scroll-snap no alcanza: si el gesto es corto vuelve a la misma.
  if (matchMedia("(hover: none)").matches) {
    climb.classList.add("paged");
    let drag = null;
    climb.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.pointerType !== "touch" || falling()) return;
      halt();
      drag = { y: e.clientY, top: climb.scrollTop, from: stops.indexOf(nearestStop()), moved: false };
    });
    climb.addEventListener("pointermove", (e) => {
      if (!drag || !e.isPrimary) return;
      const dy = e.clientY - drag.y;
      drag.moved ||= Math.abs(dy) > 8;
      if (drag.moved) climb.scrollTop = drag.top - dy;
    });
    const release = (e) => {
      if (!drag || !e.isPrimary) return;
      const { y, from, moved } = drag;
      drag = null;
      if (!moved) return;
      const dy = e.type === "pointercancel" ? 0 : e.clientY - y;
      // el dedo hacia abajo trae lo de arriba
      const next = Math.abs(dy) < 40 ? from : from - Math.sign(dy);
      if (next === from) reveal(true);
      else travel(next, true);
    };
    climb.addEventListener("pointerup", release);
    climb.addEventListener("pointercancel", release);
  }

  climb.addEventListener("click", (e) => {
    const [node, offset] = caretAt(e.clientX, e.clientY) ?? [];
    const target = node ? rows.findIndex((r) => r.contains(node)) : -1;
    if (target === -1 || node.nodeType !== Node.TEXT_NODE) return;
    const nodes = textNodes(rows[target]);
    const before = nodes.slice(0, nodes.indexOf(node)).reduce((sum, n) => sum + n.length, 0);
    row = target;
    want = Math.min(before + offset, len() - 1);
    render();
  });

  // Después de la supernova todo vuelve a empezar, el cursor también.
  const start = { row, want };
  document.addEventListener("loop", () => {
    ({ row, want } = start);
    render();
    echo(tr("the loop starts again ::)", "el loop empieza de nuevo ::)"));
  });

  render();
  climb.focus({ preventScroll: true });
}
