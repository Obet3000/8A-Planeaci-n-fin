import {calcular, sumar, dividir, meses} from './calculos.js';
import {plantilla} from './datos.js';

export function iniciarPlaneacion(raiz) {
  const moneda = new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN'});
  const numero = new Intl.NumberFormat('es-MX', {maximumFractionDigits: 2});
  const porcentaje = new Intl.NumberFormat('es-MX', {style: 'percent', maximumFractionDigits: 2});
  const porId = id => raiz.querySelector('#' + id);
  const contenido = porId('contenido');
  const botonGuardar = raiz.querySelector('[data-action="save"]');
  const botonNuevo = raiz.querySelector('[data-action="new"]');
  const ciclo = new AbortController();
  let disponible = false;
  let guardando = false;
  let importando = false;
  let revision = 0;
  let datos = structuredClone(plantilla);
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

  function nuevoEjercicio() {
    if (!disponible || !window.confirm(`¿Crear el presupuesto ${datos.year + 1} usando este presupuesto como punto de partida?`)) return;
    if (datos.year >= 9999) {
      porId('status').textContent = 'No se puede crear un ejercicio posterior a 9999.';
      return;
    }
    const siguiente = structuredClone(datos);
    siguiente.year += 1;
    siguiente.brands = siguiente.brands.map((marca, i) => {
      const calculada = calculo.marcas[i];
      return {
        ...marca,
        older: [...marca.old],
        old: [...marca.recent],
        recent: calculada.mensual.map(mes => mes.unidades),
        opening: calculada.mensual.at(-1).final
      };
    });
    datos = siguiente;
    porId('year').value = datos.year;
    marcarCambios();
    renderizar();
    porId('status').textContent = `Borrador ${datos.year} creado con los datos del ejercicio anterior. Revisa y guarda los cambios.`;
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
    return `<section class="panel"><div class="barra"><div><h2>Estado de resultados · General</h2><p>Presupuesto de enero a diciembre de ${datos.year} · MXN</p></div>${acciones}</div>${tabla('Estado de resultados', columnas, filas)}</section>`;
  }

  function entrada(ruta, etiqueta, {entero = false, tope = '', optional = false} = {}) {
    const valor = ruta.split('.').reduce((obj, key) => obj[key], datos);
    return `<input type="number" inputmode="${entero ? 'numeric' : 'decimal'}" aria-label="${escapar(etiqueta)}" data-ruta="${ruta}"
      value="${valor === null ? '' : valor}" step="${entero ? '1' : 'any'}" min="0"
      ${tope === '' ? '' : `max="${tope}"`} ${optional ? '' : 'required'}>`;
  }

  function tablaCaptura(filas) {
    return `<div class="scroll" tabindex="0"><table><thead><tr><th scope="col">Concepto</th>${meses.map(mes => `<th scope="col">${mes}</th>`).join('')}</tr></thead><tbody>${
      filas.map(({nombre, ruta, opciones}) => `<tr><th scope="row">${escapar(nombre)}</th>${meses.map((mes, i) =>
        `<td>${entrada(`${ruta}.${i}`, `${nombre}, ${mes}`, opciones)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function captura() {
    const campos = [['price', 'Precio unitario (MXN)'], ['cost', 'Costo unitario (MXN)'],
      ['opening', 'Inventario inicial (unidades)'], ['target', 'Inventario final deseado (unidades)']];
    const marcas = datos.brands.map((marca, i) => `<details class="panel" ${i === 0 ? 'open' : ''}><summary>${escapar(marca.name)}</summary>
      <div class="campos">${campos.map(([campo, etiqueta], j) => `<label>${etiqueta}${entrada(`brands.${i}.${campo}`, `${marca.name}, ${etiqueta}`, {entero: j >= 2})}</label>`).join('')}</div>
      ${tablaCaptura(['older', 'old', 'recent'].map((campo, j) => ({
        nombre: `Unidades ${datos.year - 3 + j}`,
        ruta: `brands.${i}.${campo}`,
        opciones: {entero: true, optional: marca[campo].some(valor => valor === null)}
      })))}</details>`).join('');
    const venta = datos.selling.map((r, i) => ({nombre: r.name, ruta: `selling.${i}.values`}));
    venta.push({nombre: 'Comisión (%)', ruta: 'commission', opciones: {tope: 100}});
    const admin = datos.admin.map((r, i) => ({nombre: r.name, ruta: `admin.${i}.values`}));
    return `<div class="panel">
      <button data-action="importar-ventas" ${importando ? 'disabled' : ''}>${importando ? 'Cargando datos…' : 'Cargar datos'}</button>
      <p>Carga las marcas con ventas en los 12 meses de ambos años. Puedes editar el borrador antes de guardar.</p>
      </div><p>Las cédulas se recalculan al editar un campo válido.</p>${marcas}
      <details class="panel"><summary>Gastos de venta</summary><div class="campos"><label>Publicidad (% de ventas)${entrada('advertising', 'Publicidad (% de ventas)', {tope: 100})}</label></div>${tablaCaptura(venta)}</details>
      <details class="panel"><summary>Gastos de administración</summary><p>Captura los importes mensuales de nómina, cuotas y demás gastos.</p>${tablaCaptura(admin)}</details>
      <button data-action="reset">Restaurar datos del Excel</button>`;
  }

  function cedulas() {
    const marca = calculo.marcas[marcaVisible];
    const serie = campo => marca.mensual.map(m => m[campo]);
    const repetir = valor => meses.map(() => valor);
    const variacion = marca.recent.map((unidades, i) => unidades - marca.old[i]);
    const unidades = (nombre, campo, total) => fila(nombre, serie(campo), total, numero);
    const inventarioPromedio = (marca.opening + serie('final')[11]) / 2;
    const rotacion = dividir(marca.pronostico, inventarioPromedio);
    const presupuesto = (titulo, filas) => panel(`${titulo} · Por categoría (Marca)`, tabla(`${titulo} · ${marca.name}`, columnas, filas));
    const costo = conceptos.filter(([, campo]) => ['inicial', 'compras', 'disponible', 'final', 'costo'].includes(campo))
      .map(([nombre, campo]) => fila(nombre, calculo.mensual.map(m => m[campo]), calculo.anual[campo], moneda, campo === 'costo'));
    const gastos = (titulo, tipo, campo) => {
      const filas = datos[tipo].map(r => fila(r.name, r.values));
      if (tipo === 'selling') {
        filas.push(fila('Comisiones', calculo.mensual.map(m => m.comision)), fila('Publicidad', calculo.mensual.map(m => m.publicidad)));
      }
      filas.push(fila('Total', calculo.mensual.map(m => m[campo]), calculo.anual[campo], moneda, true));
      return panel(`${titulo} · General`, tabla(titulo, columnas, filas));
    };
    return `<div class="barra panel"><div><h2>Cédulas de planeación</h2><p>Ejercicio ${datos.year} · Importes en MXN</p><label>Marca <select id="marca">${datos.brands.map((m, i) =>
      `<option value="${i}" ${i === marcaVisible ? 'selected' : ''}>${escapar(m.name)}</option>`).join('')}</select></label></div>${acciones}</div>
      ${panel('Cálculo de la demanda estimada · Por categoría (Marca)', `<p>La proyección aplica al año más reciente el promedio de los crecimientos anuales disponibles y distribuye las unidades según el historial mensual. El guion indica que falta información o que la base es cero.</p>${tabla(`Cálculo de la demanda estimada · ${marca.name}`, columnas, [
        fila(`Demanda real ${datos.year - 3}`, marca.older, marca.older.every(Number.isFinite) ? sumar(marca.older) : null, numero),
        fila(`Demanda real ${datos.year - 2}`, marca.old, sumar(marca.old), numero),
        fila(`Demanda real ${datos.year - 1}`, marca.recent, sumar(marca.recent), numero),
        fila('Variación entre años (unidades)', variacion, sumar(variacion), numero),
        fila('Variación entre años (%)', variacion.map((valor, i) => dividir(valor, marca.old[i])), marca.crecimiento, porcentaje),
        fila('Histórico mensual acumulado', marca.historico, sumar(marca.historico), numero),
        fila('Distribución mensual', serie('participacion'), sumar(marca.historico) ? 1 : null, porcentaje),
        fila('Demanda proyectada', serie('unidades'), marca.pronostico, numero, true)
      ])}`)}
      ${presupuesto('Cédula de ingresos', [
        unidades('Unidades proyectadas', 'unidades'), fila('Precio unitario', repetir(marca.price), marca.price),
        fila('Ventas presupuestadas', serie('ventas'), sumar(serie('ventas')), moneda, true)
      ])}
      ${panel('Cédula de abastecimiento · Por categoría (Marca)', `<p>Compras e inventarios de ${escapar(marca.name)}.</p>${tabla(`Cédula de abastecimiento · ${marca.name}`, columnas, [
        unidades('Inventario inicial', 'inicial', marca.opening), unidades('Ventas proyectadas', 'unidades'),
        fila('Inventario final deseado', repetir(marca.target), marca.target, numero),
        unidades('Compras necesarias', 'compra'), unidades('Inventario final proyectado', 'final', serie('final')[11]),
        unidades('Existencia superior al objetivo', 'excedente', serie('excedente')[11]),
        fila('Inventario promedio estimado', repetir(null), inventarioPromedio, numero),
        fila('Rotación proyectada (veces)', repetir(null), rotacion, numero),
        fila('Días de inventario (base 365)', repetir(null), dividir(365, rotacion), numero)
      ])}`)}
      ${presupuesto('Presupuesto de compras', [
        unidades('Ventas presupuestadas', 'unidades'),
        fila('Inventario final deseado', repetir(marca.target), marca.target, numero),
        fila('Necesidades totales de mercancía', serie('unidades').map(unidades => unidades + marca.target), marca.pronostico + marca.target, numero),
        unidades('Menos inventario inicial', 'inicial', marca.opening),
        unidades('Compras en unidades', 'compra'), fila('Costo unitario', repetir(marca.cost), marca.cost),
        fila('Compras presupuestadas', serie('compras'), sumar(serie('compras')), moneda, true)
      ])}
      ${panel('Cédula de costos · General', `<p>Importes en MXN</p>${tabla('Cédula de costos', columnas, costo)}`)}
      ${gastos('Cédula de gastos de venta', 'selling', 'gastoVenta')}
      ${gastos('Cédula de gastos de administración', 'admin', 'gastoAdmin')}`;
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
    contenido.innerHTML = {resultado: resultados, captura, cedulas}[seccion]();
  }

  function abrirSeccion(destino) {
    seccion = destino;
    raiz.querySelectorAll('[data-tab]').forEach(boton =>
      boton.setAttribute('aria-pressed', String(boton.dataset.tab === destino)));
    renderizar();
  }

  function marcarCambios() {
    revision += 1;
    if (disponible) porId('status').textContent = 'Tienes cambios pendientes de guardar.';
  }

  async function importarVentas() {
    if (importando) return;
    const revisionInicial = revision;
    const anios = [datos.year - 3, datos.year - 2, datos.year - 1];
    importando = true;
    renderizar();
    const estado = porId('status');
    estado.textContent = 'Cargando datos de Ego Refacciones…';
    try {
      const respuesta = await fetch('/api/historial-ventas?historial=1', {signal: ciclo.signal});
      if (!respuesta.headers.get('content-type')?.includes('application/json')) {
        throw new Error(`El servidor no devolvió el historial esperado (HTTP ${respuesta.status}).`);
      }
      const historial = await respuesta.json();
      if (!respuesta.ok) throw new Error(historial.error || 'No se pudo consultar el historial.');
      if (revision !== revisionInicial) throw new Error('El borrador cambió durante la consulta. Vuelve a cargar los datos.');
      if (historial.anios.length !== 2 || historial.anios.some(({anio, marcas}) => !anios.includes(anio) || !marcas.length)) {
        throw new Error('No hay dos años completos con ventas compatibles con el ejercicio seleccionado.');
      }
      const porAnio = new Map(historial.anios.map(({anio, marcas}) =>
        [anio, new Map(marcas.map(registro => [registro.marca, registro]))]));
      const anteriores = new Map(datos.brands.map(marca => [marca.name, marca]));
      datos.brands = historial.anios[0].marcas.map(({marca: name}) => {
        const supuestos = anteriores.get(name) ?? {price: 0, cost: 0, opening: 0, target: 0};
        const registros = anios.map(anio => porAnio.get(anio)?.get(name));
        const [older, old, recent] = registros.map(registro => registro?.unidades ?? Array(12).fill(null));
        const disponibles = registros.filter(Boolean);
        const promedio = (importe, unidades, anterior) => {
          const cantidad = sumar(disponibles.map(registro => registro[unidades]));
          return cantidad ? Math.round(sumar(disponibles.map(registro => registro[importe])) / cantidad * 100) / 100 : anterior;
        };
        return {...supuestos, name, older, old, recent,
          price: promedio('importeVenta', 'unidadesConPrecio', supuestos.price),
          cost: promedio('importeCompra', 'unidadesConCosto', supuestos.cost)};
      });
      marcaVisible = 0;
      marcarCambios();
      estado.textContent = `Se cargaron ${datos.brands.length} marcas en el borrador. Revisa los datos antes de guardar.`;
    } catch (error) {
      if (!ciclo.signal.aborted) estado.textContent = error.message;
    } finally {
      importando = false;
      if (!ciclo.signal.aborted) renderizar();
    }
  }

  async function cargar() {
    try {
      const respuesta = await fetch('/api/presupuesto', {signal: ciclo.signal, cache: 'no-store'});
      const cuerpo = await respuesta.json();
      if (!respuesta.ok) throw new Error(cuerpo.error || 'No se pudo cargar el presupuesto.');
      if (revision === 0 && cuerpo.presupuesto) datos = cuerpo.presupuesto;
      disponible = true;
      botonGuardar.disabled = false;
      botonNuevo.disabled = false;
      if (revision === 0) {
        porId('year').value = datos.year;
        renderizar();
      }
      porId('status').textContent = revision ? 'Tienes cambios pendientes de guardar.' :
        cuerpo.presupuesto ? 'Presupuesto cargado.' : 'Ejemplo del Excel listo para guardar.';
    } catch (error) {
      if (!ciclo.signal.aborted) porId('status').textContent = error.message;
    }
  }

  async function guardar() {
    if (!disponible || guardando) return;
    const invalido = raiz.querySelector('input:invalid');
    if (invalido) {
      invalido.closest('details')?.setAttribute('open', '');
      invalido.reportValidity();
      return;
    }
    const guardada = revision;
    guardando = true;
    botonGuardar.disabled = true;
    porId('status').textContent = 'Guardando presupuesto…';
    try {
      const respuesta = await fetch('/api/presupuesto', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(datos),
        signal: ciclo.signal
      });
      const cuerpo = await respuesta.json();
      if (!respuesta.ok) throw new Error(cuerpo.error || 'No se pudo guardar el presupuesto.');
      porId('status').textContent = guardada === revision ? 'Presupuesto guardado.' : 'Tienes cambios pendientes de guardar.';
    } catch (error) {
      if (!ciclo.signal.aborted) porId('status').textContent = error.message;
    } finally {
      if (!ciclo.signal.aborted) {
        guardando = false;
        botonGuardar.disabled = false;
      }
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

  raiz.addEventListener('click', event => {
    const boton = event.target.closest('button');
    if (!boton) return;
    if (boton.dataset.tab) abrirSeccion(boton.dataset.tab);
    if (boton.dataset.action === 'csv') csv();
    if (boton.dataset.action === 'print') window.print();
    if (boton.dataset.action === 'save') guardar();
    if (boton.dataset.action === 'importar-ventas') importarVentas();
    if (boton.dataset.action === 'new') nuevoEjercicio();
    if (boton.dataset.action === 'reset' && window.confirm('¿Restaurar el ejemplo del Excel y sustituir los datos capturados?')) {
      datos = structuredClone(plantilla);
      marcaVisible = 0;
      porId('year').value = datos.year;
      marcarCambios();
      renderizar();
    }
  }, {signal: ciclo.signal});

  raiz.addEventListener('change', event => {
    const campo = event.target;
    if (!campo.reportValidity()) return;
    if (campo.id === 'marca') {
      marcaVisible = Number(campo.value);
      renderizar();
    }
    if (campo.id === 'year') {
      datos.year = campo.valueAsNumber;
      marcarCambios();
      renderizar();
    }
    if (campo.dataset.ruta) {
      const ruta = campo.dataset.ruta.split('.');
      const llave = ruta.pop();
      const destino = ruta.reduce((obj, key) => obj[key], datos);
      destino[llave] = campo.value === '' ? null : campo.valueAsNumber;
      marcarCambios();
      actualizar();
    }
  }, {signal: ciclo.signal});

  renderizar();
  cargar();
  return () => ciclo.abort();
}
