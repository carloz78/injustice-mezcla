# Injustice Audio — Mezcla

Sitio que mezcla canciones gratis: subes las pistas por separado y te regresa el master, la mezcla sin master y cada stem procesado, en un .zip.

- Todo se procesa en la computadora de quien lo usa (en el navegador). Las pistas no se suben a ningún servidor, así que el sitio no cuesta nada mantenerlo.
- Una mezcla al día por computadora (se guarda en el navegador).
- 9 géneros con su receta. En gabber, hardstyle y techno el kick se protege: no se le ponen filtros, compresión ni saturación, y si queda más débil de lo que lo tenía el productor, se sube.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | La página: se sueltan las pistas, se elige el género y se mezcla |
| `styles.css` | El diseño de todo el sitio |
| `app.js` | Subir pistas, elegir género, escuchar antes/después, descargar |
| `worker.js` | Corre la mezcla en un hilo aparte para que la página no se congele |
| `pipeline.js` | Las tres pasadas: escuchar, mezclar y entregar los stems |
| `engine.js` | El motor: análisis, roles, recetas, EQ, compresor, limitador, WAV |
| `zip.js` | Arma el .zip de descarga |

## Publicarlo en GitHub Pages

1. En GitHub, crea un repositorio público (por ejemplo `mezcla`).
2. Pulsa **Add file → Upload files** y arrastra todos los archivos de esta carpeta (sin carpetas extra: `index.html` tiene que quedar en la raíz).
3. Pulsa **Commit changes**.
4. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)**, y guarda.
5. En uno o dos minutos queda en `https://TU-USUARIO.github.io/mezcla/`.

Importante: no funciona abriendo `index.html` con doble clic (el navegador bloquea el hilo de la mezcla en archivos locales). Tiene que estar publicado, o probarse con un servidor local, por ejemplo `python -m http.server`.

## Interruptores para pruebas
Cada mejora del motor se puede apagar desde la dirección, para encontrar cuál cambió algo:
`?apagar=choques,partes,eq,comp,voz,master` (o `?apagar=todo` para oír el motor de antes).
