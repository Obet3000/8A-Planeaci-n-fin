'use strict';

const sumar = valores => valores.reduce((total, valor) => total + valor, 0);
const dividir = (a, b) => b ? a / b : null;
const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function calcular(datos) {
  const marcas = datos.brands.map(marca => {
    const anterior = sumar(marca.old);
    const reciente = sumar(marca.recent);
    const crecimiento = anterior ? reciente / anterior - 1 : null;
    const pronostico = anterior ? Math.round(reciente * (1 + crecimiento)) : reciente;
    const historico = marca.old.map((valor, i) => valor + marca.recent[i]);
    const base = sumar(historico);
    let acumulado = 0;
    let asignadas = 0;
    let inicial = marca.opening;
    const mensual = historico.map(valor => {
      acumulado += valor;
      const hastaMes = base ? Math.round(pronostico * acumulado / base) : 0;
      const unidades = hastaMes - asignadas;
      asignadas = hastaMes;
      const compra = Math.max(0, unidades + marca.target - inicial);
      const final = inicial + compra - unidades;
      const fila = { participacion: dividir(valor, base), unidades, inicial, final, compra,
        excedente: final - marca.target, ventas: unidades * marca.price, compras: compra * marca.cost };
      inicial = final;
      return fila;
    });
    return {...marca, crecimiento, pronostico, historico, mensual};
  });
  const mensual = meses.map((_, i) => {
    const ventas = sumar(marcas.map(m => m.mensual[i].ventas));
    const inicial = sumar(marcas.map(m => m.mensual[i].inicial * m.cost));
    const compras = sumar(marcas.map(m => m.mensual[i].compras));
    const final = sumar(marcas.map(m => m.mensual[i].final * m.cost));
    const comision = ventas * datos.commission[i] / 100;
    const publicidad = ventas * datos.advertising / 100;
    const gastoVenta = sumar(datos.selling.map(r => r.values[i])) + comision + publicidad;
    const gastoAdmin = sumar(datos.admin.map(r => r.values[i]));
    return estado(ventas, inicial, compras, final, gastoVenta, gastoAdmin, {comision, publicidad});
  });
  const total = campo => sumar(mensual.map(fila => fila[campo]));
  const anual = estado(total('ventas'), mensual[0].inicial, total('compras'), mensual[11].final,
    total('gastoVenta'), total('gastoAdmin'));
  return {marcas, mensual, anual};
}

function estado(ventas, inicial, compras, final, gastoVenta, gastoAdmin, extras = {}) {
  const disponible = inicial + compras;
  const costo = disponible - final;
  const bruta = ventas - costo;
  const gastos = gastoVenta + gastoAdmin;
  const operacion = bruta - gastos;
  return {ventas, inicial, compras, disponible, final, costo, bruta, gastoVenta, gastoAdmin, gastos, operacion,
    margenBruto: dividir(bruta, ventas), margenOperacion: dividir(operacion, ventas), ...extras};
}

if (typeof module !== 'undefined') module.exports = {calcular};
