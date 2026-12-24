# Trabajar en Candamil & Asociados · Avalúos

Al iniciar una sesión lee [la memoria](MEMORY.md): ahí está el estado real, las decisiones tomadas y lo que quedó pendiente. Este archivo son las reglas; la memoria es la situación.

Herramienta interna para informes de avalúo inmobiliario: un tablero de avalúos, un formulario para crearlos y editarlos, y un editor de plantillas que define cómo se arma el PDF. **El entregable final es el informe en PDF**: es lo que el cliente recibe y firma, y por eso es la parte del repositorio que más cuidado pide.

## Comandos

Desde la raíz (`concurrently` levanta los dos):

```
npm run dev     # backend (nodemon, :3000) + frontend (vite) a la vez
npm run api     # solo backend
npm run app     # solo frontend
```

En `api-avaluos/`:

```
npm run dev           # nodemon server.js
npm run pdf           # informe de prueba SIN base de datos (lo que más vas a usar)
npm run pdf:calibrar  # verifica el marco de la hoja contra el membrete
```

En `app-avaluos/`: `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`.

Necesita MySQL de XAMPP arriba (`root`, sin contraseña, base `candamil_avaluo`), salvo para `npm run pdf`.

## Mapa del código

| Área | Punto de entrada | Responsabilidad |
| --- | --- | --- |
| API | `api-avaluos/server.js` | Rutas Express: tablero, CRUD de avalúos, plantillas y PDF. Sin router/controller aparte |
| Datos del informe | `api-avaluos/src/pdf/helpers.js`, `contexto.js` | Formatos (moneda, fecha, áreas), cálculo de la valoración y armado del contexto de la plantilla |
| Piezas del informe | `api-avaluos/src/pdf/componentes.js` | `pares`, `paresCuadruples`, `matriz`, `destacado`, casillas y anexos |
| Render | `api-avaluos/src/pdf/render.js` | EJS → Puppeteer → PDF. Único camino, lo usan el servidor y el previsualizador |
| Diseño del informe | `api-avaluos/views/pdf/_estilos.ejs` | Sistema de diseño: colores, escala tipográfica, tarjetas, tablas, firma |
| Capítulos | `api-avaluos/views/pdf/secciones/` | Un archivo por capítulo; el orden lo decide la plantilla guardada |
| Armazón | `api-avaluos/views/pdf-template.ejs` | Solo recorre los bloques e incluye secciones |
| Esquema | `api-avaluos/src/config/db.js`, `migraciones.js` | Pool MySQL y columnas que el código necesita (idempotente, corre al arrancar) |
| Pruebas de diseño | `api-avaluos/tools/` | `preview-pdf.js`, `fixtures.js`, `calibrar-marco.js` |
| Interfaz | `app-avaluos/src/components/` | `Dashboard`, `FormularioAvaluo`, `GestorPlantillas`. `App.jsx` cambia de vista con estado, sin router |

## El informe PDF

Es la parte delicada. Antes de tocarla, conviene entender tres decisiones que están ahí a propósito:

1. **El cuerpo es un flujo continuo en dos columnas** (`column-count: 2`), no una rejilla de filas con dos celdas. La rejilla obligaba a que izquierda y derecha midieran lo mismo y dejaba medias hojas en blanco; peor aún, recortaba contenido en silencio cuando una fila no cabía.
2. **El membrete se dibuja en los márgenes de la hoja**, no como imagen a sangre dentro del documento. Chromium pinta la cabecera y el pie con un desfase constante de 0,53 cm que `src/pdf/contexto.js` compensa. Si cambias el membrete por una imagen de otras proporciones, ajusta `BANDA_SUPERIOR` y `BANDA_INFERIOR` y comprueba con `npm run pdf:calibrar`.
3. **Nada de saltos de página a mano.** Solo los anexos y el croquis empiezan en hoja nueva. El interruptor `capitulosEnHojaNueva` en `contexto.js` revive el comportamiento anterior si hiciera falta.

Para trabajar el diseño **no levantes el servidor ni XAMPP**: `npm run pdf` genera el informe con tres juegos de datos —texto escaso, normal y desbordado— que es donde la maquetación se rompe. Un cambio de diseño no está verificado hasta que las tres variantes se ven bien.

Las fotos viajan incrustadas en base64. Nunca uses `waitUntil: 'networkidle0'` al cargar el HTML: con un registro fotográfico completo no se cumple nunca y el PDF muere por timeout. `render.js` espera a que las imágenes estén decodificadas.

## Reglas del repositorio

- **No hay pruebas automáticas** en ninguno de los dos paquetes. Lo que se verifica, se verifica ejecutando: el previsualizador para el PDF, el navegador para la interfaz. Di siempre qué ejecutaste y qué no.
- **No hay archivos de migración.** El esquema (`avaluoenntity`, `plantillas_pdf`) se infiere de las consultas. Si el código necesita una columna nueva, agrégala a `src/config/migraciones.js` en vez de crearla a mano en phpMyAdmin.
- **`api-avaluos/uploads/` está versionado a propósito**: ahí conviven las fotos subidas y los PDF generados. No lo pongas en `.gitignore` ni borres su contenido sin preguntar.
- **El frontend llama a `http://localhost:3000/api/...` escrito a mano** en cada componente. No hay `.env` ni cliente de API. Si cambia el puerto, hay que tocar los tres componentes.
- **Archivos muertos que no se usan**: `api-avaluos/server_original.js` y los `fix_*.js`, `patch.js`, `apply_ejs_fix.js`, `remove_page_breaks*.js` de la raíz de `api-avaluos/`. No están conectados a ningún script; no los tomes como referencia.
- El "inicio de sesión" es un booleano en `App.jsx`. No hay autenticación real: no construyas nada asumiendo que la hay.

## Trabajo con dos agentes

En este repositorio trabajan Claude Code y Codex. Las reglas son las mismas para los dos y salen de este archivo; lo que cambia es el papel en cada tarea.

**El archivo es la interfaz, no el chat.** Un encargo resumido pierde contexto en la ida y en la vuelta. Cuando una tarea pasa de una sesión, se escribe en `specs/NNN-nombre/spec.md` y quien implementa lee ese archivo, no un resumen. Así cualquiera de los dos retoma el trabajo, incluso con la cuota del otro agotada.

**Quien escribe no revisa.** Ningún modelo ve sus propios puntos ciegos. Un cambio con decisiones de arquitectura se revisa con el otro agente antes de cerrarlo (`/codex:adversarial-review` desde Claude Code, o pasándole el diff a Codex).

**Nunca los dos editando la misma copia de trabajo al mismo tiempo.** Para trabajo paralelo, cada agente en su propia rama y su propio `git worktree`.

**No actives revisiones automáticas por hook.** Generan bucles entre los dos agentes y vacían los límites de uso. Revisión bajo demanda.

Dos detalles que rompen la coordinación sin avisar: no crear `CLAUDE.local.md` (desactiva la lectura de este archivo desde Claude Code), y mantener este archivo **por debajo de 32 KiB**, que es lo que Codex carga por defecto; si crece, parte el detalle a otros documentos y enlázalos.

## Al cerrar una tarea

Actualiza [MEMORY.md](MEMORY.md): qué cambió, qué se decidió y qué quedó pendiente de verificar. Hasta unas 50 líneas; el detalle largo vive en su especificación y se enlaza. Distingue siempre lo que ejecutaste y comprobaste de lo que quedó sin probar.
