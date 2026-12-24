/*
  Componentes del informe: devuelven el HTML de una pieza del diseño.

  Existen para que cada sección se DECLARE (una lista de etiqueta/valor) en vez
  de repetir cien veces el mismo <tr><td>. Así, cambiar el aspecto de todas las
  tablas del informe es cambiar una función, no ochocientas líneas de plantilla.
*/
const { escapeHTML } = require('./helpers');

const txt = (v) => escapeHTML(v == null ? '' : v);

/*
  Tabla de pares etiqueta / valor.
  filas: [['Municipio', 'TULUÁ'], ['CHIP', '', {codigo:true}], ...]
  Las filas sin valor se conservan a propósito: en un informe de avalúo un
  campo vacío es información (dice que no aplica o que no se obtuvo), y así
  dos informes del mismo tipo de bien se leen en la misma posición.
*/
function pares(filas) {
    if (!filas || !filas.length) return '';
    const cuerpo = filas.map(([etiqueta, valor, op = {}]) => {
        const clases = ['valor', op.codigo ? 'codigo' : '', op.clase || ''].filter(Boolean).join(' ');
        return `<tr><td class="etiqueta">${txt(etiqueta)}</td><td class="${clases}">${op.crudo ? (valor || '') : txt(valor)}</td></tr>`;
    }).join('');
    return `<table class="pares"><tbody>${cuerpo}</tbody></table>`;
}

/*
  Variante de cuatro columnas: dos pares por renglón.
  filas: [[['Acueducto','Sí'], ['Alcantarillado','Sí']], [['Telefonía','No']]]
  Un renglón con un solo par ocupa el ancho completo con colspan, para que no
  quede una celda huérfana rompiendo la cebra.
*/
function paresCuadruples(filas) {
    if (!filas || !filas.length) return '';
    const cuerpo = filas.map(par => {
        const [a, b] = par;
        if (!a) return '';
        const celdaA = `<td class="etiqueta">${txt(a[0])}</td><td class="valor">${txt(a[1])}</td>`;
        const celdaB = b
            ? `<td class="etiqueta">${txt(b[0])}</td><td class="valor">${txt(b[1])}</td>`
            : '<td class="valor" colspan="2"></td>';
        return `<tr>${celdaA}${celdaB}</tr>`;
    }).join('');
    return `<table class="pares cuadruple"><tbody>${cuerpo}</tbody></table>`;
}

/*
  Tabla con encabezado azul.
  columnas: ['TIPO', 'CALIDAD', 'ESTADO']  (o [{texto, ancho, alinear}])
  filas:    [['Pisos', 'Normal', 'Bueno'], ...]
*/
function matriz(columnas, filas, opciones = {}) {
    const cols = (columnas || []).map(c => (typeof c === 'string' ? { texto: c } : c));
    const th = cols.map(c => {
        const estilo = [c.ancho ? `width:${c.ancho}` : '', c.alinear ? `text-align:${c.alinear}` : ''].filter(Boolean).join(';');
        return `<th${estilo ? ` style="${estilo}"` : ''}>${txt(c.texto)}</th>`;
    }).join('');

    let cuerpo;
    if (!filas || !filas.length) {
        cuerpo = `<tr><td colspan="${cols.length}" style="text-align:center; color:#9aa4b2;">${txt(opciones.vacio || 'Sin información registrada')}</td></tr>`;
    } else {
        cuerpo = filas.map(fila => {
            const celdas = fila.map((celda, i) => {
                const val = Array.isArray(celda) ? celda[0] : celda;
                const op = Array.isArray(celda) ? (celda[1] || {}) : {};
                const clase = [i === 0 && opciones.primeraEsEtiqueta ? 'col-etiqueta' : '', op.clase || ''].filter(Boolean).join(' ');
                const estilo = cols[i] && cols[i].alinear ? ` style="text-align:${cols[i].alinear}"` : '';
                return `<td${clase ? ` class="${clase}"` : ''}${estilo}>${txt(val)}</td>`;
            }).join('');
            return `<tr${fila.clase ? ` class="${fila.clase}"` : ''}>${celdas}</tr>`;
        }).join('');
    }
    return `<table class="matriz"><thead><tr>${th}</tr></thead><tbody>${cuerpo}</tbody></table>`;
}

// Franja azul con la cifra destacada (ÁREA LOTE, ÁREA VALORADA, TIEMPO DE
// COMERCIALIZACIÓN): el patrón que hace legible de un vistazo el dato clave.
function destacado(rotulo, cifra) {
    return `<div class="destacado"><div class="rotulo">${txt(rotulo)}</div><div class="cifra">${txt(cifra || '—')}</div></div>`;
}

/*
  Seleccionables en rejilla alineada: columnas fijas, filas cebra y casilla
  cuadrada. Antes fluían como texto corrido y se desalineaban, sobre todo en
  Dotación Comunal, donde 31 casillas quedaban en renglones irregulares.
*/
function renderChecks(items, columnas) {
    const cols = columnas || 3;
    if (!items || items.length === 0) return '';
    let html = '<table class="rejilla-checks"><tbody>';
    for (let i = 0; i < items.length; i += cols) {
        html += '<tr>';
        for (let c = 0; c < cols; c++) {
            const it = items[i + c];
            if (!it) { html += '<td></td>'; continue; }
            html += `<td><span class="chk${it.on ? ' chk-on' : ''}"></span>${txt(it.label)}</td>`;
        }
        html += '</tr>';
    }
    return html + '</tbody></table>';
}

/*
  Capítulo "ANEXOS": hoja nueva y las fotos en el mismo orden en que el
  funcionario las dejó en el formulario, fluyendo en las dos columnas como
  cualquier otra tarjeta. Cada foto con su pie es indivisible, así el rótulo
  nunca queda separado de su imagen.

  Se probó también una rejilla fija de dos por renglón, que se lee 1-2 arriba y
  3-4 abajo: se descartó porque cuando una foto es más baja que su pareja el
  renglón deja el hueco, y costaba dos hojas más en un informe con registro
  fotográfico completo. En el flujo las fotos se empaquetan solas y el pie
  numerado deja claro el orden.
*/
function renderAnexos(lista) {
    if (!lista || lista.length === 0) return '';
    const fotos = lista.map(foto => {
        const pie = foto.titulo ? `<div class="pie">${txt(foto.titulo)}</div>` : '';
        const img = foto.b64
            ? `<img src="${foto.b64}" />`
            : '<div class="sin-foto" style="height:6cm">Imagen no disponible</div>';
        return `<div class="anexo">${pie}${img}</div>`;
    }).join('');
    /*
      Los anexos salen del flujo de dos columnas y forman su propio capítulo a
      ancho completo, como el reporte fotográfico de la plantilla de
      referencia: rejilla uniforme de dos por renglón.

      Antes viajaban dentro del flujo, así que una foto vertical suelta
      quedaba encajada en la columna izquierda con el texto legal al lado.

      La rejilla se arma con inline-block y text-align:center —no con flex ni
      grid, que Chromium fragmenta mal entre páginas al imprimir—. Así el
      último renglón incompleto queda centrado en vez de pegado a la
      izquierda.

      NO empieza en hoja nueva (decisión de Diego, 24 de diciembre). El salto
      obligado dejaba 11 a 14 cm en blanco al pie del capítulo de valoración,
      que es donde termina el cuerpo. Ahora las primeras fotos llenan ese
      espacio. El título no se queda huérfano: 'titulo-seccion' lleva
      break-after: avoid, y cada foto es indivisible.
    */
    return `<div class="ancho-total">
                <div class="titulo-seccion"><span class="vineta"></span>Anexos fotográficos</div>
                <div class="rejilla-anexos">${fotos}</div>
            </div>`;
}

module.exports = { pares, paresCuadruples, matriz, destacado, renderChecks, renderAnexos };
