/*
  Render del informe a PDF. Único camino: lo usan la ruta del servidor y el
  previsualizador de diseño, así que lo que se ve al iterar es exactamente lo
  que recibe el cliente.
*/
const ejs = require('ejs');
const path = require('path');
const { opcionesPDF } = require('./contexto');

const PLANTILLA = path.join(__dirname, '..', '..', 'views', 'pdf-template.ejs');

/*
  Espera a que el documento esté REALMENTE listo para imprimir.

  Antes se usaba waitUntil:'networkidle0'. Con las fotos incrustadas en base64
  no hay tráfico de red que pueda quedar en reposo, y en un informe con
  registro fotográfico completo (18 MB de HTML) la espera no se cumplía nunca:
  el PDF moría con "Navigation timeout of 60000 ms exceeded" justo en los
  avalúos más completos. Ahora se espera lo que de verdad importa: que las
  imágenes estén decodificadas y las fuentes cargadas.
*/
async function esperarListo(pagina) {
    await pagina.evaluate(async () => {
        await Promise.all(Array.from(document.images).map(img =>
            img.complete ? Promise.resolve() : img.decode().catch(() => {})
        ));
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
}

/*
  contexto: lo que devuelve construirContexto().
  Devuelve el buffer del PDF; si se indica rutaPDF, además lo deja en disco.
*/
async function generarPDF({ navegador, contexto, rutaPDF = null, plantilla = PLANTILLA }) {
    const html = await ejs.renderFile(plantilla, contexto);
    const pagina = await navegador.newPage();
    try {
        await pagina.setContent(html, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await esperarListo(pagina);
        const opciones = opcionesPDF({
            b64Membrete: contexto.b64MembreteFinal,
            configMembrete: contexto.configMembrete
        });
        return await pagina.pdf(rutaPDF ? { ...opciones, path: rutaPDF } : opciones);
    } finally {
        await pagina.close();
    }
}

module.exports = { generarPDF, esperarListo, PLANTILLA };
