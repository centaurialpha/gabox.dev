# /// script
# requires-python = ">=3.12"
# dependencies = ["matplotlib"]
# ///
"""
Genera los gráficos del post proyeccion-stock-sangre.

Corre los métodos reales de Hemara (forecast.py) sobre datos de ejemplo.
Uso: uv run scripts/graficos_proyeccion.py [ruta a forecast.py]
"""

import importlib.util
import random
import sys
from dataclasses import dataclass
from datetime import (
    date,
    timedelta,
)
from pathlib import Path
from types import ModuleType

import matplotlib as mpl
import matplotlib.pyplot as plt
from matplotlib.axes import Axes
from matplotlib.figure import Figure
from matplotlib.patches import Patch
from matplotlib.ticker import FuncFormatter

FORECAST = Path.home() / "projects/hemara/backend/apps/stock/forecast.py"
OUT = Path(__file__).resolve().parent.parent / "content/blog/proyeccion-stock-sangre"
TODAY = date(2026, 12, 11)
HISTORY = 120
AHEAD = 14
STOCK_TODAY = 36
MINIMUM = 15
# Semilla con la que los datos de ejemplo se comportan como cuenta el post.
SEED = 2

BG = "#121212"
FG = "#d1d5db"
MUTED = "#6b7280"
GRID = "#2a2a2a"
BLUE = "#7aa2f7"
GRAY = "#5c5c5c"
GREEN = "#9ece6a"
RED = "#f7768e"
WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]


@dataclass(frozen=True)
class Series:
    """
    Consumo diario de un grupo con el día de la semana de cada día.
    """

    consumption: list[int]
    days: list[int]
    dates: list[date]


def load_forecast(path: Path) -> ModuleType:
    """
    Importa forecast.py de Hemara desde su ruta, sin instalar el proyecto.
    """
    spec = importlib.util.spec_from_file_location("forecast", path)
    if spec is None or spec.loader is None:
        raise SystemExit(f"no se pudo cargar {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def sample(rng: random.Random) -> Series:
    """
    Historia de HISTORY días hasta ayer: 3 o 4 bolsas entre semana, 1 o 2 el
    sábado y 0 o 1 el domingo, como describe el post.
    """
    by_weekday = [[3, 4]] * 5 + [[1, 2], [0, 1]]
    dates = [TODAY - timedelta(days=HISTORY - i) for i in range(HISTORY)]
    days = [d.weekday() for d in dates]
    return Series([rng.choice(by_weekday[d]) for d in days], days, dates)


def sample_rare(rng: random.Random) -> Series:
    """
    Historia de un grupo raro: casi siempre cero y cada tanto una o dos bolsas.
    """
    dates = [TODAY - timedelta(days=HISTORY - i) for i in range(HISTORY)]
    consumption = [rng.choice([1, 1, 2]) if rng.random() < 0.15 else 0 for _ in dates]
    return Series(consumption, [d.weekday() for d in dates], dates)


def setup() -> None:
    """
    Estilo oscuro como el blog, con fondo sólido para que se lea al compartir el link.
    """
    mpl.rcParams.update(
        {
            "figure.facecolor": BG,
            "axes.facecolor": BG,
            "savefig.facecolor": BG,
            "axes.edgecolor": MUTED,
            "axes.labelcolor": MUTED,
            "axes.titlecolor": FG,
            "axes.titlesize": 14,
            "axes.titlelocation": "left",
            "axes.titlepad": 12,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "axes.grid": True,
            "axes.grid.axis": "y",
            "grid.color": GRID,
            "xtick.color": MUTED,
            "ytick.color": MUTED,
            "text.color": FG,
            "font.family": ["Iosevka", "DejaVu Sans Mono"],
            "font.size": 13,
            "legend.frameon": False,
            "legend.labelcolor": FG,
        }
    )


def save(fig: Figure, name: str) -> None:
    """
    Guarda el gráfico en la carpeta del post a 2x para pantallas densas, con
    coma decimal en el eje Y.
    """
    comma = FuncFormatter(lambda v, _: f"{v:g}".replace(".", ","))
    for ax in fig.axes:
        ax.yaxis.set_major_formatter(comma)
    fig.savefig(OUT / name, dpi=160, bbox_inches="tight", pad_inches=0.25)
    plt.close(fig)


def mondays(ax: Axes, dates: list[date]) -> None:
    """
    Marca en el eje X solo los lunes, con su fecha en dos renglones para que no se pisen.
    """
    ticks = [i for i, d in enumerate(dates) if d.weekday() == 0]
    ax.set_xticks(ticks, [f"lun\n{dates[i].day}/{dates[i].month}" for i in ticks])


def plot_series(s: Series) -> None:
    """
    Consumo de las últimas seis semanas, con el fin de semana en otro color.
    """
    n = 42
    values, days, dates = s.consumption[-n:], s.days[-n:], s.dates[-n:]
    colors = [GRAY if d >= 5 else BLUE for d in days]
    fig, ax = plt.subplots(figsize=(7.5, 3.4))
    ax.bar(range(n), values, color=colors, width=0.8)
    ax.set_title("O+: bolsas que salieron cada día, últimas 6 semanas")
    ax.set_ylabel("bolsas por día")
    mondays(ax, dates)
    ax.legend(
        handles=[
            Patch(color=BLUE, label="lunes a viernes"),
            Patch(color=GRAY, label="sábado y domingo"),
        ],
        loc="upper left",
        bbox_to_anchor=(0, -0.24),
        ncol=2,
    )
    save(fig, "serie.png")


def plot_exam(
    fc: ModuleType, groups: dict[str, Series]
) -> dict[str, tuple[str, float | None, dict[str, float]]]:
    """
    Error de cada método en el examen, un panel por grupo, con el elegido resaltado.
    Devuelve por grupo el método elegido, su skill y los errores.
    """
    short = [
        "promedio mes",
        "promedio por día",
        "suavizado",
        "suavizado por día",
        "TSB",
    ]
    fig, axes = plt.subplots(1, len(groups), figsize=(7.5, 3.6))
    results = {}
    for ax, (name, s) in zip(axes, groups.items(), strict=True):
        result = fc.forecast(
            s.consumption,
            s.days,
            [(TODAY + timedelta(days=i)).weekday() for i in range(AHEAD)],
        )
        results[name] = (result.method, result.skill, result.scores)
        keys = list(fc.METHODS)
        errors = [result.scores[k] for k in keys]
        bars = ax.bar(
            short, errors, color=[GREEN if k == result.method else GRAY for k in keys]
        )
        ax.bar_label(
            bars,
            [f"{e:.2f}".replace(".", ",") for e in errors],
            color=FG,
            fontsize=11,
            padding=3,
        )
        ax.set_title(name)
        ax.tick_params(axis="x", labelsize=9.5, rotation=30)
        plt.setp(ax.get_xticklabels(), ha="right", rotation_mode="anchor")
        ax.margins(y=0.15)
    axes[0].set_ylabel("error medio (bolsas por día)")
    fig.legend(
        handles=[
            Patch(color=GREEN, label="elegido"),
            Patch(color=GRAY, label="resto"),
        ],
        loc="upper left",
        bbox_to_anchor=(0.06, 0.0),
        ncol=2,
    )
    fig.tight_layout()
    save(fig, "examen.png")
    return results


def plot_consumption(fc: ModuleType, s: Series) -> None:
    """
    Lo que salió las últimas 4 semanas, lo que había pronosticado el modelo el día
    anterior y el pronóstico de los próximos días.
    """
    future_dates = [TODAY + timedelta(days=i) for i in range(AHEAD)]
    result = fc.forecast(s.consumption, s.days, [d.weekday() for d in future_dates])
    past = fc.TEST_DAYS
    fig, ax = plt.subplots(figsize=(7.5, 3.6))
    ax.bar(
        range(past), s.consumption[-past:], color=GRAY, width=0.8, label="lo que salió"
    )
    ax.plot(
        range(past),
        result.fitted,
        color=BLUE,
        lw=2,
        label="lo que pronosticó el día anterior",
    )
    future_x = range(past, past + AHEAD)
    ax.plot(future_x, result.daily, color=BLUE, lw=2, ls="--", label="pronóstico")
    ax.axvline(past - 0.5, color=MUTED, lw=1)
    ax.text(past - 0.2, ax.get_ylim()[1] * 0.95, "hoy", color=MUTED, va="top")
    ax.set_title(f"O+: pronóstico contra lo que salió ({result.label.lower()})")
    ax.set_ylabel("bolsas por día")
    mondays(ax, s.dates[-past:] + future_dates)
    handles, labels = ax.get_legend_handles_labels()
    order = [2, 0, 1]
    ax.legend(
        [handles[i] for i in order],
        [labels[i] for i in order],
        loc="upper left",
        bbox_to_anchor=(0, -0.24),
        ncol=2,
    )
    save(fig, "consumo.png")


def plot_stock(fc: ModuleType, s: Series) -> int | None:
    """
    Stock de hoy menos el consumo previsto acumulado, con la franja y el mínimo.
    Devuelve en cuántos días cruza el mínimo, o None si no lo cruza.
    """
    future_dates = [TODAY + timedelta(days=i) for i in range(AHEAD)]
    result = fc.forecast(s.consumption, s.days, [d.weekday() for d in future_dates])

    def project(daily: list[float]) -> list[float]:
        stock, out = float(STOCK_TODAY), [float(STOCK_TODAY)]
        for x in daily:
            stock -= x
            out.append(stock)
        return out

    # Sin pedidos ni reservas: demand solo acumula lo previsto y cada borde.
    no_orders = [0.0] * AHEAD
    expected, low, high = (
        project(fc.demand(result.daily, no_orders, {}, {}, edge))
        for edge in (None, result.high, result.low)
    )
    x = range(AHEAD + 1)
    fig, ax = plt.subplots(figsize=(7.5, 3.6))
    ax.fill_between(
        x, low, high, color=BLUE, alpha=0.18, lw=0, label="franja (80% nominal)"
    )
    ax.plot(x, expected, color=BLUE, lw=2.2, label="stock proyectado")
    ax.axhline(MINIMUM, color=RED, lw=1.5, ls=":", label="mínimo del centro")
    crossing = next((i for i, v in enumerate(expected) if v < MINIMUM), None)
    if crossing is not None:
        ax.annotate(
            f"cruza el mínimo\nen {crossing} días",
            xy=(crossing, expected[crossing]),
            xytext=(crossing + 1.5, MINIMUM + 8),
            color=RED,
            arrowprops={"arrowstyle": "-", "color": RED},
        )
    ax.set_title("O+: stock de hoy menos el consumo previsto")
    ax.set_ylabel("bolsas en stock")
    ax.set_ylim(bottom=0)
    labels = [
        f"{WEEKDAYS[d.weekday()]} {d.day}"
        for d in (TODAY + timedelta(days=i) for i in x)
    ]
    ax.set_xticks(list(x)[::2], labels[::2])
    ax.legend(loc="upper left", bbox_to_anchor=(0, -0.14), ncol=2)
    save(fig, "stock.png")
    return crossing


def main() -> None:
    """
    Genera los cuatro gráficos e imprime los números que cita el post.
    """
    fc = load_forecast(Path(sys.argv[1]) if len(sys.argv) > 1 else FORECAST)
    setup()
    rng = random.Random(SEED)
    positive = sample(rng)
    negative = sample_rare(rng)
    plot_series(positive)
    scores = plot_exam(fc, {"O+": positive, "AB-": negative})
    plot_consumption(fc, positive)
    crossing = plot_stock(fc, positive)

    last_month = positive.consumption[-30:]
    print(f"O+ promedio del último mes: {sum(last_month) / len(last_month):.2f}")
    for name, (method, skill, s) in scores.items():
        print(
            f"{name}: elegido {method} ({s.get(method, float('nan')):.2f}), "
            f"promedio {s[fc.BASELINE]:.2f}, skill {skill and round(skill, 2)}"
        )
    print(f"cruza el mínimo en {crossing} días")


if __name__ == "__main__":
    main()
