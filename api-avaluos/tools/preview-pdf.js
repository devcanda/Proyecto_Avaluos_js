/*
  Previsualizador del informe. Genera el PDF con datos de prueba SIN tocar
  MySQL ni levantar el servidor, para poder iterar el diseño del entregable.

  Uso:
    node tools/preview-pdf.js                 -> las tres variantes
    node tools/preview-pdf.js normal          -> solo una
    PREVIEW_DIR=D:/salida node tools/preview-pdf.js

  Usa el mismo contexto y las mismas opciones de page.pdf() que la ruta real
  (src/pdf/contexto.js), así que lo que se ve aquí es lo que recibe el cliente.
*/
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

const { construirContexto } = require('../src/pdf/contexto');
const { generarPDF } = require('../src/pdf/render');
const { construirFixture, bloquesPorDefecto, variantes } = require('./fixtures');

const UPLOADS = path.join(__dirname, '..', 'uploads');
const PLANTILLA = path.join(__dirname, '..', 'views', 'pdf-template.ejs');
const SALIDA = process.env.PREVIEW_DIR || path.join(os.tmpdir(), 'preview-avaluos');

async function generar(navegador, variante) {
    const t0 = Date.now();
    const datos = construirFixture(variante);
    const contexto = construirContexto({ datos, uploadsDir: UPLOADS, bloques: bloquesPorDefecto() });

    const rutaPDF = path.join(SALIDA, `informe_${variante}.pdf`);
    try {
        await generarPDF({ navegador, contexto, rutaPDF });
    } catch (err) {
        console.error(`  [${variante}] ERROR: ${err.message.split('\n')[0]}`);
        return null;
    }

    const kb = Math.round(fs.statSync(rutaPDF).size / 1024);
    console.log(`  [${variante}] ${kb} KB en ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${rutaPDF}`);
    return rutaPDF;
}

(async () => {
    const pedidas = process.argv.slice(2).filter(a => !a.startsWith('-'));
    const lista = pedidas.length ? pedidas : variantes;
    fs.mkdirSync(SALIDA, { recursive: true });
    console.log(`Salida: ${SALIDA}`);

    const navegador = await puppeteer.launch({ headless: 'new', protocolTimeout: 180000 });
    const fallidas = [];
    try {
        for (const v of lista) {
            if (await generar(navegador, v) === null) fallidas.push(v);
        }
    } finally {
        await navegador.close();
    }

    /*
      Salir con error si alguna variante falló. Antes el guion terminaba con
      código 0 pase lo que pase: una plantilla rota imprimía su ERROR entre el
      resto de la salida y dejaba en disco el PDF de la corrida anterior, que
      parecía recién generado. Un cambio se daba por verificado sin estarlo.
    */
    if (fallidas.length) {
        console.error(`\nFALLARON ${fallidas.length} de ${lista.length}: ${fallidas.join(', ')}`);
        console.error('Los PDF de esas variantes son de una corrida anterior; no los tomes como buenos.');
        process.exit(1);
    }
})().catch(e => { console.error(e); process.exit(1); });
