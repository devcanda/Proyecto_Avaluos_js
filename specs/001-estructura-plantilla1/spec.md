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
