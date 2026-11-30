'use strict';
const clave = 'planeacion-financiera-8a-v1';
const moneda = new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN'});
const numero = new Intl.NumberFormat('es-MX', {maximumFractionDigits: 2});
const porcentaje = new Intl.NumberFormat('es-MX', {style: 'percent', maximumFractionDigits: 2});
const porId = id => document.getElementById(id);
const contenido = porId('contenido');
let datos = structuredClone(plantilla);
try {
  const guardado = localStorage.getItem(clave);
  if (guardado) datos = JSON.parse(guardado);
} catch {
  porId('status').textContent = 'Se cargó el ejemplo de la plantilla.'
}
let seccion = 'resultado';
let marcaVisible = 0;
let tablas = [];
let calculo;
porId('year').value = datos.year;

const conceptos = [
  ['Ventas', 'ventas'], ['Inventario inicial de mercancías', 'inicial'], ['Compras', 'compras'],
  ['Mercancía disponible', 'disponible'], ['Inventario final de mercancías', 'final'], ['Costo de ventas', 'costo'],
  ['Utilidad bruta', 'bruta', true], ['Gastos de venta', 'gastoVenta'], ['Gastos de administración', 'gastoAdmin'],
  ['Total gastos de operación', 'gastos'], ['Utilidad de operación', 'operacion', true],
  ['Margen bruto', 'margenBruto'], ['Margen de operación', 'margenOperacion']
];
const escapar = valor => String(valor).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const mostrar = (valor, formato) => valor === null ? '—' : formato.format(valor);

function tabla(titulo, columnas, filas) {
  tablas.push({titulo, columnas, filas});
  const encabezado = columnas.map(col => `<th scope="col">${col}</th>`).join('');
  const cuerpo = filas.map(({nombre, valores, formato = moneda, destacado}) =>
    `<tr class="${destacado ? 'destacado' : ''}"><th scope="row">${escapar(nombre)}</th>${valores.map(valor =>
      `<td class="${valor < 0 ? 'negativo' : ''}">${mostrar(valor, formato)}</td>`).join('')}</tr>`).join('');
  return `<div class="scroll" tabindex="0" aria-label="${escapar(titulo)}"><table aria-label="${escapar(titulo)}"><thead><tr><th scope="col">Concepto</th>${encabezado}</tr></thead><tbody>${cuerpo}</tbody></table></div>`;
}

function fila(nombre, serie, total = sumar(serie), formato = moneda, destacado = false) {
  return {nombre, valores: [...serie, total], formato, destacado};
}

const columnas = [...meses.map(mes => mes.slice(0, 3)), 'Anual'];
const panel = (titulo, interior) => `<section class="panel"><h2>${titulo}</h2>${interior}</section>`;
const acciones = '<div><button class="principal" data-action="csv">Descargar CSV</button> <button data-action="print">Imprimir / PDF</button></div>';

function resultados() {
  const {mensual, anual} = calculo;
  const filas = conceptos.map(([nombre, campo, destacado]) => fila(nombre, mensual.map(m => m[campo]), anual[campo],
    campo.startsWith('margen') ? porcentaje : moneda, destacado));
  return `<section class="panel"><div class="barra"><div><h2>Estado de resultados presupuestado</h2><p>Enero a diciembre de ${datos.year} · MXN</p></div>${acciones}</div>${tabla('Estado de resultados', columnas, filas)}</section>`;
}

function entrada(ruta, etiqueta, {entero = false, opcional = false, negativo = false, tope = ''} = {}) {
  const valor = ruta.split('.').reduce((obj, key) => obj[key], datos);
  return `<input type="number" inputmode="${entero ? 'numeric' : 'decimal'}" aria-label="${escapar(etiqueta)}" data-ruta="${ruta}"
    value="${valor === null ? '' : valor}" step="${entero ? '1' : 'any'}" ${negativo ? '' : 'min="0"'}
    ${tope === '' ? '' : `max="${tope}"`} ${opcional ? 'data-opcional' : 'required'}>`;
}

function tablaCaptura(filas) {
  return `<div class="scroll" tabindex="0"><table><thead><tr><th scope="col">Concepto</th>${meses.map(mes => `<th scope="col">${mes}</th>`).join('')}</tr></thead><tbody>${
    filas.map(({nombre, ruta, opciones}) => `<tr><th scope="row">${escapar(nombre)}</th>${meses.map((mes, i) =>
      `<td>${entrada(`${ruta}.${i}`, `${nombre}, ${mes}`, opciones)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function captura() {
  const campos = [['price', 'Precio unitario (MXN)'], ['cost', 'Costo unitario (MXN)'],
    ['opening', 'Inventario inicial (unidades)'], ['target', 'Inventario final deseado (unidades)']];
  const marcas = datos.brands.map((marca, i) => `<details class="panel" ${i === 0 ? 'open' : ''}><summary>${marca.name}</summary>
    <div class="campos">${campos.map(([campo, etiqueta], j) => `<label>${etiqueta}${entrada(`brands.${i}.${campo}`, `${marca.name}, ${etiqueta}`, {entero: j >= 2})}</label>`).join('')}</div>
    ${tablaCaptura(['old', 'recent'].map((campo, j) => ({nombre: `Unidades ${datos.year - 2 + j}`, ruta: `brands.${i}.${campo}`, opciones: {entero: true}})))}</details>`).join('');
  const venta = datos.selling.map((r, i) => ({nombre: r.name, ruta: `selling.${i}.values`}));
  venta.push({nombre: 'Comisión (%)', ruta: 'commission', opciones: {tope: 100}});
  const admin = datos.admin.map((r, i) => ({nombre: r.name, ruta: `admin.${i}.values`}));
  return `<p>Los importes se guardan en este navegador al salir de cada campo válido.</p>${marcas}
    <details class="panel"><summary>Gastos de venta</summary><div class="campos"><label>Publicidad (% de ventas)${entrada('advertising', 'Publicidad (% de ventas)', {tope: 100})}</label></div>${tablaCaptura(venta)}</details>
    <details class="panel"><summary>Gastos de administración</summary><p>Captura los importes mensuales de nómina, cuotas y demás gastos.</p>${tablaCaptura(admin)}</details>
    <button data-action="reset">Restaurar datos del Excel</button>`;
}

function cedulas() {
  const marca = calculo.marcas[marcaVisible];
  const serie = campo => marca.mensual.map(m => m[campo]);
  const repetir = valor => meses.map(() => valor);
  const unidades = (nombre, campo, total) => fila(nombre, serie(campo), total, numero);
  const inventarioPromedio = (marca.opening + serie('final')[11]) / 2;
  const rotacion = dividir(marca.pronostico, inventarioPromedio);
  const presupuesto = (titulo, filas) => panel(titulo, tabla(`${titulo} · ${marca.name}`, columnas, filas));
  const gastos = (titulo, tipo, campo) => {
    const filas = datos[tipo].map(r => fila(r.name, r.values));
    if (tipo === 'selling') {
      filas.push(fila('Comisiones', calculo.mensual.map(m => m.comision)), fila('Publicidad', calculo.mensual.map(m => m.publicidad)));
    }
    filas.push(fila('Total', calculo.mensual.map(m => m[campo]), calculo.anual[campo], moneda, true));
    return panel(titulo, tabla(titulo, columnas, filas));
  };
  return `<div class="barra panel"><div><h2>Cédulas de planeación</h2><p>Ejercicio ${datos.year} · Importes en MXN</p><label>Marca <select id="marca">${datos.brands.map((m, i) =>
    `<option value="${i}" ${i === marcaVisible ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label></div>${acciones}</div>
    ${presupuesto('Proyección de demanda', [
      fila(`Demanda real ${datos.year - 2}`, marca.old, sumar(marca.old), numero),
      fila(`Demanda real ${datos.year - 1}`, marca.recent, sumar(marca.recent), numero),
      fila('Crecimiento histórico anual', repetir(null), marca.crecimiento, porcentaje),
      fila('Histórico mensual acumulado', marca.historico, sumar(marca.historico), numero),
      fila('Distribución mensual', serie('participacion'), sumar(marca.historico) ? 1 : null, porcentaje),
      fila('Demanda proyectada', serie('unidades'), marca.pronostico, numero, true)
    ])}
    ${presupuesto('Presupuesto de ventas', [
      unidades('Unidades proyectadas', 'unidades'), fila('Precio unitario', repetir(marca.price), marca.price),
      fila('Ventas presupuestadas', serie('ventas'), sumar(serie('ventas')), moneda, true)
    ])}
    ${presupuesto('Cédula de inventarios', [
      unidades('Inventario inicial', 'inicial', marca.opening), unidades('Ventas proyectadas', 'unidades'),
      fila('Inventario final deseado', repetir(marca.target), marca.target, numero),
      unidades('Compras necesarias', 'compra'), unidades('Inventario final proyectado', 'final', serie('final')[11]),
      unidades('Existencia superior al objetivo', 'excedente', serie('excedente')[11]),
      fila('Inventario promedio estimado', repetir(null), inventarioPromedio, numero),
      fila('Rotación proyectada (veces)', repetir(null), rotacion, numero),
      fila('Días de inventario (base 365)', repetir(null), dividir(365, rotacion), numero)
    ])}
    ${presupuesto('Presupuesto de compras', [
      unidades('Ventas presupuestadas', 'unidades'),
      fila('Inventario final deseado', repetir(marca.target), marca.target, numero),
      fila('Necesidades totales de mercancía', serie('unidades').map(unidades => unidades + marca.target), marca.pronostico + marca.target, numero),
      unidades('Menos inventario inicial', 'inicial', marca.opening),
      unidades('Compras en unidades', 'compra'), fila('Costo unitario', repetir(marca.cost), marca.cost),
      fila('Compras presupuestadas', serie('compras'), sumar(serie('compras')), moneda, true)
    ])}
    ${gastos('Presupuesto de gastos de venta', 'selling', 'gastoVenta')}
    ${gastos('Presupuesto de gastos de administración', 'admin', 'gastoAdmin')}`;
}

function balance() {
  const valores = datos.balance.map(r => r.value);
  const subtotal = (...saldos) => saldos.includes(null) ? null : sumar(saldos);
  const restar = valor => valor === null ? null : -valor;
  const circulante = subtotal(valores[0], valores[1], calculo.anual.final, valores[2]);
  const fijo = subtotal(datos.equipment, restar(valores[3]), valores[4]);
  const activo = subtotal(circulante, fijo);
  const pasivo = subtotal(valores[5], valores[6]);
  const capital = subtotal(...valores.slice(7, 10), restar(valores[10]));
  const pasivoCapital = subtotal(pasivo, capital);
  const filas = [['Efectivo y bancos', 0], ['Clientes y otras cuentas por cobrar', 1],
    ['Inventario final de mercancías', null, calculo.anual.final], ['Otros activos circulantes', 2],
    ['Total activo circulante', null, circulante], ['Equipo al costo', 'equipment'], ['Depreciación acumulada', 3],
    ['Otros activos no circulantes netos', 4], ['Total activo no circulante', null, fijo], ['Total activo', null, activo],
    ['Proveedores y otras cuentas por pagar', 5], ['Préstamos y otros pasivos', 6], ['Total pasivo', null, pasivo],
    ['Capital aportado', 7], ['Resultados acumulados anteriores', 8], ['Resultado neto del ejercicio', 9],
    ['Retiros o distribuciones', 10], ['Total capital', null, capital], ['Total pasivo y capital', null, pasivoCapital],
    ['Diferencia de cuadre', null, subtotal(activo, restar(pasivoCapital))]];
  const cuerpo = filas.map(([nombre, indice, valor]) => indice === null
    ? `<tr class="destacado"><th scope="row">${nombre}</th><td data-saldo="${nombre}">${mostrar(valor, moneda)}</td></tr>`
    : `<tr><th scope="row">${nombre}</th><td>${entrada(indice === 'equipment' ? indice : `balance.${indice}.value`, nombre, {opcional: indice !== 'equipment', negativo: indice === 8 || indice === 9})}</td></tr>`).join('');
  return panel('Balance general', `<p>Al 31 de diciembre de ${datos.year} · MXN. Los totales se muestran al completar sus saldos. Captura el resultado neto si lo tienes.</p>
    <div class="scroll"><table><thead><tr><th scope="col">Concepto</th><th scope="col">Saldo</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`);
}

function actualizar() {
  calculo = calcular(datos);
  const anual = calculo.anual;
  porId('indicadores').innerHTML = [['Ventas', anual.ventas, moneda], ['Utilidad bruta', anual.bruta, moneda],
    ['Utilidad de operación', anual.operacion, moneda], ['Margen de operación', anual.margenOperacion, porcentaje]]
    .map(([nombre, valor, formato]) => `<div class="indicador">${nombre}<strong class="${valor < 0 ? 'negativo' : ''}">${mostrar(valor, formato)}</strong></div>`).join('');
}

function renderizar() {
  actualizar();
  tablas = [];
  contenido.innerHTML = {resultado: resultados, captura, cedulas, balance}[seccion]();
}

function guardar() {
  try {
    localStorage.setItem(clave, JSON.stringify(datos));
    porId('status').textContent = 'Cambios guardados en este navegador.';
  } catch {
    porId('status').textContent = 'El navegador no pudo guardar los cambios. La sesión actual sigue disponible.';
  }
}

function csv() {
  const celda = valor => `"${String(valor ?? '').replaceAll('"', '""')}"`;
  const filas = tablas.flatMap(({titulo, columnas, filas}) => [[titulo + ' · ' + datos.year], ['Concepto', ...columnas],
    ...filas.map(({nombre, valores, formato}) => [nombre, ...valores.map(valor => valor === null ? '' :
      formato === porcentaje ? `${(valor * 100).toFixed(2)}%` : formato === moneda ? valor.toFixed(2) : valor)]), []]);
  const archivo = new Blob(['\ufeff', filas.map(f => f.map(celda).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${seccion}-${datos.year}${seccion === 'cedulas' ? '-' + datos.brands[marcaVisible].name : ''}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.addEventListener('click', event => {
  const boton = event.target.closest('button');
  if (!boton) return;
  if (boton.dataset.tab) {
    seccion = boton.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b === boton)));
    renderizar();
  }
  if (boton.dataset.action === 'csv') csv();
  if (boton.dataset.action === 'print') window.print();
  if (boton.dataset.action === 'reset' && window.confirm('¿Restaurar el ejemplo del Excel y sustituir los datos capturados?')) {
    datos = structuredClone(plantilla);
    porId('year').value = datos.year;
    guardar();
    renderizar();
  }
});

document.addEventListener('change', event => {
  const campo = event.target;
  if (!campo.reportValidity()) return;
  if (campo.id === 'marca') {
    marcaVisible = Number(campo.value);
    renderizar();
  }
  if (campo.id === 'year') {
    datos.year = campo.valueAsNumber;
    guardar();
    renderizar();
  }
  if (campo.dataset.ruta) {
    const ruta = campo.dataset.ruta.split('.');
    const llave = ruta.pop();
    const destino = ruta.reduce((obj, key) => obj[key], datos);
    destino[llave] = campo.value === '' ? null : campo.valueAsNumber;
    guardar();
    actualizar();
    if (seccion === 'balance') {
      const provisional = document.createElement('div');
      provisional.innerHTML = balance();
      Array.from(provisional.querySelectorAll('[data-saldo]')).forEach((saldo, i) => {
        contenido.querySelectorAll('[data-saldo]')[i].textContent = saldo.textContent;
      });
    }
  }
});

renderizar();
