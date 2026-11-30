const {factories} = require('@strapi/strapi');

const presupuestoUid = 'api::presupuesto.presupuesto';
const movimientoUid = 'api::movimiento.movimiento';
const grupos = ['ventas_historicas', 'supuesto_marca', 'gasto_venta', 'gasto_administracion', 'comision', 'publicidad'];
const unidades = ['unidades', 'MXN', 'porcentaje'];
const enteroEntre = (valor, min, max) => Number.isInteger(valor) && valor >= min && valor <= max;
const clave = ({grupo, marca, anioDato, mes, concepto}) => JSON.stringify([grupo, marca ?? null, anioDato ?? null, mes ?? null, concepto]);

function normalizar(fila, ejercicio) {
  if (!fila || !grupos.includes(fila.grupo) || !unidades.includes(fila.unidad) ||
      typeof fila.concepto !== 'string' || !fila.concepto.trim() || fila.concepto.length > 120 ||
      !Number.isFinite(fila.valor) || fila.valor < 0 || fila.valor > 1e12) return null;
  const {grupo, marca = null, anioDato = null, mes = null, concepto, unidad, valor} = fila;
  const requiereMarca = grupo === 'ventas_historicas' || grupo === 'supuesto_marca';
  if (requiereMarca ? typeof marca !== 'string' || !marca || marca !== marca.trim() || marca.length > 120 : marca !== null) return null;
  if (mes !== null && !enteroEntre(mes, 1, 12)) return null;
  if (anioDato !== null && !enteroEntre(anioDato, ejercicio - 3, ejercicio - 1)) return null;
  if (unidad === 'unidades' && !Number.isInteger(valor)) return null;
  if (unidad === 'porcentaje' && valor > 100) return null;
  return {ejercicio, grupo, marca, anioDato, mes, concepto, unidad, valor};
}

module.exports = factories.createCoreController(presupuestoUid, ({strapi}) => ({
  async find(ctx) {
    const presupuesto = await strapi.documents(presupuestoUid).findFirst();
    if (!presupuesto) return ctx.notFound();
    const {ejercicioActivo: ejercicio, captura} = presupuesto;
    if (!ejercicio) return {data: {captura}};
    const movimientos = await strapi.documents(movimientoUid).findMany({filters: {ejercicio}, limit: 5000});
    return {data: {ejercicio, movimientos}};
  },

  async update(ctx) {
    const {ejercicio, movimientos} = ctx.request.body?.data ?? {};
    if (!enteroEntre(ejercicio, 1902, 9999) || !Array.isArray(movimientos) ||
        movimientos.length < 1 || movimientos.length > 5000) return ctx.badRequest('Movimientos inválidos.');
    const filas = movimientos.map(fila => normalizar(fila, ejercicio));
    if (filas.includes(null) || new Set(filas.map(clave)).size !== filas.length) {
      return ctx.badRequest('Hay movimientos inválidos o duplicados.');
    }

    await strapi.db.transaction(async () => {
      const documentos = strapi.documents(movimientoUid);
      const anteriores = await documentos.findMany({filters: {ejercicio}, limit: 5000});
      const porClave = new Map(anteriores.map(mov => [clave(mov), mov]));
      const clavesNuevas = new Set(filas.map(clave));
      for (const fila of filas) {
        const anterior = porClave.get(clave(fila));
        if (!anterior) await documentos.create({data: fila});
        else if (Number(anterior.valor) !== fila.valor || anterior.unidad !== fila.unidad) {
          await documentos.update({documentId: anterior.documentId, data: fila});
        }
      }
      for (const anterior of anteriores) {
        if (!clavesNuevas.has(clave(anterior))) await documentos.delete({documentId: anterior.documentId});
      }
      const presupuestos = strapi.documents(presupuestoUid);
      const actual = await presupuestos.findFirst();
      if (actual) await presupuestos.update({documentId: actual.documentId, data: {ejercicioActivo: ejercicio}});
      else await presupuestos.create({data: {ejercicioActivo: ejercicio}});
    });
    return {data: {ejercicio, movimientos: filas}};
  }
}));
