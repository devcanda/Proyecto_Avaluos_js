/*
  Datos de prueba para el previsualizador del informe.
  La gracia es el "estrés": el mismo informe con poco, con normal y con mucho
  texto, que es justo donde la maquetación se rompía.

  Los campos se descubren leyendo pdf-template.ejs, así que al agregar un campo
  nuevo a la plantilla aparece solo en las pruebas, sin tocar este archivo.
*/
const fs = require('fs');
const path = require('path');

const DIR_VISTAS = path.join(__dirname, '..', 'views');
const UPLOADS = path.join(__dirname, '..', 'uploads');

// Todos los .ejs del informe: el armazón y cada sección.
function plantillas(dir = DIR_VISTAS, acc = []) {
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
        const ruta = path.join(dir, entrada.name);
        if (entrada.isDirectory()) plantillas(ruta, acc);
        else if (entrada.name.endsWith('.ejs')) acc.push(ruta);
    }
    return acc;
}

// Campos que el informe consume como datos.X, estén en el armazón o en
// cualquiera de las secciones.
function camposDeLaPlantilla() {
    const encontrados = new Set();
    for (const ruta of plantillas()) {
        const ejs = fs.readFileSync(ruta, 'utf8');
        for (const m of ejs.matchAll(/datos\.([A-Za-z0-9_]+)/g)) encontrados.add(m[1]);
    }
    // Estas dos se arman aparte: son tablas, no valores sueltos.
    encontrados.delete('acabadosEdificacion');
    encontrados.delete('ofertasMercado');
    return [...encontrados].sort();
}

/*
  Fotografías de prueba. Se ordenan por tamaño y se descartan las pequeñas:
  en uploads conviven fotos de inmuebles con recortes de firma escaneada, y
  una firma de 20 KB como "fachada" hace imposible juzgar la maquetación.
*/
function imagenesDisponibles() {
    try {
        return fs.readdirSync(UPLOADS)
            .filter(f => /\.(jpe?g|png)$/i.test(f) && !/^membrete|^firma/i.test(f))
            .map(f => ({ f, tam: fs.statSync(path.join(UPLOADS, f)).size }))
            .filter(x => x.tam > 150 * 1024)
            .sort((a, b) => b.tam - a.tam)
            .map(x => x.f);
    } catch (e) { return []; }
}

const LOREM = 'El predio valorado corresponde a una edificación de uso residencial ubicada en zona consolidada del municipio, con acceso por vía pavimentada en buen estado de conservación y cobertura completa de servicios públicos domiciliarios. ';

const repetir = (texto, veces) => texto.repeat(veces).trim();

// Valor de relleno coherente con el nombre del campo, para que el informe de
// prueba se lea como un informe y no como una grilla de "xxx".
function valorPara(campo, variante) {
    const largo = variante === 'maximo';
    const corto = variante === 'minimo';
    if (/^Fecha|Fecha$/.test(campo)) return '2026-04-03';
    if (/^Year/.test(campo)) return '1998';
    // El orden importa: 'AreaValoradaObservaciones' es un texto, no un valor,
    // y 'AreaValorada' es un área aunque su nombre contenga "Valor".
    if (/Observaciones|Descripcion|Diagnostico|Comentarios|Comportamiento|Perspectivas/i.test(campo)) {
        if (corto) return '';
        return largo ? repetir(LOREM, 12) : repetir(LOREM, 2);
    }
    if (/^Area|Frente|Fondo/i.test(campo)) return corto ? '' : '160';
    if (/Valor|Mensualidad|Admon/i.test(campo)) return corto ? '' : '296880000';
    if (/Porcentaje|Indice|Coeficiente/i.test(campo)) return corto ? '' : '45,5';
    if (/^P_/.test(campo)) return 'Sí';
    if (/Estado$/.test(campo)) return 'Bueno';
    if (/Calidad$/.test(campo)) return 'Normal';
    if (/^Predio/.test(campo)) return corto ? '' : '2';
    if (/NE$|DAM$/.test(campo)) return corto ? '' : 'Media';
    if (corto) return '';
    return largo
        ? 'Valor extenso de prueba para verificar el comportamiento del renglón cuando el contenido desborda el ancho de su columna'
        : 'Normal';
}

// Cadena sin un solo espacio: no hay donde partir el renglón salvo que el CSS
// lo permita explícitamente. Es el caso de un CHIP o una cédula catastral.
const CODIGO_SIN_ESPACIOS = '7683400010000' + '0'.repeat(40) + 'AAA7683400010000BBB7683400010000CCC';

function tablaAcabados(n) {
    const recintos = ['Sala - comedor', 'Cocina', 'Alcoba principal', 'Alcoba 2', 'Baño social', 'Baño privado', 'Zona de ropas', 'Garaje', 'Patio interior', 'Estudio'];
    return Array.from({ length: n }, (_, i) => ({
        recinto: recintos[i % recintos.length] + (n > recintos.length ? ` (${i + 1})` : ''),
        pisos: i % 2 ? 'Porcelanato gris 60x60' : 'Cerámica esmaltada',
        muros: i % 2 ? 'Pañete y pintura vinilo tipo 1' : 'Enchape cerámico hasta 1.80 m'
    }));
}

function tablaOfertas(n) {
    return Array.from({ length: n }, (_, i) => ({
        direccion: `Calle ${30 + i} No. ${10 + i}A - ${20 + i} Barrio Villa Campestre`,
        edad: `${5 + i} años`,
        areaLote: `${150 + i * 10} m²`,
        areaConstr: `${120 + i * 8} m²`,
        valorConstr: `$ ${(1800000 + i * 50000).toLocaleString('es-CO')}`,
        valorComercial: `$ ${(290000000 + i * 12000000).toLocaleString('es-CO')}`,
        fuente: i % 2 ? 'Fincaraíz' : 'Oferta directa propietario'
    }));
}

function anexos(n, imagenes) {
    return Array.from({ length: n }, (_, i) => ({
        id: i + 1,
        titulo: `Registro fotográfico ${i + 1} — ${['Fachada principal', 'Sala', 'Cocina', 'Alcoba', 'Baño', 'Patio', 'Garaje', 'Zona de ropas'][i % 8]}`,
        filename: imagenes.length ? imagenes[i % imagenes.length] : ''
    }));
}

/*
  Casillas de selección. Van aparte porque son booleanos, no texto, y porque
  las de dotación comunal se arman por código en la sección (el nombre del
  campo sale del rótulo), así que no aparecen al leer los .ejs.
*/
const CHECKS_SECTOR = ['Aire', 'AguasServidas', 'Basura', 'Inseguridad', 'Ruido',
    'Alamedas', 'Alumbrado', 'Arborizacion', 'Ciclorutas', 'Paradero', 'Parques', 'ZonasVerdes'];
// Los nombres salen del mapa rótulo -> columna de predio-dotacion.ejs, que es
// la fuente de verdad. Hasta el 24 de diciembre estaban aquí los nombres
// derivados del rótulo, y 15 de las 31 casillas nunca se marcaban en el
// previsualizador: el informe de prueba salía más corto que el real.
const CHECKS_DOTACION = ['DCAACentral', 'DCBBQ', 'DCBicicletero', 'DCBombaEyec',
    'DCCalefaccion', 'DCCanchaMultiuso', 'DCCanchaSquash', 'DCCCTV', 'DCCitofonia',
    'DCClubHouse', 'DCEquipoDePresion', 'DCGarajesResidentes', 'DCGarajesVisitantes',
    'DCGimnasio', 'DCGolfito', 'DCGuarderia', 'DCJuegosNinos', 'DCPiscina',
    'DCPlantaElectrica', 'DCPorteria', 'DCSalonComunal', 'DCSalonDeJuegos', 'DCSauna',
    'DCShutBasuras', 'DCTanqueDeAgua', 'DCTeatrino', 'DCTerrazaComunal', 'DCTurco',
    'DCVigilancia24Horas', 'DCZonaVerde', 'DCOtros'];

const TAMANOS = {
    minimo: { acabados: 0, ofertas: 0, anexos: 0 },
    normal: { acabados: 5, ofertas: 4, anexos: 6 },
    maximo: { acabados: 20, ofertas: 12, anexos: 30 },
    /*
      HOSTIL. No imita un avalúo real: busca los bordes que las otras tres no
      tocan y que una revisión señaló como riesgo sin medir (24 de diciembre).
      Tres cosas a la vez: códigos largos sin un solo espacio donde partir,
      celdas de tabla con texto de muchos renglones —que podrían obligar a
      partir una fila, cosa que el diseño prohíbe— y descripciones de veinte
      renglones en los cuadros de valoración, que son indivisibles.
      Ocho acabados a propósito: es el umbral exacto donde la tarjeta deja de
      recibir 'larga' (predio-dotacion.ejs mira `length > 8`).
    */
    extremo: { acabados: 8, ofertas: 3, anexos: 7, hostil: true }
};

function construirFixture(variante = 'normal') {
    if (!TAMANOS[variante]) throw new Error(`Variante desconocida: ${variante}. Use: ${Object.keys(TAMANOS).join(', ')}`);
    const t = TAMANOS[variante];
    const imagenes = imagenesDisponibles();

    const datos = { id: 999 };
    for (const campo of camposDeLaPlantilla()) datos[campo] = valorPara(campo, variante);

    // Las casillas son booleanas; en la variante mínima no hay ninguna marcada.
    [...CHECKS_SECTOR, ...CHECKS_DOTACION].forEach((campo, i) => {
        datos[campo] = variante === 'minimo' ? false : (i % 5 !== 0);
    });

    // Identificación: siempre presente, incluso en la variante mínima, porque
    // sin ella el informe no es un informe.
    Object.assign(datos, {
        Direccion: variante === 'maximo'
            ? 'LOTE G 33 CUARTA ETAPA URBANIZACIÓN VILLA CAMPESTRE, MANZANA D, CASA 14, SECTOR NORORIENTAL DEL MUNICIPIO'
            : 'CARRERA 31 #24 - 54 BARRIO CÉSPEDES',
        Departamento: 'VALLE DEL CAUCA',
        Municipio: 'TULUÁ',
        Barrio: variante === 'minimo' ? '' : 'Villa Campestre',
        CodigoDane: '76834',
        Propietario: variante === 'maximo' ? 'Olmedo Jiménez González y María Fernanda Restrepo Ocampo de Jiménez' : 'Olmedo Jiménez González',
        Solicitante: 'Jenifer Cleves Grijalba',
        TipoDeAvaluo: 'Tasación normal',
        FinalidadDelAvaluo: 'Valor comercial',
        Estrato: '5',
        Latitud: '4.07241',
        Longitud: '-76.18814',
        CVTArea: '160', CVTValorUnitario: '950000', CVTValor: '152000000',
        CVEArea: '136', CVEValorUnitario: '1065000', CVEValor: '144880000',
        CVTDescripcion: 'Terreno', CVEDescripcion: 'Edificación',
        CVTUniadDeMedida: 'M²', CVEUniadDeMedida: 'M²',
        acabadosEdificacion: tablaAcabados(t.acabados),
        ofertasMercado: tablaOfertas(t.ofertas),
        fotos_anexos: JSON.stringify(anexos(t.anexos, imagenes)),
        foto_fachada: imagenes[0] || '',
        foto_mapa: imagenes[1] || ''
    });

    if (variante === 'minimo') { datos.foto_mapa = ''; datos.CVEValor = ''; }

    /*
      Variante hostil: se aplica AL FINAL, encima de todo lo demás, porque lo
      que prueba son valores concretos y no un tamaño de informe.
    */
    if (t.hostil) {
        datos.Chip = CODIGO_SIN_ESPACIOS;
        datos.CedulaCatastral = CODIGO_SIN_ESPACIOS;
        datos.LicenciaDeConstruccion = CODIGO_SIN_ESPACIOS;
        // Los dos cuadros de valoración son indivisibles: con veinte renglones
        // de descripción miden más que media hoja y han de caber enteros.
        datos.CVTDescripcion = repetir(LOREM, 6);
        datos.CVEDescripcion = repetir(LOREM, 6);
        datos.CVTUniadDeMedida = 'Metros cuadrados de terreno bruto urbanizable';
        datos.CVEUniadDeMedida = 'Metros cuadrados de área construida cubierta';
        // Una sola celda más alta que la hoja: ninguna fila debe partirse.
        datos.ofertasMercado = tablaOfertas(t.ofertas).map((of, i) => i === 0
            ? { ...of, direccion: repetir(LOREM, 14), fuente: CODIGO_SIN_ESPACIOS }
            : of);
        datos.acabadosEdificacion = tablaAcabados(t.acabados).map((ac, i) => i === 0
            ? { ...ac, pisos: repetir(LOREM, 4), muros: repetir(LOREM, 4) }
            : ac);
    }
    return datos;
}

/*
  Orden de bloques por defecto: el mismo que propone el Gestor de Plantillas
  (GestorPlantillas.jsx) cuando se crea una plantilla nueva. El informe se
  arma a partir de esta lista, no de un orden fijo en el HTML.
*/
function bloquesPorDefecto() {
    return [
        { id: 1, tipo: 'seccion_general_imagenes' },
        { id: 2, tipo: 'seccion_areas_normatividad' },
        { id: 3, tipo: 'seccion_sector' },
        { id: 4, tipo: 'seccion_predio_dotacion' },
        { id: 5, tipo: 'seccion_comparables_valoracion' },
        { id: 6, tipo: 'seccion_croquis' },
        { id: 7, tipo: 'seccion_anexos_fotograficos' },
        { id: 8, tipo: 'seccion_textos_legales' }
    ];
}

module.exports = { construirFixture, bloquesPorDefecto, variantes: Object.keys(TAMANOS), camposDeLaPlantilla };

