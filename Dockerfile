FROM ghcr.io/getzola/zola:v0.23.6 AS build
WORKDIR /site
COPY . .
RUN ["/zola", "build"]

FROM nginx:alpine
# Habilita la página 404 propia; falla el build si la config default cambió.
RUN sed -i -E 's|#\s*error_page\s+404\s+/404.html;|error_page 404 /404.html;|' /etc/nginx/conf.d/default.conf \
 && grep -q 'error_page 404 /404.html;' /etc/nginx/conf.d/default.conf
# Detrás de Cloudflare nginx ve http; con redirects relativos no manda a http://.
RUN echo 'absolute_redirect off;' > /etc/nginx/conf.d/redirects.conf
COPY --from=build /site/public/ /usr/share/nginx/html/
