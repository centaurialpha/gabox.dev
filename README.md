# gabox

Portfolio y blog estático generado con [Zola](https://www.getzola.org).

- `templates/index.html`: portfolio.
- `content/blog/*.md`: posts.
- `static/`: CSS, JS, fuentes e imágenes, se copian tal cual.

## Local

```sh
zola serve
```

## Nuevo post

Crear `content/blog/<slug>.md`:

```toml
+++
title = "titulo"
date = 2026-11-30
[taxonomies]
tags = ["python"]
+++
```

Componentes en `templates/components.html`:

- Diagrama: `{% <mermaid> %} ... {% </mermaid> %}`
- Fórmula: `{% <math> %} ... {% </math> %}`, inline `{{ <m t="x^2" /> }}`

Dentro de los bloques no dejar líneas en blanco.
El contenido pasa por Tera: código con `{{` o `{%` va entre `{% raw %}` y `{% endraw %}`.

Gráficas de matplotlib: fondo oscuro sólido como el del sitio, así se leen bien también al compartir el link. Ver `setup()` en `scripts/graficos_proyeccion.py`.

Los gráficos de `proyeccion-stock-sangre` se regeneran con:

```sh
uv run scripts/graficos_proyeccion.py [ruta a forecast.py de Hemara]
```

Notebooks: `uvx --from jupyter-core --with nbconvert jupyter nbconvert --to markdown post.ipynb`.

## Deploy

```sh
docker compose up -d --build
```
