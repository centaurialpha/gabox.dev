// Fila "github" del fetch: una barra por semana del último año.
const BAR = 2;
const GAP = 1;
const HEIGHT = 18;

const row = document.querySelector(".activity");
const weeks = new Map();
let total = 0;
for (const [, date, count] of row.dataset.days.matchAll(/(\d{4}-\d\d-\d\d):(\d+|No)\b/g)) {
  // las semanas arrancan el domingo, como en GitHub; el 1/1/1970 fue jueves
  const week = Math.floor((Date.parse(date) / 86_400_000 + 4) / 7);
  const contributions = Number(count) || 0;
  weeks.set(week, (weeks.get(week) ?? 0) + contributions);
  total += contributions;
}

if (total) {
  const canvas = row.querySelector("canvas");
  const first = Math.min(...weeks.keys());
  const max = Math.max(...weeks.values());
  canvas.width = weeks.size * (BAR + GAP) - GAP;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  for (const [week, count] of weeks) {
    // raíz cuadrada: una semana muy cargada no aplasta a las demás
    const size = count ? Math.max(3, Math.round(Math.sqrt(count / max) * HEIGHT)) : 1;
    ctx.fillStyle = count ? "#f97316" : "#57534e";
    ctx.fillRect((week - first) * (BAR + GAP), HEIGHT - size, BAR, size);
  }
  const describe = () => {
    const es = document.documentElement.lang === "es";
    row.querySelector("span").textContent = `${total}/${es ? "año" : "year"}`;
    row.querySelector("a").ariaLabel = es ? `${total} contribuciones en GitHub en el último año` : `${total} GitHub contributions in the last year`;
  };
  describe();
  document.addEventListener("lang", describe);
} else row.remove();
