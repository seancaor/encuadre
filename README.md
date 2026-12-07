# Encuadre

Cámara web de foto y video con guías de composición y puntaje en vivo. Pensada para iPhone (Safari).

**Abrir:** https://seancaor.github.io/encuadre/

## Archivos

- `app.js`: cámara, controles, captura, medios y reto
- `visor.js`: exposición, color, foco, cebra y tonos en WebGL
- `seguidor.js`: seguimiento del sujeto tocado
- `guias.js`: las 15 guías y el cálculo del puntaje
- `medios.js`: fotos y videos guardados en el navegador
- `sw.js`: funcionamiento sin conexión

No usa librerías ni necesita compilarse. La cámara solo abre en `https` o en `localhost`; para probar en el computador: `python3 -m http.server`.

## Límites en iPhone

Safari no da acceso al ISO ni al obturador. Exposición, blancos y tinte se aplican sobre la imagen. En navegadores que sí lo permiten (Chrome en algunos Android) aparecen los controles de ISO y obturador del sensor.

Las fotos y videos se procesan y guardan en el teléfono; no se suben a ningún servidor.
