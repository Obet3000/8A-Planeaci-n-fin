# Sistema de planeación financiera 8A SDM

Next.js presenta las cédulas, recalcula el estado de resultados y exporta las tablas. En Strapi 5, cada dato capturado se guarda como un registro de **Movimientos de planeación** en SQLite, con ejercicio, grupo, marca, año histórico, mes, concepto, unidad y valor según corresponda.

**Guardar presupuesto** registra los movimientos del ejercicio seleccionado. Strapi conserva los movimientos de otros ejercicios y Next.js abre el último ejercicio guardado. Si existe una captura anterior en JSON, Next.js la carga y genera sus movimientos al guardarla por primera vez.

Para preparar el ejercicio siguiente, usa **Nuevo ejercicio desde este presupuesto**. El borrador conserva precios y gastos, propone como inventario inicial el inventario final calculado y agrega la demanda proyectada como año histórico. La proyección usa el promedio de los crecimientos anuales disponibles y la distribución mensual de hasta tres años.

En el **Content Manager** de Strapi puedes filtrar los movimientos por ejercicio, grupo o mes. Si actualizas el valor de un movimiento ahí, recarga Next.js para recalcular las cédulas.

## Ejecutar en Windows

Usa Node.js 24 LTS. Si las dependencias y las variables locales ya están configuradas, ejecuta estos comandos desde la raíz en dos terminales distintas.

```powershell
npm.cmd --prefix backend run develop
npm.cmd --prefix frontend run dev
```

Abre [Sistema de planeación financiera](http://127.0.0.1:3000).

## Configurar en otro equipo

Desde la raíz del proyecto, abre una terminal para Strapi.

```powershell
cd backend
npm.cmd ci
npm.cmd run configurar
npm.cmd run develop
```

Abre el [administrador de Strapi](http://127.0.0.1:1337/admin), crea el administrador local y ve a **Settings → API Tokens**. Crea un token de tipo **Custom** y activa **find** y **update** en **Presupuesto**. [Documentación de tokens de Strapi](https://docs.strapi.io/cms/features/api-tokens)

En otra terminal, desde la raíz del proyecto:

```powershell
cd frontend
npm.cmd ci
New-Item -ItemType File .env.local
```

En `frontend/.env.local`, configura localmente las variables que necesite tu instalación. Para guardar presupuestos en Strapi, agrega `STRAPI_API_TOKEN=` y pega el token después del signo igual. No compartas ni subas este archivo. Luego arranca Next.js.

```powershell
npm.cmd run dev
```

Abre [Sistema de planeación financiera](http://127.0.0.1:3000). La primera vez se carga el ejemplo de 2026. Puedes editar la captura, revisar las cédulas, descargar un CSV y guardar el presupuesto en Strapi. El token se usa en el servidor de Next.js y los dos servicios escuchan en la dirección local.

El [manual de usuario](frontend/public/manual.html) explica la captura, la consulta de cédulas, la exportación y la demostración en clase.
