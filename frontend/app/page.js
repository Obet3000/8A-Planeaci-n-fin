'use client';

import {useEffect, useRef} from 'react';
import {iniciarPlaneacion} from '../lib/planeacion.js';

export default function Inicio() {
  const raiz = useRef(null);
  useEffect(() => iniciarPlaneacion(raiz.current), []);

  return <>
    <header><span className="marca" aria-hidden="true">8A</span><span>Planeación financiera <small>8A SDM</small></span></header>
    <main ref={raiz}>
      <div className="titulo">
        <div><h1>Presupuesto anual</h1><p>Captura tus datos y consulta las cédulas y el estado de resultados.</p></div>
        <label>Ejercicio <input id="year" type="number" min="1902" max="9999" step="1" required /></label>
      </div>
      <section id="indicadores" aria-label="Resumen anual"></section>
      <nav aria-label="Secciones del presupuesto">
        <button data-tab="resultado" aria-pressed="true">Estado de resultados</button>
        <button data-tab="captura" aria-pressed="false">Captura de datos</button>
        <button data-tab="cedulas" aria-pressed="false">Cédulas</button>
        <a className="manual" href="/manual.html" target="_blank" rel="noreferrer">Manual de usuario</a>
      </nav>
      <div className="guardado">
        <button data-action="new" disabled>Nuevo ejercicio desde este presupuesto</button>
        <button className="principal" data-action="save" disabled>Guardar presupuesto</button>
        <p id="status" role="status">Cargando presupuesto…</p>
      </div>
      <section id="contenido"></section>
    </main>
  </>;
}
