# 001 · Alinear el informe con la estructura de la plantilla de referencia

**Estado**: análisis en curso · **Abierta**: 23 de diciembre de 2026

## Qué se quiere

El informe que genera el aplicativo debe seguir la **estructura** de
`recursos extra/plantilla_avaluo_externa1.pdf` (informe Tinsa, 16 páginas), que
es el motivo por el que existe este proyecto.

**Restricción que manda sobre todo lo demás**: Diego ya agregó y quitó campos
propios. Esas decisiones se respetan. No se restituye un campo porque la
referencia lo tenga, ni se elimina uno propio porque la referencia no lo tenga.
Lo que se copia es el **orden y el agrupamiento de los capítulos**, no el
inventario de datos.

## Las dos estructuras, medidas

`prueba1.pdf` es el último informe generado con el aplicativo (23 de diciembre,
16:51), ya con el rediseño.

| | Plantilla 1 (referencia, 16 págs) | prueba1 (aplicativo, 7 págs) |
| --- | --- | --- |
| 1 | Identificación y dirección | Dirección · General · Matrícula |
| 2 | Aspectos jurídicos | Aspectos jurídicos · Descripción · Áreas y normatividad |
| 3 | Sector: demanda, uso predominante, legalidad | Oferta y demanda · Sector · Edificación · Equipamiento |
| 4 | Servicios del predio | Infraestructura urbana · Predio |
| 5 | Comparables | Dotación comunal · Comparables · Diagnóstico · Resultado de valores |
| 6 | Cuadro de valoración | Anexos · Definición de términos · Condicionantes |
| 7 | **CROQUIS** | Metodología valuatoria · firma |
| 8–13 | **REPORTE FOTOGRÁFICO** (6 págs, 2×3 por hoja, rótulo en barra) | — |
| 10 | **CROQUIS DE MACROLOCALIZACIÓN** | — |
| 14–15 | REPORTE FOTOGRÁFICO ANEXOS | — |
| 16 | **DEFINICIÓN DE TÉRMINOS Y CONCEPTOS (cierra el informe)** | — |

### Diferencias de estructura ya identificadas

1. **El croquis no se imprime nunca.** `src/pdf/contexto.js:60` fija
   `b64Croquis = ''`. El avalúo 7 tiene croquis guardado
   (`CroquisImg = /file/Uploads/04072026-160410-CROQUIS-GENNY.JPG`) y no aparece.
   Viene de antes del rediseño: el mismo `= ''` está en `HEAD:server.js:206`.
   La referencia le dedica dos capítulos.
2. **La definición de términos no cierra el informe.** En la referencia es la
   última página; en `prueba1` va en la página 6, antes de la metodología.
3. **Los anexos ya se corrigieron** (23 de diciembre): salieron del flujo de dos
   columnas y ahora son capítulo propio a ancho completo, rejilla de 2×3 con
   rótulo en barra, igual que el reporte fotográfico de la referencia. El
   renglón incompleto queda centrado (verificado con 5 fotos: centro en
   10,81 cm contra 10,79 de la hoja).

## Defecto aparte, de datos, no de estructura

El informe lee **11 campos que no existen** en `avaluoenntity`, y 15 de las 31
casillas de dotación comunal derivan un nombre de columna equivocado a partir
del rótulo (las tildes y mayúsculas se pierden: `Portería` → `DCPortera`, pero
la columna es `DCPorteria`). Consecuencia: el informe afirma "No tiene" sobre
servicios que el avalúo sí registra. Los avalúos 7 y 11 tienen
`PredioAcueducto = 'SI'` y el informe imprime "No tiene".

Campos leídos que no existen: `P_Acueducto`, `P_Alcantarillado`, `P_Energia`,
`P_Gas`, `P_Telefonia`, `Vivienda`, `DescripcionSectorInmobiliario`,
`PredioAlcobaServicio`, `PredioBanoServicio`, `PredioPredioSubdividido`,
`PredioTipoDeposito`. Además la portada rotula "Tipo de documento" pero imprime
`NumeroDocumento`.

Es anterior al rediseño. **Cuidado al corregirlo**: hay que distinguir un campo
mal leído de un campo que Diego quitó a propósito.

## Decidido el 24 de diciembre y ya aplicado

Codex rastreó el historial y **no encontró un solo commit que retirara ninguno
de los 26 campos**: todos eran defectos, no personalizaciones. Corregidos.

- Las 31 casillas de dotación usan un **mapa explícito rótulo → columna**. Los
  nombres no siguen regla (`DCBombaEyec` abreviado, `DCTanqueDeAgua` con
  preposición, `DCCanchaMultiuso` sin ella), así que derivarlos era inviable.
- Los cinco servicios del predio, las cuatro dependencias y la descripción del
  sector (`DSAIVI`) leen su columna real.
- **Portada**: la fila rotulada "Tipo de documento" pasa a llamarse "Número de
  documento", que es lo que de verdad imprime. La fila "Vivienda" pasa a
  mostrar `ViviendaInteresSocial`, el único de los dos que tiene columna, y se
  retiró del formulario la pregunta duplicada que nunca se guardaba.
- **Los textos legales cierran con la definición de términos**, como la
  referencia. Orden nuevo: condicionantes → metodología → definición.
- **Ascensores y vigilancia privada** se imprimen con su valor, no como
  casilla: se capturan como texto (el avalúo 11 guarda "1", probablemente un
  ascensor) y una casilla perdería el número.
- **Nueve controles del formulario** escribían nombres de columna inexistentes.
  Renombrados. Sin probar en navegador.

## Qué falta

- **Croquis**: restituir la lectura serviría solo para avalúos nuevos. Los
  cinco croquis guardados apuntan a archivos que ya no están en `uploads/`.
- **Macrolocalización y un segundo capítulo de fotos**: la referencia los tiene,
  pero no hay dato que los alimente. Duplicar bloques repetiría el contenido.
  No se hace sin que Diego decida crear esas categorías.

## Maquetación (24 de diciembre)

### Huecos del informe (24 de diciembre)

Medido con `pdftotext -lineprinter`, que reconstruye la rejilla física de la hoja. Dos lecciones sobre la medición: solo ve texto, así que las páginas de anexos parecen medio vacías cuando están llenas (el rótulo va **encima** de la foto); y hay que medir **por columna**, porque una página se ve llena si la columna derecha llega al pie aunque la izquierda se corte a media altura.

Causa de los huecos: tarjetas con `break-inside: avoid` cuyo cuerpo era un párrafo largo del formulario. Un párrafo que no cabe en lo que queda de columna la abandona entera. Corregido aplicando `larga` (que sí se parte, sin cortar renglones) a los quince párrafos legales, a los de áreas/sector y a dos tablas de pares largas. Los dos cuadros de valoración pasaron a `entero` en sentido contrario: tienen tres renglones y al partirse dejaban una fila suelta al pie con el encabezado repetido arriba.

Y el reporte fotográfico dejó de empezar en hoja nueva (decisión de Diego): las primeras fotos llenan la cola del capítulo de valoración. Hizo falta además `orphans: 1; widows: 1` en `.rejilla-anexos`: con el valor por omisión, 2, Chromium se niega a dejar **un solo** renglón de fotos al pie y empujaba el reporte entero a la hoja siguiente. Eso es lo que hacía que el truco funcionara en la variante desbordada —donde caben dos renglones— y no en la normal.

| | antes | ahora |
| --- | --- | --- |
| texto escaso | 6 págs | 6 págs |
| normal | 9 págs | **8 págs** |
| desbordado | 20 págs | **18 págs** |

Sin huecos a mitad de capítulo en ninguna de las tres.

Verificado que no se perdió contenido: el texto extraído de las tres variantes es el mismo palabra por palabra que antes del cambio. La única diferencia es que la tabla de comparables ya no se parte, así que su encabezado deja de repetirse. `npm run pdf` termina en 0.

Lo que queda vacío es el resto de la hoja donde arrancan las fotos (no cabe un segundo renglón) y la última hoja. **Cuidado al medir**: `pdftotext` solo ve texto y el rótulo va encima de la foto, así que toda página con fotos parece tener 7 cm libres cuando está llena.

### Revisión cruzada de Codex y la variante hostil (24 de diciembre)

Codex revisó el cambio de maquetación en solo lectura. Acertó en cuatro puntos, que ya están corregidos; se equivocó en uno (dijo que la firma queda dentro de `.legales`: el DOM la sitúa fuera).

- **Faltaban dos tarjetas de párrafo** por marcar `larga`: `Diagnóstico de valores de referencia` y los bloques de texto libre y tabla del Gestor de Plantillas. Aplicado.
- **La excepción `.codigo` estaba muerta**: `table.pares td` puntúa 0,1,2 contra el 0,1,0 de `.codigo`, así que ganaba y la celda calculaba `word-break: normal`. Con un CHIP de 88 caracteres sin espacios la tabla medía 549 px dentro de una columna de 351 y pisaba la columna vecina. Corregido calificando el selector con la tabla, y marcados como código los otros campos de identificador: escritura, licencia, código DANE y número de documento.
- **Cuidado con `word-break: break-all`**: al corregir lo anterior lo dejé puesto y volvió el defecto de "Pavimentada s" —«cuando» salía partido como «cuand|o» cinco veces en la variante desbordada—, porque esos campos no siempre traen un código, a veces traen una frase. La regla correcta es solo `overflow-wrap: anywhere`, que únicamente parte la palabra que no cabe entera.

**Sin corregir, anotado aquí**: `textos-legales.ejs` tiene los contenedores descuadrados. La línea 53 cierra un `<div>` que nadie abrió y `.legales` (línea 63) nunca se cierra; los dos errores se compensan y el balance final da cero. Verificado en el DOM: de 24 párrafos solo 2 quedan dentro de `.legales`, así que los trece condicionantes salen a 9,5 px en vez de 9 px. Tampoco se corrigió que un campo con solo espacios imprima su título sin contenido debajo (`trim()` en la condición lo resuelve).

### Cuarta variante de prueba: `extremo`

`npm run pdf` genera ahora cuatro informes. La cuarta no imita un avalúo real: busca los bordes que las otras tres no tocan. Códigos de 88 caracteres sin espacios, una celda de comparables con 2.772 caracteres —más alta que una hoja—, descripciones de 1.188 caracteres en los cuadros de valoración, que son indivisibles, y exactamente ocho acabados, que es el umbral donde la tarjeta deja de recibir `larga`.

Lo que midió:

- **Una fila más alta que la hoja sí se parte**, pese a `break-inside: avoid`. Chromium relaja la regla en vez de recortar. Es el modo de fallo seguro: se comprobó palabra por palabra que los 2.772 caracteres llegan íntegros al PDF, repartidos en cinco hojas con el encabezado repetido.
- **Los cuadros `entero` aguantan**: con 1.188 caracteres de descripción caben enteros y dejan 8,5 cm al pie, no media hoja.
- Páginas: 6 / 8 / 18 / 14.

### El fixture mentía en las casillas de dotación

`tools/fixtures.js` conservaba los nombres derivados del rótulo (`DCPortera`,
`DCBombaEyect`, `DCTanquedeagua`…) que se corrigieron en las vistas el 23 de
diciembre. **15 de las 31 casillas no coincidían con ninguna columna**, así que
en el previsualizador salían siempre sin marcar. Ahora la lista se toma del mapa
rótulo → columna de `predio-dotacion.ejs`, que es la fuente de verdad. La
paginación no cambia —la rejilla ocupa lo mismo marcada o sin marcar—, pero el
informe de prueba ya muestra lo mismo que el real.
