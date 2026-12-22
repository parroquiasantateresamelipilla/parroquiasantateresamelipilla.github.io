# Parroquia Santa Teresa de Jesús de los Andes · Melipilla

Sitio web parroquial publicado en https://parroquiasantateresamelipilla.github.io

- `index.html`: la página.
- `data.json`: todo el contenido (horarios, personal, sacramentos, avisos, redes). Se edita desde el botón **Administrar sitio** al pie de la página.
- `evangelio.json`: cita del Evangelio del día. Se actualiza sola cada madrugada (`.github/workflows/evangelio.yml`) desde eucaristiadiaria.cl.
- `logo.jpg`: logo parroquial.
- `redes.json` y `redes/`: últimas publicaciones de Instagram y Facebook. Se actualizan solas cada hora (`.github/workflows/redes.yml`). Con el secreto `META_TOKEN` se leen directo desde Meta; sin él, desde Behold (plan gratuito: una vez al día).
- `recursos-pastorales.html`: colección de 11 libros de catequesis. Se abre en una pestaña nueva desde **Recursos**, en el menú; para actualizarla se reemplaza este archivo.
