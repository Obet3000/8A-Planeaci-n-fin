const tablas = ['Refacciones', 'Ventas', 'Ventas_Refacciones'];

const responder = (datos, status = 200) => Response.json(datos, {
  status, headers: {'Cache-Control': 'no-store'}
});

async function leerTabla(appId, clave, tabla, selector) {
  const ruta = [appId, 'tables', tabla, 'Action'].map(encodeURIComponent).join('/');
  const respuesta = await fetch(`https://www.appsheet.com/api/v2/apps/${ruta}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ApplicationAccessKey: clave},
    body: JSON.stringify({
      Action: 'Find',
      Properties: {Locale: 'en-US', ...(selector && {Selector: selector})},
      Rows: []
    }),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(selector ? 10000 : 120000)
  });
  const filas = respuesta.ok ? await respuesta.json() : null;
  return {estado: respuesta.status, filas: Array.isArray(filas) ? filas : null};
}

async function verificarTabla(appId, clave, tabla) {
  try {
    const {estado, filas} = await leerTabla(appId, clave, tabla, `TOP(FILTER("${tabla}", TRUE), 1)`);
    return filas ? {tabla, conectada: true} : {tabla, conectada: false, estado};
  } catch {
    return {tabla, conectada: false};
  }
}

export async function GET(request) {
  const appId = process.env.APPSHEET_APP_ID?.trim();
  const clave = process.env.APPSHEET_ACCESS_KEY?.trim();
  if (!appId || !clave) return responder({error: 'La conexión con Ego Refacciones está pendiente de configurar.'}, 503);

  if (request && new URL(request.url).searchParams.get('historial') === '1') {
    try {
      const resultados = await Promise.all(tablas.map(tabla => leerTabla(appId, clave, tabla)));
      if (resultados.some(({filas}) => !filas)) {
        return responder({error: 'No se pudieron consultar los datos de Ego Refacciones.'}, 502);
      }
      return responder(resumirHistorial(...resultados.map(({filas}) => filas)));
    } catch {
      return responder({error: 'No se pudo preparar el historial de ventas.'}, 502);
    }
  }
  const resultados = await Promise.all(tablas.map(tabla => verificarTabla(appId, clave, tabla)));
  return responder({tablas: resultados}, resultados.every(tabla => tabla.conectada) ? 200 : 502);
}

function fechaVenta(fila) {
  const fecha = String(fila.Dia || fila.Fecha || '').trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(fecha);
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$| )/.exec(fecha);
  const [anio, mes, dia] = iso ? iso.slice(1).map(Number) : local ? [local[3], local[1], local[2]].map(Number) : [];
  const comprobacion = new Date(Date.UTC(anio, mes - 1, dia));
  if (comprobacion.getUTCFullYear() !== anio || comprobacion.getUTCMonth() !== mes - 1 ||
      comprobacion.getUTCDate() !== dia) return null;
  return {anio, mes, dia};
}

function importe(valor) {
  const texto = String(valor ?? '').trim().replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(texto)) return null;
  const monto = Number(texto.replaceAll(',', ''));
  return Number.isFinite(monto) && monto <= 1e12 ? monto : null;
}

function resumirHistorial(refacciones, ventas, detalles) {
  const actual = Number(new Intl.DateTimeFormat('en', {year: 'numeric', timeZone: 'America/Mexico_City'}).format());
  const fechas = new Map(ventas.map(fila => [fila['Row ID'], fechaVenta(fila)]));
  const catalogo = new Map(refacciones.map(fila => [fila['Row ID'], fila]));
  const validas = [...fechas.values()].filter(Boolean);
  const inicial = validas.reduce((minimo, {anio, mes, dia}) => Math.min(minimo,
    mes === 1 && dia === 1 ? anio : anio + 1), actual);
  const anios = new Map(validas.filter(({anio}) => anio >= inicial && anio < actual)
    .map(({anio}) => [anio, new Map()]));
  let detallesSinFecha = 0;
  let detallesInvalidos = 0;
  for (const detalle of detalles) {
    const fecha = fechas.get(detalle.IdVenta);
    if (!fecha) {
      detallesSinFecha++;
      continue;
    }
    const grupos = anios.get(fecha.anio);
    if (!grupos) continue;
    const refaccion = catalogo.get(detalle.IdRefaccion);
    const marca = String(refaccion?.Marca ?? '').trim();
    const cantidad = Number(detalle.Cantidad);
    if (!marca || detalle.Cantidad == null || String(detalle.Cantidad).trim() === '' ||
        !Number.isSafeInteger(cantidad) || cantidad < 0) {
      detallesInvalidos++;
      continue;
    }
    if (!grupos.has(marca)) grupos.set(marca, {
      unidades: Array(12).fill(0), importeVenta: 0, unidadesConPrecio: 0,
      importeCompra: 0, unidadesConCosto: 0
    });
    const grupo = grupos.get(marca);
    grupo.unidades[fecha.mes - 1] += cantidad;
    if (!cantidad) continue;
    const subtotal = importe(detalle.SubTotal);
    const costo = importe(refaccion.PrecioCompra);
    if (subtotal !== null) {
      grupo.importeVenta += subtotal;
      grupo.unidadesConPrecio += cantidad;
    }
    if (costo !== null) {
      grupo.importeCompra += costo * cantidad;
      grupo.unidadesConCosto += cantidad;
    }
  }
  const dosAnios = [...anios].sort(([a], [b]) => a - b).slice(-2);
  const marcasValidas = new Set();
  if (dosAnios.length === 2) {
    for (const [marca, grupo] of dosAnios[0][1]) {
      const otro = dosAnios[1][1].get(marca);
      if (grupo.unidades.every(unidades => unidades > 0) && otro?.unidades.every(unidades => unidades > 0)) {
        marcasValidas.add(marca);
      }
    }
  }
  return {
    anios: dosAnios.length === 2 ? dosAnios.map(([anio, grupos]) => ({
      anio, marcas: [...grupos].filter(([marca]) => marcasValidas.has(marca))
        .map(([marca, grupo]) => ({marca, ...grupo}))
    })) : [],
    detallesSinFecha, detallesInvalidos
  };
}
