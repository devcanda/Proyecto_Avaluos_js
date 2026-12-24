/*
  Calibra el marco de la hoja: comprueba que la banda del membrete queda
  pegada al borde y no invade el cuerpo.

  Hace falta porque Chromium pinta la cabecera y el pie desplazados ~0,53 cm
  respecto del margen declarado (src/pdf/contexto.js lo compensa). Si una
  versión nueva de Chromium cambia ese desfase, la banda se come la primera
  línea de cada hoja y esto lo detecta:

      node tools/calibrar-marco.js
*/
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');
const { opcionesPDF, BANDA_SUPERIOR, BANDA_INFERIOR } = require('../src/pdf/contexto');
const { crearLectorImagenes } = require('../src/pdf/helpers');

(async () => {
    const leer = crearLectorImagenes(path.join(__dirname, '..', 'uploads'));
    const b64Membrete = leer('membrete_1.png') || leer('membrete_1.jpg') || leer('membrete.jpg');
    const ruta = path.join(os.tmpdir(), 'calibracion-marco.pdf');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        @page{size:letter} body{margin:0}
        .m{height:3cm;background:#ff0000;break-inside:avoid;margin-bottom:4px}
    </style></head><body>${'<div class="m"></div>'.repeat(14)}</body></html>`;

    const navegador = await puppeteer.launch({ headless: 'new' });
    const pagina = await navegador.newPage();
    await pagina.setContent(html, { waitUntil: 'domcontentloaded' });
    await pagina.pdf({ ...opcionesPDF({ b64Membrete }), path: ruta });
    await navegador.close();

    console.log(`PDF de calibración: ${ruta}`);
    console.log(`Banda superior: ${BANDA_SUPERIOR} · banda inferior: ${BANDA_INFERIOR}`);
    console.log('Revise en la hoja 2:');
    console.log('  · la banda del membrete toca el borde superior, sin franja blanca encima;');
    console.log('  · el primer bloque rojo se ve COMPLETO, sin que la banda le tape el borde;');
    console.log('  · la franja inferior del membrete llega al borde de abajo.');
    console.log('Si no cuadra, ajuste DESFASE_CHROMIUM en src/pdf/contexto.js.');
})();
