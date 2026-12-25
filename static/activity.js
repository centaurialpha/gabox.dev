// Contribuciones de GitHub: una columna por semana del último año, como fuegos en fila. Cada cuadradito
// es un escalón; cuanto más alta la semana, más clara la punta.
const CELL = 2;
const GAP = 1;
const COLORS = ["#7c2d12", "#c2410c", "#f97316", "#fbbf24", "#fef9c3"];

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
  const step = CELL + GAP;
  canvas.width = weeks.size * step - GAP;
  canvas.height = COLORS.length * step - GAP;
  const ctx = canvas.getContext("2d");
  for (const [week, count] of weeks) {
    // raíz cuadrada: una semana muy cargada no aplasta a las demás
    const cells = Math.ceil(Math.sqrt(count / max) * COLORS.length);
    for (let i = 0; i < Math.max(1, cells); i++) {
      ctx.fillStyle = cells ? COLORS[i] : "#3a3438";
      ctx.fillRect((week - first) * step, canvas.height - CELL - i * step, CELL, CELL);
    }
  }
  const describe = () => {
    const es = document.documentElement.lang === "es";
    row.querySelector("span").textContent = `${total}/${es ? "año" : "year"}`;
    row.querySelector("a").ariaLabel = es ? `${total} contribuciones en GitHub en el último año` : `${total} GitHub contributions in the last year`;
  };
  describe();
  document.addEventListener("lang", describe);
} else row.remove();
