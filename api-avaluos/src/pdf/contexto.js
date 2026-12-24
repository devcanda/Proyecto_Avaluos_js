/*
  Único lugar donde se arma el contexto que recibe pdf-template.ejs.
  Lo usan la ruta GET /api/avaluos/:id/pdf y el previsualizador de diseño
  (tools/preview-pdf.js). El previsualizador no toca la base de datos: por eso
  esta función recibe la fila ya cargada y no la consulta ella misma.
*/
const {
    crearLectorImagenes, formatDate, fmtMoneda, fmtNumero, fmtPorcentaje,
    areaM2, calcularValoracion, construirAnexos, comoArreglo
} = require('./helpers');
const { pares, paresCuadruples, matriz, destacado, renderChecks, renderAnexos } = require('./componentes');

const MEMBRETE_POR_DEFECTO = { ejeX: 0, ejeY: 0, escala: 100 };

/*
  Ajustes de maquetación del informe.

  capitulosEnHojaNueva: si cada capítulo (valoración, textos legales) arranca
  en hoja nueva. En false el informe fluye continuo y queda mucho más denso
  —así trabaja la plantilla de referencia—; en true se parece al informe
  anterior, a costa de dejar media hoja en blanco al final de cada capítulo.
  Los anexos fotográficos y el croquis SIEMPRE empiezan en hoja nueva: son
  capítulos de imágenes, no de texto.
*/
/*
  MARCO DE LA HOJA
  ----------------
  El membrete ya no es una imagen a sangre dentro del documento: se dibuja en
  los MÁRGENES de la hoja, que es lo que deja el cuerpo libre para fluir en dos
  columnas sin el viejo andamiaje de thead/tfoot.

  La misma imagen sirve arriba y abajo: la banda superior muestra su parte de
  arriba y la inferior su parte de abajo, recortadas con background-position.

  BANDA_SUPERIOR y BANDA_INFERIOR deben coincidir con las franjas del membrete.
  Si se cambia la imagen por una con proporciones distintas, hay que reajustar
  estos dos valores (y verlo con `node tools/preview-pdf.js`).
*/
const BANDA_SUPERIOR = '3.8cm';
const BANDA_INFERIOR = '4.2cm';
const MARGEN_LATERAL = '2cm';
const ANCHO_HOJA = '21.59cm';   // carta

/*
  Chromium pinta la cabecera y el pie 0,53 cm más abajo de donde declara el
  margen: medido, y constante para cualquier margen (ver tools/calibrar-marco.js).
  Sin compensar, la cabecera se come la primera línea de cada hoja y el pie deja
  una franja blanca abajo.
*/
const DESFASE_CHROMIUM = '0.53cm';

const INFORME_POR_DEFECTO = { capitulosEnHojaNueva: false };

function construirContexto({ datos, uploadsDir, plantilla = null, bloques = [], informe = {} }) {
    const getBase64Image = crearLectorImagenes(uploadsDir);

    const b64Fachada = getBase64Image(datos.foto_fachada);
    const b64Mapa = getBase64Image(datos.foto_mapa);
    const b64Firma = getBase64Image('firma_diego.png') || getBase64Image('firma_diego.jpg');
    const b64Croquis = '';

    let b64MembreteFinal = getBase64Image('membrete_1.png')
        || getBase64Image('membrete_1.jpg')
        || getBase64Image('membrete.jpg');
    let configMembrete = { ...MEMBRETE_POR_DEFECTO };

    if (plantilla) {
        if (plantilla.membrete_url) b64MembreteFinal = getBase64Image(plantilla.membrete_url);
        try {
            configMembrete = JSON.parse(plantilla.ajustes_membrete || JSON.stringify(MEMBRETE_POR_DEFECTO));
        } catch (e) { /* ajustes corruptos: se usa el membrete sin desplazar */ }
    }

    // La fila de base de datos guarda estas tablas como texto JSON; la
    // plantilla siempre espera arreglos.
    const datosNormalizados = {
        ...datos,
        acabadosEdificacion: comoArreglo(datos.acabadosEdificacion),
        ofertasMercado: comoArreglo(datos.ofertasMercado)
    };

    const procesarVariables = (texto) => {
        if (!texto) return '';
        return texto.replace(/{{(.*?)}}/g, (match, variable) => {
            const clave = variable.trim();
            return datosNormalizados[clave] !== undefined ? datosNormalizados[clave] : '';
        });
    };

    return {
        datos: datosNormalizados,
        bloques,
        informe: { ...INFORME_POR_DEFECTO, ...informe },
        marco: {
            bandaSuperior: BANDA_SUPERIOR,
            bandaInferior: BANDA_INFERIOR,
            margenLateral: MARGEN_LATERAL,
            anchoHoja: ANCHO_HOJA
        },
        configMembrete,
        b64Fachada,
        b64Mapa,
        b64MembreteFinal,
        b64Firma,
        b64Croquis,
        anexos: construirAnexos(datos.fotos_anexos, getBase64Image),
        renderAnexos,
        renderChecks,
        pares,
        paresCuadruples,
        matriz,
        destacado,
        areaM2,
        valoracion: calcularValoracion(datos),
        fmtMoneda,
        fmtNumero,
        fmtPorcentaje,
        formatDate,
        procesarVariables
    };
}

function banda({ b64Membrete, configMembrete = {}, alto, anclaje, contenido = '', compensacion }) {
    const escala = configMembrete.escala || 100;
    const x = configMembrete.ejeX || 0;
    const y = configMembrete.ejeY || 0;
    const posY = anclaje === 'top' ? `calc(0% + ${y}mm)` : `calc(100% + ${y}mm)`;
    const fondo = b64Membrete
        ? `background-image:url('${b64Membrete}');
           background-size:${escala}% auto;
           background-position:calc(50% + ${x}mm) ${posY};
           background-repeat:no-repeat;`
        : '';
    return `
        <div style="position:relative; width:100%; height:${alto}; margin:0; margin-top:${compensacion};
                    padding:0; ${fondo}
                    -webkit-print-color-adjust:exact; print-color-adjust:exact;">
            ${contenido}
        </div>`;
}

/*
  Opciones de page.pdf() del informe. Viven aquí para que el previsualizador
  produzca exactamente el mismo PDF que el servidor.
*/
function opcionesPDF({ b64Membrete = '', configMembrete = {} } = {}) {
    // La numeración cae sobre la franja azul del membrete, así que va en
    // blanco: sobre gris era ilegible.
    const numeracion = `
        <div style="position:absolute; right:14mm; bottom:6mm;
                    font-family:'Segoe UI',Helvetica,Arial,sans-serif; font-size:8.5px; color:#ffffff;">
            Página <span class="pageNumber"></span> de <span class="totalPages"></span>
        </div>`;

    return {
        format: 'Letter',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: banda({ b64Membrete, configMembrete, alto: BANDA_SUPERIOR, anclaje: 'top', compensacion: `-${DESFASE_CHROMIUM}` }),
        footerTemplate: banda({ b64Membrete, configMembrete, alto: BANDA_INFERIOR, anclaje: 'bottom', contenido: numeracion, compensacion: DESFASE_CHROMIUM }),
        margin: { top: BANDA_SUPERIOR, bottom: BANDA_INFERIOR, left: MARGEN_LATERAL, right: MARGEN_LATERAL }
    };
}

module.exports = { construirContexto, opcionesPDF, BANDA_SUPERIOR, BANDA_INFERIOR, MARGEN_LATERAL, ANCHO_HOJA, DESFASE_CHROMIUM };
