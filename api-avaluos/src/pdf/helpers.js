/*
  Helpers de render del informe PDF.
  Extraídos de la ruta GET /api/avaluos/:id/pdf para que el servidor y el
  previsualizador (tools/preview-pdf.js) usen EXACTAMENTE el mismo código:
  si el formato cambia aquí, cambia en los dos lados a la vez.
  No tocan base de datos ni red: reciben datos y devuelven datos.
*/
const fs = require('fs');
const path = require('path');

const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

// Lector de imágenes a base64 ligado a una carpeta de uploads.
const crearLectorImagenes = (uploadsDir) => (filename) => {
    if (!filename) return '';
    try {
        const filepath = path.join(uploadsDir, filename);
        if (fs.existsSync(filepath)) {
            const ext = path.extname(filepath).substring(1) || 'jpg';
            return `data:image/${ext};base64,${fs.readFileSync(filepath).toString('base64')}`;
        }
    } catch (e) { /* una imagen perdida nunca aborta el informe */ }
    return '';
};

const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        const dd = String(d.getUTCDate()).padStart(2, '0');
        const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
        const yyyy = d.getUTCFullYear();
        return `${dd}/${mm}/${yyyy}`;
    } catch (e) { return dateStr; }
};

// Formato colombiano. Devuelven '' en cero para no ensuciar el informe
// con "0.000000", que era lo que se imprimía antes.
const fmtMoneda = (v) => {
    const n = num(v);
    if (n === 0) return '';
    return '$ ' + n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const fmtNumero = (v) => {
    const n = num(v);
    if (n === 0) return '';
    return n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const fmtPorcentaje = (v) => {
    const n = num(v);
    if (n === 0) return '';
    return n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %';
};

// Evita la unidad duplicada ("8.451,11 M² M²", "128 METROS CUADRADOS M²"):
// solo agrega "M²" si el funcionario no escribió ya la unidad en el campo.
const areaM2 = (valor) => {
    const s = String(valor == null ? '' : valor).trim();
    if (!s) return '';
    return /m²|m2|metro/i.test(s) ? s : `${s} M²`;
};

const escapeHTML = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/*
  Cierre de la valoración.
  Se prefiere el valor total guardado (CVTValor / CVEValor) sobre el producto
  área x valor unitario: la plantilla multiplicaba siempre, y con un área mal
  digitada imprimía cifras absurdas (un avalúo con CVEValor=720.000.000 salía
  como 563.000.000.000.000). El producto queda solo como respaldo cuando no
  hay total guardado.
*/
const calcularValoracion = (datos) => {
    const valorTerreno = num(datos.CVTValor) > 0
        ? num(datos.CVTValor)
        : num(datos.CVTArea) * num(datos.CVTValorUnitario);
    const valorEdificaciones = num(datos.CVEValor) > 0
        ? num(datos.CVEValor)
        : num(datos.CVEArea) * num(datos.CVEValorUnitario);
    const valorTotal = valorTerreno + valorEdificaciones;
    return {
        terreno: valorTerreno,
        edificaciones: valorEdificaciones,
        total: valorTotal,
        pctTerreno: valorTotal > 0 ? (valorTerreno / valorTotal) * 100 : 0,
        pctEdificaciones: valorTotal > 0 ? (valorEdificaciones / valorTotal) * 100 : 0
    };
};

/*
  Los anexos viajan como DATOS a la plantilla (no como HTML armado aquí).
  Si un archivo no existe, el anexo queda con b64 vacío y la plantilla pinta
  un placeholder: una foto perdida nunca aborta el informe.
*/
const construirAnexos = (fotosAnexosJSON, getBase64Image) => {
    if (!fotosAnexosJSON) return [];
    try {
        const anexosObj = typeof fotosAnexosJSON === 'string' ? JSON.parse(fotosAnexosJSON) : fotosAnexosJSON;
        if (!Array.isArray(anexosObj)) return [];
        return anexosObj.map((anexo, i) => ({
            id_foto: String(anexo.id || i + 1),
            titulo: anexo.titulo || '',
            b64: getBase64Image(anexo.filename || anexo.url)
        }));
    } catch (e) {
        console.error('Error parseando anexos:', e);
        return [];
    }
};

/*
  Normaliza las tablas dinámicas del formulario (acabados por recinto y
  comparables de mercado). Llegan como arreglo o como texto JSON según de
  dónde venga la fila, y la plantilla siempre espera un arreglo.
*/
const comoArreglo = (valor) => {
    if (Array.isArray(valor)) return valor;
    if (typeof valor === 'string' && valor.trim()) {
        try { const v = JSON.parse(valor); return Array.isArray(v) ? v : []; } catch (e) { return []; }
    }
    return [];
};

module.exports = {
    num, crearLectorImagenes, formatDate,
    fmtMoneda, fmtNumero, fmtPorcentaje,
    areaM2, escapeHTML,
    calcularValoracion, construirAnexos, comoArreglo
};
