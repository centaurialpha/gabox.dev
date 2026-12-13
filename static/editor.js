const rows = [...document.querySelectorAll(".about p:not(.eob)")];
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
  k: () => (row = Math.max(row - 1, 0)),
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

// Cmdline mínima.
const commands = {
  help: () => "try :play or :help supernova",
  // campfire.js abre el reproductor de Spotify.
  play: () => {
    document.dispatchEvent(new Event("music"));
    return '"timber-hearth" :stop to close';
  },
  stop: () => {
    document.querySelector(".player")?.remove();
    return "";
  },
  "help supernova": () => "every 22 minutes it all starts over. :supernova if you can't wait",
  // No figura en :help; aparece con Tab después de "help ".
  "help loop": () => "22 minutes: a fire, the stars, then it ends. you wake up knowing a bit more. :speed to hurry it",
  supernova: () => {
    document.dispatchEvent(new Event("supernova"));
    return "";
  },
  speed: () => "try :speed 10, :speed 60 or :speed 1",
  // Apura el loop sin tocar el resto de la escena. Tab después de "speed " muestra las opciones.
  "speed 1": () => {
    document.dispatchEvent(new CustomEvent("speed", { detail: 1 }));
    return "loop at normal speed";
  },
  "speed 10": () => {
    document.dispatchEvent(new CustomEvent("speed", { detail: 10 }));
    return "loop at 10x";
  },
  "speed 60": () => {
    document.dispatchEvent(new CustomEvent("speed", { detail: 60 }));
    return "loop at 60x";
  },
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
    // Como kickstart.nvim: las flechas no mueven, piden usar hjkl.
    if (e.key in arrows) {
      e.preventDefault();
      echo(`Use ${arrows[e.key]} to move!!`);
      return;
    }
    const key = e.key;
    const gg = key === "g" && lastKey === "g";
    lastKey = gg ? "" : key;
    const move = gg ? () => (row = 0) : moves[key];
    if (!move) return;
    e.preventDefault();
    move();
    statusline.classList.remove("echo");
    render();
  });

  document.querySelector(".about").addEventListener("click", (e) => {
    const [node, offset] = caretAt(e.clientX, e.clientY) ?? [];
    const target = rows.findIndex((r) => r.contains(node));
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
    echo("the loop starts again ::)");
  });

  render();
}
