/*
  Ajustes de esquema que la aplicación necesita para funcionar.

  Este repositorio no tiene archivos de migración: el esquema se fue armando a
  mano. Esta función existe para que una columna que el código necesita no
  dependa de que alguien se acuerde de crearla en phpMyAdmin.

  Es idempotente: mira qué falta y solo agrega eso. Si algo falla, avisa pero
  NO tumba el servidor: una base sin permisos de ALTER debe seguir sirviendo
  los avalúos que ya existen.
*/
const db = require('./db');

// Columnas que el código escribe y que pudieron no existir nunca.
const COLUMNAS = [
    {
        tabla: 'avaluoenntity',
        columna: 'acabadosEdificacion',
        definicion: 'LONGTEXT NULL',
        motivo: 'tabla de acabados por recinto (se guardaba y se perdía)'
    },
    {
        tabla: 'avaluoenntity',
        columna: 'ofertasMercado',
        definicion: 'LONGTEXT NULL',
        motivo: 'comparables de mercado (se guardaban y se perdían)'
    }
];

async function asegurarEsquema() {
    const agregadas = [];
    for (const { tabla, columna, definicion, motivo } of COLUMNAS) {
        try {
            const [filas] = await db.query(
                `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
                [tabla, columna]
            );
            if (filas[0].n > 0) continue;
            await db.query(`ALTER TABLE \`${tabla}\` ADD COLUMN \`${columna}\` ${definicion}`);
            agregadas.push(`${tabla}.${columna} (${motivo})`);
        } catch (e) {
            console.warn(`[esquema] No se pudo asegurar ${tabla}.${columna}: ${e.code || e.message}`);
        }
    }
    if (agregadas.length) console.log('[esquema] Columnas agregadas:\n  - ' + agregadas.join('\n  - '));
    return agregadas;
}

module.exports = { asegurarEsquema };
