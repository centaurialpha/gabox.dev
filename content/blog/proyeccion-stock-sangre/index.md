+++
title = "proyección de stock de sangre con machine learning"
description = "cómo Hemara se anticipa"
date = 2026-12-11
[extra]
image = "stock.png"
[taxonomies]
tags = ["python", "machine-learning", "hemara"]
+++

> **Disclaimer:** los gráficos usan datos de ejemplo, las capturas son de un entorno de prueba y algunos fragmentos de código están simplificados.

> **Actualización (19 de diciembre de 2026):** desde que escribí este artículo, ajusté cómo se elige el modelo y cómo se calcula la franja, y sumé el uso de pedidos y reservas. Los gráficos están regenerados con el cálculo actual. Las capturas de Hemara son de la pantalla actual, con otros datos de prueba.

Hace un tiempo que venimos trabajando[^marisel] en [Hemara](https://hemara.ar), un sistema de medicina transfusional pensado para bancos de sangre y servicios de hemoterapia. La idea es saber en todo momento dónde está cada bolsa y qué pasó, etc etc.

Una de las partes que más disfruté hacer fue la proyección de stock.

## el problema

Cada servicio define un stock mínimo por grupo sanguíneo. Si `O+` baja de, por ejemplo, 15 bolsas, hay que convocar donantes o pedirle a otro centro, y eso lleva tiempo. Si te enterás el jueves de que el viernes no vas a tener `O+`, ya es tarde.

Por eso sirve saber con anticipación si algún grupo va a quedar corto, por ejemplo, esta semana.

La proyección de stock combina el consumo esperado con los pedidos y reservas conocidos, y simula las salidas y los vencimientos día por día. Las bolsas reservadas ya no están disponibles, así que no se descuentan dos veces. En el cálculo también importa cuánto queda por salir hoy, según el horario habitual del servicio.

La parte difícil sigue siendo estimar cuánto se va a usar cada día. Para eso, el sistema usa la historia de consumo de cada centro. Le digo machine learning, pero no hay redes neuronales. Son métodos estadísticos clásicos, y el sistema evalúa cuál usar con datos que no vio.

La cuenta simplificada del stock de mañana sería:

```
stock de mañana = stock disponible hoy - lo que se calcula que va a salir
```


## cómo es el consumo

Este es el consumo de `O+` de un centro durante seis semanas:

![consumo diario de O+, con los fines de semana en gris](serie.png)

Entre semana salen 3 o 4 bolsas y el domingo casi ninguna, porque las cirugías programadas son de lunes a viernes. Un promedio de 2,7 por día da bien el total de la semana, pero día por día queda lejos. Para un domingo da 2,7 y sale 0 o 1.

Además, no todos los grupos se comportan igual. `AB-` sale cada tanto, con muchos días en cero y de repente una o dos bolsas. En ese caso buscar un patrón semanal no tiene mucho sentido.

## cinco modelos simples

En lugar de un modelo grande, Hemara usa cinco modelos simples:

| modelo | qué hace |
|---|---|
| promedio del último mes | suma 30 días y divide por 30 |
| promedio por día de la semana | para los lunes, el promedio de los últimos lunes |
| suavizado exponencial | un promedio que le da más peso a los últimos días |
| suavizado por día de la semana | los dos anteriores juntos, un [Holt-Winters](https://otexts.com/fpp3/holt-winters.html) sin tendencia |
| TSB | para consumo intermitente, como `AB-` |

Están escritos en Python puro, sin numpy ni pandas. Cada uno es una función que recibe la historia y devuelve el pronóstico. Por ejemplo, el del día de la semana:

```python
def weekday_average(train: list[int], days: list[int], future: list[int]) -> list[float]:
    by_weekday = _by_weekday(train, days)
    overall = _mean(train[-30:])
    return [by_weekday.get(weekday, overall) for weekday in future]
```

`days` y `future` traen el día de la semana de cada fecha (0 es lunes y 6 es domingo). Eso permite tratar los feriados como domingos. En un lunes feriado casi no hay transfusiones, y si lo contara como lunes bajaría el promedio de todos los lunes. Los feriados salen de la librería [holidays](https://pypi.org/project/holidays/).

El que más me gusta es TSB (Teunter, Syntetos y Babai[^tsb]). En lugar de promediar una serie llena de ceros, calcula por separado cuántas bolsas salen los días que hay consumo y con qué frecuencia hay consumo, y multiplica las dos cosas:

```python
def intermittent(train: list[int], days: list[int], future: list[int]) -> list[float]:
    nonzero = [bags for bags in train if bags > 0]
    if not nonzero:
        return [0.0] * len(future)
    size = _mean(nonzero)
    probability = len(nonzero) / len(train)
    alpha, beta = 0.1, 0.1
    for bags in train:
        if bags > 0:
            size = alpha * bags + (1 - alpha) * size
            probability = beta + (1 - beta) * probability
        else:
            probability = (1 - beta) * probability
    return [probability * size] * len(future)
```

## el examen

Tener cinco modelos no sirve de mucho si no sabés cuál usar. Por eso el sistema elige solo, para cada grupo de cada centro, según su propia historia.

Para elegir, les toma un examen con preguntas cuya respuesta ya conoce. En la literatura se lo llama [*rolling-origin backtest*](https://otexts.com/fpp3/tscv.html)[^tashman].

El sistema vuelve cuatro semanas atrás y hace de cuenta que es ese día. Le pide a cada modelo que calcule la semana siguiente con lo que se sabía hasta ahí, mira lo que salió y anota el error. Después avanza un día y repite hasta la última semana que ya se puede comparar. Gana el que menos se equivocó.

En código queda así. En la versión actual, el promedio mensual sigue siendo la referencia. Otro método queda elegido solo si reduce el error al menos un 5%; una diferencia menor se considera demasiado chica para justificar el cambio.

```python
def backtest(history: list[int], days: list[int], method: Method) -> float:
    n = len(history)
    errors = []
    for origin in range(n - TEST_DAYS, n - HORIZON + 1):
        predicted = method(history[:origin], days[:origin], days[origin : origin + HORIZON])
        actual = history[origin : origin + HORIZON]
        errors += [abs(forecast - real) for forecast, real in zip(predicted, actual, strict=True)]
    return sum(errors) / len(errors)
```

Como cada modelo recibe solo `history[:origin]`, nunca ve los días que tiene que calcular. Para medir el error uso el MAE, el promedio de la diferencia entre lo pronosticado y lo que pasó, sin importar el signo. Tiene la ventaja de leerse directamente en bolsas por día:

{% <math> %}
\text{MAE} = \frac{1}{N} \sum_{t} \left| \hat{y}_t - y_t \right|
{% </math> %}

Este es el resultado de cada modelo en `O+` y en `AB-`:

![desvío por día de cada modelo en O+ y en AB-, el elegido en verde](examen.png)

En estos datos de ejemplo, para `O+` gana el suavizado por día de la semana y para `AB-` TSB. La selección actual exige que el método elegido mejore al promedio mensual por al menos un 5%; si no, conserva el promedio. Los empates entre métodos que superan esa ventaja favorecen al más simple. El examen se actualiza con la proyección, así que puede cambiar cuando cambia la historia disponible.

## ganarle al promedio

Un error de 0,46 bolsas por día no dice mucho por sí solo. En `O+`, que sale casi 3 bolsas por día, es poco. En un grupo que sale una vez por semana sería mucho. Lo útil es compararlo contra el modelo más básico, el promedio del último mes:

{% <math> %}
\text{skill} = 1 - \frac{\text{MAE}_{\text{elegido}}}{\text{MAE}_{\text{promedio}}}
{% </math> %}

Si da 0,53 en el examen, el método elegido tuvo 53% menos error que el promedio mensual en esas semanas. Es una comparación útil entre grupos, pero no una promesa para las semanas siguientes. El promedio es uno de los cinco métodos evaluados y actúa como referencia si los demás no lo superan por al menos 5%. En el uso diario el modelo puede equivocarse más.

En este gráfico está lo que pronosticó el modelo cada día con los datos del día anterior, lo que salió y el pronóstico de los próximos 14 días:

![lo que pronosticó el modelo cada día contra lo que salió, y los próximos 14 días](consumo.png)

## la franja

Un pronóstico de un solo número no dice cuánto confiar en él. La franja representa incertidumbre sobre el consumo acumulado. Para calcularla, vuelvo a pronosticar desde distintos días de la historia y acumulo los errores a 1 día, 2 días y así hasta 14. Para cada horizonte calculo la raíz del error cuadrático medio y la multiplico por un cuantil de la distribución t de Student. El cuantil se ajusta según cuántas ventanas independientes hay; las ventanas que se pisan contienen información repetida.

El cálculo actual no toma los percentiles 10 y 90 de una lista corta de errores. Usa la biblioteca estándar para la raíz cuadrada y la distribución normal, y ensancha el margen con una aproximación a la t de Student cuando hay pocas ventanas independientes. De forma simplificada:

```python
half_width = upper_t(independent_windows) * sqrt(squared_cumulative_errors / windows)
next_low = max(total - half_width, low_total)
next_high = max(total + half_width, high_total)
```

La franja se abre con los días porque se acumula la incertidumbre del consumo. Su cobertura nominal es 80%, no una garantía para un grupo ni para un servicio. En evaluaciones sintéticas la cobertura mejoró respecto del cálculo anterior, aunque todavía queda por debajo del objetivo en algunos escenarios, especialmente cuando el consumo cambia de golpe. Además, cuando hay poca historia la pantalla muestra un rango de referencia basado en semanas tranquilas y cargadas, no una franja estadística medida.

Hemara también busca cambios bruscos en el consumo reciente. Si encuentra uno, calcula el nivel nuevo a partir de esos días y muestra hace cuántos días empezó el cambio. Esa proyección es menos confiable hasta que se acumula más historia.

Con todo junto, la proyección de stock queda así:

![stock de O+ menos el consumo previsto, con la franja y el mínimo del centro](stock.png)

## cómo se ve en Hemara

En la pantalla de stock, la matriz tiene una columna que indica qué grupos cruzan el mínimo en los próximos 7 días:

<img src="hemara-matriz.png" alt="matriz de stock de Hemara con la columna de próximos 7 días" width="570">

Hemara usa la notación del servicio: `OD` es `O+` y `Od` es `O-`.

En la pestaña Proyección aparece el stock al cierre de cada día del grupo seleccionado, con la franja, el mínimo en línea punteada y los demás grupos en gris. La caída del martes es una cirugía programada: lo pedido con fecha se descuenta el día que se necesita:

<img src="hemara-proyeccion.png" alt="proyección de OD a 14 días en Hemara" width="474">

En la vista Consumo se ve cómo le fue al modelo. Las barras son lo que salió y la línea lo que se había pronosticado. En este entorno ningún método le sacó al menos 5% al promedio del último mes, así que queda el promedio y la línea es casi plana:

<img src="hemara-consumo.png" alt="consumo diario de OD en Hemara, con el pronóstico" width="474">

El botón con el signo de pregunta muestra qué modelo se eligió, cuánto se equivocó cada uno y qué representa la franja. Quería que se pudiera ver de dónde sale cada número:

<img src="hemara-metodos.png" alt="detalle de cómo se calculó, con el examen de los cinco métodos" width="384">

## por qué no Prophet ni una red neuronal

[Prophet](https://facebook.github.io/prophet/), [LightGBM](https://lightgbm.readthedocs.io) o una red neuronal funcionan bien cuando hay años de datos, y un centro que empieza a usar Hemara tiene semanas o meses. Con tan pocos datos aprenden el ruido y terminan equivocándose más que un promedio. Además suman dependencias pesadas a un sistema que a veces corre en un servidor chico dentro del mismo centro, y es difícil explicarle a quien lo usa de dónde sale cada número.

Si en algún momento hace falta, agregar otro modelo es simple. Es una función más en el diccionario de métodos, entra al examen y, si se equivoca menos, gana. Si algún día un centro tiene años de historia, se puede sumar uno más grande a competir.

Si hay pocos datos, el sistema no fuerza un pronóstico. El examen necesita seis semanas de historia, cuatro para el examen y dos de historia para arrancar. Con menos, uso el promedio y lo aclaro en pantalla. Si no hubo ninguna salida, no se dibuja el consumo.

## medirlo de verdad

El examen mide contra el pasado, pero lo que quiero saber es si funciona en el día a día de un banco de sangre. Para eso hay una tarea de [Celery](https://docs.celeryq.dev) que corre todos los días a las 5 de la mañana. Por cada grupo guarda lo que pronosticó el sistema ese día, con el consumo previsto, la franja, el stock del momento y si avisaba que iba a cruzar el mínimo. También guarda lo que habría dicho el promedio del último mes, para tener con qué comparar. Simplificada, la tarea es así:

```python
@shared_task
def guardar_pronosticos():
    for centro in centros_activos():
        guardar_pronostico_del_dia.delay(centro.id)
```

Los pronósticos guardados no se muestran en la pantalla. Una semana después, cuando ya se sabe qué salió, un reporte los compara con lo que se consumió. Con números de ejemplo, para glóbulos rojos (GRC) se ve así:

```
GRC: 84 pronósticos con su semana pasada
  Desvío por día: 0.41 (el promedio del último mes, 0.88)
  53% menos que el promedio
  Dentro de la franja: 67 de 84
  Quedó bajo el mínimo: 3 veces, con aviso 3
  Anticipación del aviso (mediana): 5 días
```

Con eso veo si el error del día a día se parece al del examen, qué parte de lo que pasó cae dentro de la franja comparada con el 80% nominal y, cada vez que un grupo quedó bajo el mínimo, si hubo aviso y con cuántos días de anticipación. Cuando haya varios meses de uso en un centro, la idea es publicar estos números.

La proyección sirve para la logística del stock y no sugiere qué bolsa transfundir a cada paciente. Esa es una decisión clínica, y un software que la toma puede considerarse un producto médico y quedar bajo la regulación de la [ANMAT](https://www.argentina.gob.ar/anmat). Por eso la pantalla aclara que es una sugerencia logística.

[^marisel]: Hemara lo hacemos con [Marisel Diaz](https://www.instagram.com/mariseldiaz_04/).
[^tsb]: Teunter, Syntetos y Babai (2011). *Intermittent demand: Linking forecasting to inventory obsolescence*. European Journal of Operational Research, 214(3).
[^tashman]: Tashman (2000). *Out-of-sample tests of forecasting accuracy: an analysis and review*. International Journal of Forecasting, 16(4).
