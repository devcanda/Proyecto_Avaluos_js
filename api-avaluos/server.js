const express = require('express');
const cors = require('cors');
const db = require('./src/config/db');

const multer = require('multer');
const puppeteer = require('puppeteer');
const { construirContexto } = require('./src/pdf/contexto');
const { comoArreglo } = require('./src/pdf/helpers');
const { generarPDF } = require('./src/pdf/render');
const { asegurarEsquema } = require('./src/config/migraciones');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsDir) },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadFiles = multer({ storage: storage }).fields([
    { name: 'fotoFachada', maxCount: 1 },
    { name: 'fotoMapa', maxCount: 1 },
    { name: 'fotosAnexos', maxCount: 20 },
    { name: 'membrete', maxCount: 1 }
]);

/*
  Las tablas dinámicas del formulario (acabados por recinto y comparables de
  mercado) llegan como arreglos y la columna es de texto, así que viajan como
  JSON —igual que fotos_anexos—.

  Antes aquí decía `delete datos.acabadosEdificacion; delete datos.ofertasMercado;`:
  el formulario las capturaba, el informe las esperaba, y en medio se borraban.
  Por eso el PDF imprimía siempre "Sin detalles de acabados" y la tabla de
  comparables salía vacía.
*/
/*
  Las 22 columnas de valoración son decimal(20,6), así que MySQL devuelve
  "80.000000" donde el usuario escribió 80, y el formulario lo pintaba tal cual:
  un área de 80 m² aparecía como 80,000000 al reabrir el avalúo.

  Se recortan los ceros sobrantes SOBRE EL TEXTO, sin pasar por Number(): un
  decimal(20,6) admite veinte dígitos y convertirlo a número de JavaScript
  perdería precisión en los valores grandes.

  Qué columnas recortar lo dicen los metadatos que devuelve el propio MySQL
  (tipo 246, NEWDECIMAL), no el aspecto del valor: así no se toca un campo de
  texto que casualmente contenga algo parecido a un decimal.
*/
const TIPO_DECIMAL = 246;

function recortarDecimales(fila, campos) {
    if (!Array.isArray(campos)) return;
    for (const campo of campos) {
        if (campo.columnType !== TIPO_DECIMAL) continue;
        const valor = fila[campo.name];
        if (valor === null || valor === undefined || valor === '') continue;
        fila[campo.name] = String(valor).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    }
}

function guardarTablasDinamicas(datos) {
    for (const campo of ['acabadosEdificacion', 'ofertasMercado']) {
        datos[campo] = JSON.stringify(Array.isArray(datos[campo]) ? datos[campo] : []);
    }
}

app.get('/api/dashboard', async (req, res) => {
    try {
        const hoy = new Date().toISOString().split('T')[0];
        const [atrasados] = await db.query('SELECT COUNT(*) AS total FROM avaluoenntity WHERE fecha_limite_entrega < ? AND estado = "Activo"', [hoy]);
        const [enProceso] = await db.query('SELECT COUNT(*) AS total FROM avaluoenntity WHERE fecha_limite_entrega >= ? AND estado = "Activo"', [hoy]);
        const [pendientes] = await db.query('SELECT COUNT(*) AS total FROM avaluoenntity WHERE fecha_limite_entrega IS NULL AND estado = "Activo"');
        res.json({ atrasados: atrasados[0].total, enProceso: enProceso[0].total, pendientes: pendientes[0].total });
    } catch (error) { res.status(500).json({ error: "Error en indicadores" }); }
});

app.get('/api/avaluos', async (req, res) => {
    try {
        const [filas] = await db.query(`SELECT id, fechaRegistro, fecha_limite_entrega, estado, Solicitante AS solicitante, NumeroDocumento AS documento, TipoDeAvaluo AS tipo_avaluo, FechaDeVisita AS fecha_visita, DATE_FORMAT(FechaDeVisita, '%Y-%m-%d') AS fecha_vis_formato FROM avaluoenntity ORDER BY id DESC`);
        res.json(filas);
    } catch (error) { res.status(500).json({ error: "Error al obtener el listado" }); }
});

app.put('/api/avaluos/:id/tiempo', async (req, res) => {
    try {
        await db.query('UPDATE avaluoenntity SET fecha_limite_entrega = ? WHERE id = ?', [req.body.fecha_limite ? req.body.fecha_limite : null, req.params.id]);
        res.json({ mensaje: "Fecha límite asignada." });
    } catch (error) { res.status(500).json({ error: "Error interno." }); }
});

app.put('/api/avaluos/:id/finalizar', async (req, res) => {
    try { await db.query('UPDATE avaluoenntity SET estado = "Finalizado" WHERE id = ?', [req.params.id]); res.json({ mensaje: "Finalizado." }); } catch (error) { res.status(500).json({ error: "Error." }); }
});

app.put('/api/avaluos/:id/reactivar', async (req, res) => {
    try { await db.query('UPDATE avaluoenntity SET estado = "Activo" WHERE id = ?', [req.params.id]); res.json({ mensaje: "Reactivado." }); } catch (error) { res.status(500).json({ error: "Error." }); }
});

app.get('/api/avaluos/:id', async (req, res) => {
    try {
        const [filas, campos] = await db.query('SELECT * FROM avaluoenntity WHERE id = ?', [req.params.id]);
        if (filas.length === 0) return res.status(404).json({ error: 'Avalúo no encontrado' });
        // Las tablas dinámicas se guardan como texto JSON; el formulario las
        // espera como arreglos para poder editarlas.
        const avaluo = { ...filas[0] };
        for (const campo of ['acabadosEdificacion', 'ofertasMercado']) avaluo[campo] = comoArreglo(avaluo[campo]);
        recortarDecimales(avaluo, campos);
        res.json(avaluo);
    } catch (error) { console.error(error); res.status(500).json({ error: 'Error al consultar el avalúo.' }); }
});

app.post('/api/avaluos', uploadFiles, async (req, res) => {
    try {
        const datos = JSON.parse(req.body.datosFormulario);
        guardarTablasDinamicas(datos);
        datos.estado = 'Activo'; datos.fechaRegistro = new Date().toISOString().split('T')[0];

        if (req.files['fotoFachada']) datos.foto_fachada = req.files['fotoFachada'][0].filename;
        if (req.files['fotoMapa']) datos.foto_mapa = req.files['fotoMapa'][0].filename;
        
        const metaAnexos = JSON.parse(req.body.metaAnexos || '[]');
        let anexosFinales = [];
        let nuevosArchivos = req.files['fotosAnexos'] || [];
        let nuevosIndex = 0;

        for (let meta of metaAnexos) {
            if (meta.tipo === 'nuevo' && nuevosArchivos[nuevosIndex]) {
                anexosFinales.push({ filename: nuevosArchivos[nuevosIndex].filename, titulo: meta.titulo });
                nuevosIndex++;
            }
        }
        datos.fotos_anexos = JSON.stringify(anexosFinales);

        const columnas = Object.keys(datos);
        const placeholders = columnas.map(() => '?').join(', ');
        const valores = Object.values(datos);

        const query = `INSERT INTO avaluoenntity (${columnas.join(', ')}) VALUES (${placeholders})`;
        const [resultado] = await db.query(query, valores);
        res.json({ mensaje: "Guardado correctamente", id: resultado.insertId });

    } catch (error) { console.error(error); res.status(500).json({ error: "Error al guardar." }); }
});

app.put('/api/avaluos/:id', uploadFiles, async (req, res) => {
    try {
        const datos = JSON.parse(req.body.datosFormulario);
        guardarTablasDinamicas(datos);
        delete datos.id;

        if (req.files['fotoFachada']) datos.foto_fachada = req.files['fotoFachada'][0].filename;
        if (req.files['fotoMapa']) datos.foto_mapa = req.files['fotoMapa'][0].filename;

        const metaAnexos = JSON.parse(req.body.metaAnexos || '[]');
        let anexosFinales = [];
        let nuevosArchivos = req.files['fotosAnexos'] || [];
        let nuevosIndex = 0;

        for (let meta of metaAnexos) {
            if (meta.tipo === 'viejo') {
                anexosFinales.push({ filename: meta.filename, titulo: meta.titulo });
            } else if (meta.tipo === 'nuevo' && nuevosArchivos[nuevosIndex]) {
                anexosFinales.push({ filename: nuevosArchivos[nuevosIndex].filename, titulo: meta.titulo });
                nuevosIndex++;
            }
        }
        datos.fotos_anexos = JSON.stringify(anexosFinales);

        const columnas = Object.keys(datos);
        const valores = Object.values(datos);
        const setClause = columnas.map(k => `${k} = ?`).join(', ');

        const query = `UPDATE avaluoenntity SET ${setClause} WHERE id = ?`;
        await db.query(query, [...valores, req.params.id]);
        res.json({ mensaje: "Actualizado correctamente." });

    } catch (error) { console.error(error); res.status(500).json({ error: "Error de SQL" }); }
});

app.get('/api/avaluos/:id/pdf-status', async (req, res) => { res.status(200).json({ status: "OK" }); });

app.post('/api/plantillas', uploadFiles, async (req, res) => {
    try {
        const config = JSON.parse(req.body.configuracion);
        let membrete_url = null;
        if (req.files && req.files['membrete']) {
            membrete_url = req.files['membrete'][0].filename;
        } else {
            const [oldPlantilla] = await db.query('SELECT membrete_url FROM plantillas_pdf WHERE es_predeterminada = 1 LIMIT 1');
            if (oldPlantilla.length > 0) membrete_url = oldPlantilla[0].membrete_url;
        }

        await db.query('UPDATE plantillas_pdf SET es_predeterminada = 0');
        
        const ajustes = JSON.stringify({ ejeX: config.ejeX, ejeY: config.ejeY, escala: config.escala });
        const query = `INSERT INTO plantillas_pdf (nombre, configuracion_campos, ajustes_membrete, membrete_url, es_predeterminada) VALUES (?, ?, ?, ?, 1)`;
        
        await db.query(query, [config.nombre, JSON.stringify(config.estructuraLienzo), ajustes, membrete_url]);
        res.json({ mensaje: "Plantilla guardada exitosamente" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al guardar plantilla." });
    }
});
// ==============================================================================
// 🎯 GENERADOR DE PDF CON EL ORDEN OFICIAL INCORPORADO
// ==============================================================================
/*
  INFORME EN PDF.

  Toda la maquetación vive en views/ y toda la preparación de datos en
  src/pdf/. Esta ruta solo hace lo suyo: buscar el avalúo, buscar la plantilla
  activa, pedir el PDF y entregarlo.

  Para trabajar el diseño NO hace falta levantar esto ni tener MySQL arriba:
      node tools/preview-pdf.js
  genera el mismo informe con datos de prueba (poco, normal y mucho texto).
*/
app.get('/api/avaluos/:id/pdf', async (req, res) => {
    let browser;
    try {
        const id = req.params.id;
        const [filas] = await db.query('SELECT * FROM avaluoenntity WHERE id = ?', [id]);
        if (filas.length === 0) return res.status(404).send("<h2>Avalúo no encontrado</h2>");

        const [plantillas] = await db.query('SELECT * FROM plantillas_pdf WHERE es_predeterminada = 1 LIMIT 1');
        if (plantillas.length === 0) {
            return res.status(404).send('<div style="padding: 50px; text-align: center; color: red;">No hay una plantilla configurada en el Gestor de Plantillas.</div>');
        }

        let bloques = [];
        try { bloques = JSON.parse(plantillas[0].configuracion_campos || '[]'); } catch (e) { /* plantilla sin bloques: informe vacío, no error */ }

        const contexto = construirContexto({
            datos: filas[0],
            uploadsDir,
            plantilla: plantillas[0],
            bloques
        });

        const rutaPDF = path.join(uploadsDir, `Avaluo_${id}.pdf`);
        browser = await puppeteer.launch({ headless: 'new', protocolTimeout: 180000 });
        await generarPDF({ navegador: browser, contexto, rutaPDF });

        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('Surrogate-Control', 'no-store');
        res.sendFile(rutaPDF);

    } catch (error) {
        console.error(error);
        res.status(500).send(`<div style="font-family: Arial; padding: 50px; text-align: center;"><h2 style="color: red;">❌ Error al generar el PDF</h2><p>${error.message}</p></div>`);
    } finally {
        if (browser) await browser.close();
    }
});

const PORT = 3000;

// Antes de atender, asegurar que el esquema tiene lo que el código escribe.
asegurarEsquema().catch(e => console.warn('[esquema] revisión omitida:', e.message));
app.listen(PORT, () => { console.log(`Servidor Backend corriendo en http://localhost:${PORT}`); });