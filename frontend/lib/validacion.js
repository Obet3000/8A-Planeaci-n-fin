import {plantilla} from './datos.js';

export function adaptarPresupuesto(datos) {
  if (!datos || typeof datos !== 'object' || !Array.isArray(datos.brands)) return datos;
  return {
    ...datos,
    brands: datos.brands.map(marca => marca && typeof marca === 'object' && !Object.hasOwn(marca, 'older')
      ? {...marca, older: Array(12).fill(null)} : marca)
  };
}

export function presupuestoValido(datos) {
  function comparar(valor, modelo, ruta) {
    if (valor === null) return modelo === null || /^balance\.\d+\.value$/.test(ruta) ||
      /^brands\.\d+\.(older|old|recent)\.\d+$/.test(ruta);
    if (modelo === null && /^brands\.\d+\.older\.\d+$/.test(ruta)) {
      return Number.isSafeInteger(valor) && valor >= 0;
    }
    if (Array.isArray(modelo)) {
      if (ruta === 'brands') {
        return Array.isArray(valor) && valor.length > 0 &&
          new Set(valor.map(marca => marca?.name)).size === valor.length &&
          valor.every((marca, i) => comparar(marca, modelo[0], `brands.${i}`));
      }
      return Array.isArray(valor) && valor.length === modelo.length &&
        modelo.every((item, i) => comparar(valor[i], item, `${ruta}.${i}`));
    }
    if (modelo && typeof modelo === 'object') {
      if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return false;
      const llaves = Object.keys(modelo);
      return Object.keys(valor).length === llaves.length &&
        llaves.every(k => Object.hasOwn(valor, k) && comparar(valor[k], modelo[k], ruta ? `${ruta}.${k}` : k));
    }
    if (/^brands\.\d+\.name$/.test(ruta)) {
      return typeof valor === 'string' && valor.length > 0 && valor.length <= 120 && valor === valor.trim();
    }
    if (typeof modelo === 'string') return valor === modelo;
    if (!Number.isFinite(valor) || Math.abs(valor) > 1e12) return false;
    if (ruta === 'year') return Number.isInteger(valor) && valor >= 1902 && valor <= 9999;
    if (ruta === 'advertising' || ruta.startsWith('commission.')) return valor >= 0 && valor <= 100;
    if (/^brands\.\d+\.(old|recent|opening|target)/.test(ruta)) return Number.isSafeInteger(valor) && valor >= 0;
    return valor >= 0 || /^balance\.(8|9)\.value$/.test(ruta);
  }
  return comparar(datos, plantilla, '');
}
