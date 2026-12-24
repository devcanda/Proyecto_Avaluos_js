# Memoria de Avalúos

## Estado al 24 de diciembre de 2026

- **`main` es la rama de trabajo otra vez.** El [pull request #2](https://github.com/devcanda/Proyecto_Avaluos_js/pull/2) se fusionó el 24 de diciembre (commit de mezcla `7fbb572`): los 14 commits de `pdf/ajustes-visuales-anexos` están en `main`, local y remota coinciden. Se fusionó con commit de mezcla, no squash, porque la memoria y la especificación citan commits por su SHA. **Diego decidió fusionar sin la revisión cruzada** que pide [AGENTS.md](AGENTS.md); Codex solo había revisado la maquetación. La rama sigue existiendo, ya sin nada pendiente. Los nueve commits del 24 de diciembre cierran el rediseño del informe, la maquetación sin huecos, las correcciones de campos y la configuración de los dos agentes. [Pendientes de la especificación 001](specs/001-estructura-plantilla1/spec.md#qué-falta).
- El proyecto estuvo detenido desde el 4 de septiembre de 2026 y se retomó el 23 de diciembre.
- La base real vive en `C:\xampp` (`candamil_avaluo`: `avaluoenntity` con 11 avalúos, `plantillas_pdf` con 5 —la activa es la 5— y `usuarios`). **`D:\xampp` es una instalación vacía**, sin datos ni binarios de MySQL: no arrancar esa.
- Para la aplicación basta MySQL; Apache solo sirve phpMyAdmin.

## El repositorio es público y lleva datos de clientes

`github.com/devcanda/Proyecto_Avaluos_js` **responde HTTP 200 sin iniciar sesión: es público**. En `api-avaluos/uploads/`, ya empujados, hay **47 archivos: 15 informes de avalúo y 32 fotos de inmuebles**, con nombre del propietario, dirección del predio, número de documento y registro fotográfico.

El empuje estuvo en pausa por esto durante el día. **Diego decidió la tarde del 24 de diciembre empujar de todos modos**, con el repositorio todavía público (comprobado: HTTP 200 sin iniciar sesión). Se le expusieron antes las tres salidas —esperar a ponerlo privado, empujar solo el código dejando fuera `d35d9fb`, o empujar todo— y eligió la tercera. Con eso, los tres informes regenerados (avalúos 6, 7 y 11) ya están publicados. La visibilidad la maneja Diego por su cuenta.

Pendiente de revisar: la regla de este repositorio dice que `uploads/` se versiona a propósito. Se escribió sin saber que el repositorio era público. Los PDF generados se pueden rehacer siempre desde la base, así que no necesitan vivir en git.

Ponerlo en privado no deshace la exposición pasada: limpiar el historial exige `git filter-repo` y forzar el push, y GitHub conserva copias en caché un tiempo. Es un trabajo aparte.

## Rediseño del informe PDF (23 de diciembre, commit `a038017`)

El motivo del proyecto es que el cliente reciba un entregable con el acabado de la plantilla de referencia en `recursos extra/plantilla_avaluo_externa1.pdf` (informe Tinsa, 16 páginas). La queja de origen: huecos enormes y descuadres según hubiera más o menos texto.

- La causa no era estética sino estructural: el informe se maquetaba como tabla rígida de dos columnas con saltos de página a mano. Se reemplazó por un flujo continuo en dos columnas, con el membrete dibujado en los márgenes de la hoja.
- `views/pdf-template.ejs` pasó de 856 a 83 líneas; el contenido vive ahora en `views/pdf/secciones/` y el diseño en `views/pdf/_estilos.ejs`. La lógica salió a `src/pdf/`.
- `server.js` pasó de 417 a 247 líneas: la ruta del PDF ya solo busca datos y pide el render.
- Resultado medido con los mismos datos — texto escaso: 9 páginas con 3 huecos → **6 sin huecos**; normal: 13 con 6 → **10 con 2**; texto desbordado: 31 con 9 → **21 con 2**. Los huecos restantes son la cola del documento y el salto obligado de los anexos.
- Se conservaron íntegros los 12 tipos de bloque del Gestor de Plantillas, los 191 campos y las tres tablas dinámicas. Verificado comparando el texto extraído del PDF viejo contra el nuevo.

### Tres defectos encontrados y corregidos

1. **El informe anterior perdía contenido sin avisar.** Con los mismos datos imprimía 19 páginas con 8.429 caracteres; el nuevo, 10 con 17.043. "Amoblamiento urbano", "Perspectivas de valorización" y "Edificación · acabados" no llegaban a imprimirse: cuando una fila de la rejilla no cabía, se recortaba en silencio.
2. **Acabados y comparables se borraban al guardar** (`delete datos.acabadosEdificacion` en POST y PUT). El formulario los capturaba y el informe los esperaba. Ahora se guardan como JSON y `src/config/migraciones.js` crea las dos columnas si faltan.
3. **El PDF moría en los avalúos con muchas fotos.** `waitUntil: 'networkidle0'` nunca se cumple con imágenes en base64: con 30 anexos reventaba a los 60 s. Ahora se espera a que las imágenes estén decodificadas; 30 fotos en 5 s.

### Verificado contra la base real (23 de diciembre)

- `migraciones.js` creó solo `acabadosEdificacion` y `ofertasMercado` como `longtext` al arrancar el servidor.
- PDF generado por la ruta real para los avalúos 11 y 7: HTTP 200 y archivos válidos.
- Avalúo 11 comparado con su versión de septiembre recuperada de git: **de 11 páginas a 8, con más texto impreso** (11.703 caracteres contra 11.195).
- `npm run dev` de la raíz estaba roto: `concurrently` figuraba en el `package.json` pero nunca se instaló. Resuelto con `npm install` en la raíz. **Efecto colateral**: esa instalación podó `bootstrap`, que vivía en el `node_modules` de la raíz por accidente aunque lo importa `app-avaluos/src/main.jsx`. Ahora está declarado donde corresponde, en `app-avaluos`. Era una bomba de tiempo: un clon nuevo del repositorio levantaba la interfaz sin estilos.
- Codex CLI instalado (`codex-cli 0.180.0`). Falta que Diego instale el plugin desde Claude Code: los comandos de barra no los puede ejecutar el agente.
- Queda sin probar en interfaz: que el formulario cargue acabados y comparables al editar un avalúo guardado con las columnas nuevas. **Probado contra la API el 24 de diciembre, ver abajo.**

### Decisiones abiertas

- La firma de cierre queda sola en la última página **solo con texto desbordado** (variante `maximo`: página 19 con 15,27 cm libres). Con texto escaso o normal comparte hoja con los textos legales. Ya vive al final del documento, no en el capítulo de valoración (`pdf-template.ejs`, comentario «FIRMA DE CIERRE»): la opción de pegarla a la tabla de valores está descartada de hecho.
- `capitulosEnHojaNueva` quedó en `false`
- Los cinco croquis guardados (`CroquisImg`) apuntan a archivos que **ya no están en `uploads/`**. `contexto.js` fija `b64Croquis = ''` desde `18ed0e3`; aunque se restituya la lectura, esos cinco avalúos no tienen imagen que mostrar
- `DCAscensores` y `DCVigilanciaPrivada` existen en la base pero el informe no tiene casilla para ellos (informe denso, como la referencia). En `true` vuelve el comportamiento anterior, con sus huecos.

### Campos que el informe leía mal (23 de diciembre)

Defecto anterior al rediseño, encontrado con la revisión cruzada de Codex y verificado contra la base real: el informe leía **11 campos inexistentes** y derivaba el nombre de columna de las casillas de dotación a partir del rótulo, lo que fallaba en **15 de 31** (`Portería` → `DCPortera`, pero la columna es `DCPorteria`). Consecuencia: los avalúos 7 y 11 tienen `PredioAcueducto = 'SI'` y el informe imprimía "No tiene"; en el 11, 2 de las 7 casillas marcadas no salían.

Corregido: las vistas leen las columnas reales y las casillas usan un **mapa explícito rótulo → columna**, porque los nombres no siguen regla (`DCBombaEyec` abreviado, `DCTanqueDeAgua` con preposición y `DCCanchaMultiuso` sin ella). Verificado: los cinco servicios del predio de los avalúos 7 y 11 coinciden ahora con la base.

Además, **nueve controles del formulario escribían nombres de columna inexistentes** (`DCSalonJuegos`, `DCTanqueAgua`, `DCEquipoPresion`, `DCBombaEyect`, `PredioAlcobaServicio`, `PredioBanoServicio`, `PredioPredioSubdividido`, `PredioTipoDeposito`, `DescripcionSectorInmobiliario`). Como `server.js:123` mete cada clave del formulario directo al `INSERT`, marcar cualquiera de esas casillas hacía fallar el guardado entero con "Error al guardar". Renombrados a su columna real. **Sin probar en navegador.**

### Decimales del cuadro de valoración (24 de diciembre)

Las 22 columnas de valoración son `decimal(20,6)`: MySQL devolvía `80.000000` donde Diego escribió 80, y el formulario lo pintaba tal cual al reabrir el avalúo. La ruta `GET /api/avaluos/:id` ahora recorta los ceros sobrantes **sobre el texto**, sin pasar por `Number()` —un `decimal(20,6)` admite veinte dígitos y convertirlo perdería precisión—, y decide qué recortar por los **metadatos de MySQL** (tipo 246, NEWDECIMAL), no por el aspecto del valor. Verificado: la API devuelve `'80'` y el informe sigue dando $ 26.000.000,00 para el avalúo 11.

### Decisiones de Diego del 24 de diciembre

Portada: "Tipo de documento" → "Número de documento"; la fila "Vivienda" muestra `ViviendaInteresSocial` y se quitó del formulario la pregunta duplicada. Los textos legales cierran con la definición de términos (condicionantes → metodología → definición), como la referencia. Ascensores y vigilancia privada se imprimen con su valor. Detalle: `npm run pdf` ya **sale con código 1** si alguna variante falla; antes terminaba en 0 y dejaba el PDF de la corrida anterior pareciendo recién hecho.

Estado medido de los cinco informes: 51 páginas y 4 huecos. El avalúo 11 quedó en 7 páginas **sin ningún hueco**.

### Marca de agua

El `membrete_1.png` es una hoja completa: franja superior, escudo con "Candamil Asociados" al centro y franja de contacto abajo. Al pasar el membrete a los márgenes, el centro quedó sin marca de agua. **Decisión del 23 de diciembre: se conserva la marca de agua.** Se repone con la misma imagen dentro de una ventana con `overflow:hidden` del tamaño del área de contenido; sin esa ventana Chromium pinta el elemento fijo una vez por hoja sin recortarlo y se cuela la cabecera del membrete a media página. No cambia la maquetación: las tres variantes miden igual que sin ella.

## Formulario probado de extremo a extremo (24 de diciembre)

Los nueve controles renombrados y las dos tablas dinámicas estaban **sin probar**. Probado ya contra MySQL y la API reales, no en navegador:

- Las 232 claves que el formulario envía (`estadoInicial` completo, que es lo que viaja en el `POST`) existen como columna en `avaluoenntity`. Antes bastaba marcar una casilla mal nombrada para que fallara el guardado entero.
- `POST /api/avaluos` con los 232 campos llenos y las 36 casillas de dotación marcadas: **HTTP 200**. El `GET` devuelve los nueve controles con su valor, las dos tablas dinámicas como arreglos, y los decimales recortados (`"100"`, no `100.000000`).
- El PDF generado por la ruta real imprime esos campos: `DSAIVI`, las cuatro dependencias del predio, los acabados y los comparables.
- El registro de prueba (id 12) y su `uploads/Avaluo_12.pdf` se borraron; la base volvió a 11 avalúos. Respaldo de la tabla en el directorio temporal de la sesión, se pierde al reiniciar.
- **Sigue sin probarse en navegador** la interfaz misma: que el formulario pinte acabados y comparables al reabrir un avalúo, y que los pasos del asistente funcionen.

## Maquetación del informe (24 de diciembre)

Se cerraron los huecos de mitad de capítulo y el reporte fotográfico dejó de empezar en hoja nueva. Páginas: 6 / 8 / 18 contra 6 / 9 / 20. Contenido idéntico palabra por palabra, verificado con `pdftotext`. Codex revisó el cambio y encontró cuatro omisiones reales, ya corregidas. `npm run pdf` genera ahora **cuatro** variantes: la nueva, `extremo`, es hostil a propósito y mide los bordes que las otras tres no tocan. Además, el fixture usaba los 15 nombres de columna viejos de dotación comunal, así que la mitad de las casillas nunca se marcaban en la prueba; ahora los toma del mapa de `predio-dotacion.ejs`. No cambia la paginación (la rejilla mide lo mismo marcada o no), pero el informe de prueba ya refleja lo que ve el cliente.

El detalle —la regla de `larga` y `entero`, el asunto de `orphans`/`widows` en los anexos, la especificidad de `.codigo`, lo que midió la variante hostil y los dos defectos que quedaron sin corregir en `textos-legales.ejs`— está en [la especificación 001](specs/001-estructura-plantilla1/spec.md#maquetación-24-de-diciembre).

## Convención de trabajo

- Las reglas viven en [AGENTS.md](AGENTS.md); `CLAUDE.md` solo lo importa. Montado el 23 de diciembre de 2026, siguiendo el patrón de `Proyecto_turnero_py`.
- Decisión del 23 de diciembre: el reparto entre Claude y Codex no es jefe/empleado sino autor y revisor que se alternan, con la especificación en el repositorio como traspaso. El motivo: un encargo resumido pierde contexto en la ida y en la vuelta, y usar al segundo agente solo como ejecutor desperdicia su criterio independiente.
