// Mermaid y KaTeX se cargan solo si la página los usa.

async function renderDiagrams() {
  const nodes = document.querySelectorAll(".mermaid");
  if (!nodes.length) return;
  const { default: mermaid } = await import(
    "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs"
  );
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    themeVariables: {
      darkMode: true,
      background: "#121212",
      primaryColor: "#1c1c1c",
      primaryTextColor: "#e1e1e1",
      primaryBorderColor: "#f97316",
      lineColor: "#fed7aa",
      secondaryColor: "#1c1c1c",
      tertiaryColor: "#1c1c1c",
      fontFamily: "Iosevka, monospace",
    },
  });
  await mermaid.run({ nodes });
}

async function renderMath() {
  const nodes = document.querySelectorAll(".math, .math-inline");
  if (!nodes.length) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css";
  document.head.append(css);
  const { default: katex } = await import("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.mjs");
  for (const node of nodes) {
    katex.render(node.textContent, node, {
      displayMode: node.classList.contains("math"),
      throwOnError: false,
    });
  }
}

// Click en una imagen o diagrama: lo abre en grande. Esc o click cierra.
const zoom = document.createElement("dialog");
zoom.className = "zoom";
zoom.addEventListener("click", () => zoom.close());
document.body.append(zoom);

function openZoom(el) {
  const copy = el.cloneNode(true);
  copy.removeAttribute("style");
  copy.removeAttribute("tabindex");
  zoom.replaceChildren(copy);
  zoom.showModal();
}

function zoomTarget(target) {
  return target.closest(".prose img, .prose pre.mermaid svg");
}

document.addEventListener("click", (e) => {
  const el = zoomTarget(e.target);
  if (el && !zoom.contains(el)) openZoom(el);
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const el = zoomTarget(e.target);
  if (el && !zoom.contains(el)) openZoom(el);
});

document.querySelectorAll(".prose img").forEach((img) => (img.tabIndex = 0));

renderDiagrams().then(() =>
  document.querySelectorAll(".prose pre.mermaid svg").forEach((svg) => (svg.tabIndex = 0)),
);
renderMath();

// Posición en la statusline, como vim: Top, Bot, All o porcentaje.
const pos = document.querySelector(".statusline .pos");

function updatePos() {
  const max = document.documentElement.scrollHeight - innerHeight;
  if (max <= 0) pos.textContent = "All";
  else if (scrollY <= 0) pos.textContent = "Top";
  else if (scrollY >= max - 1) pos.textContent = "Bot";
  else pos.textContent = `${Math.round((scrollY / max) * 100)}%`;
}

addEventListener("scroll", updatePos, { passive: true });
addEventListener("resize", updatePos);
updatePos();

// q sale, como en man: va adonde apunta el link de la cmdline.
document.addEventListener("keydown", (e) => {
  if (e.key !== "q" || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".zoom[open]")) return;
  location.href = document.querySelector(".quit").href;
});
