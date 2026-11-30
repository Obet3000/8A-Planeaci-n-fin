import {plantilla} from './datos.js';

const supuestos = [
  ['price', 'Precio unitario de venta', 'MXN'],
  ['cost', 'Costo unitario de compra', 'MXN'],
  ['opening', 'Inventario inicial', 'unidades'],
  ['target', 'Inventario final deseado', 'unidades']
];

const clave = ({grupo, marca, anioDato, mes, concepto}) => JSON.stringify([grupo, marca, anioDato, mes, concepto]);

function recorrer(presupuesto, visitar) {
  const agregar = (grupo, concepto, unidad, objeto, campo, dimensiones = {}) => {
    visitar({grupo, concepto, unidad, marca: null, anioDato: null, mes: null, ...dimensiones}, objeto, campo);
  };
  const mensual = (grupo, concepto, unidad, valores, dimensiones) => {
    valores.forEach((_, i) => agregar(grupo, concepto, unidad, valores, i, {...dimensiones, mes: i + 1}));
  };
  for (const marca of presupuesto.brands) {
    for (const [campo, concepto, unidad] of supuestos) {
      agregar('supuesto_marca', concepto, unidad, marca, campo, {marca: marca.name});
    }
    for (const [i, campo] of ['older', 'old', 'recent'].entries()) {
      mensual('ventas_historicas', 'Unidades vendidas', 'unidades', marca[campo], {
        marca: marca.name, anioDato: presupuesto.year - 3 + i
      });
    }
  }
  for (const gasto of presupuesto.selling) mensual('gasto_venta', gasto.name, 'MXN', gasto.values);
  for (const gasto of presupuesto.admin) mensual('gasto_administracion', gasto.name, 'MXN', gasto.values);
  mensual('comision', 'Comisión sobre ventas', 'porcentaje', presupuesto.commission);
  agregar('publicidad', 'Publicidad sobre ventas', 'porcentaje', presupuesto, 'advertising');
}

export function aMovimientos(presupuesto) {
  const movimientos = [];
  recorrer(presupuesto, (fila, objeto, campo) => {
    if (objeto[campo] !== null) movimientos.push({...fila, valor: objeto[campo]});
  });
  return {ejercicio: presupuesto.year, movimientos};
}

export function aPresupuesto({ejercicio, movimientos}) {
  if (!Number.isInteger(ejercicio) || !Array.isArray(movimientos)) return null;
  const marcas = [...new Set(movimientos.filter(fila => fila.grupo === 'supuesto_marca').map(fila => fila.marca))];
  if (!marcas.length) return null;
  const presupuesto = {...structuredClone(plantilla), year: ejercicio, brands: marcas.map(name => ({
    name, older: Array(12).fill(null), old: Array(12).fill(null), recent: Array(12).fill(null),
    price: 0, cost: 0, opening: 0, target: 0
  }))};
  const porClave = new Map(movimientos.map(fila => [clave(fila), fila]));
  if (porClave.size !== movimientos.length) return null;
  let completo = true;
  recorrer(presupuesto, (fila, objeto, campo) => {
    const encontrado = porClave.get(clave(fila));
    if (!encontrado && fila.grupo === 'ventas_historicas') return;
    if (!encontrado || encontrado.unidad !== fila.unidad || encontrado.valor === null ||
        !['string', 'number'].includes(typeof encontrado.valor) || String(encontrado.valor).trim() === '') {
      completo = false;
      return;
    }
    objeto[campo] = Number(encontrado.valor);
  });
  return completo ? presupuesto : null;
}
