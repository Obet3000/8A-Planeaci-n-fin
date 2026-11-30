import {adaptarPresupuesto, presupuestoValido} from '../../../lib/validacion.js';
import {aMovimientos, aPresupuesto} from '../../../lib/movimientos.js';

export const dynamic = 'force-dynamic';

const responder = (datos, status = 200) => Response.json(datos, {
  status, headers: {'Cache-Control': 'no-store'}
});

async function conectar(metodo, presupuesto) {
  const token = process.env.STRAPI_API_TOKEN;
  if (!token) return responder({error: 'El servicio de presupuestos todavía no está configurado.'}, 503);
  const base = process.env.STRAPI_URL || 'http://127.0.0.1:1337';
  try {
    const respuesta = await fetch(new URL('/api/presupuesto', base), {
      method: metodo,
      headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
      body: metodo === 'PUT' ? JSON.stringify({data: aMovimientos(presupuesto)}) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    });
    if (metodo === 'GET' && respuesta.status === 404) return responder({presupuesto: null});
    if (!respuesta.ok) return responder({error: 'El servicio de presupuestos no pudo completar la operación.'}, 502);
    const {data} = await respuesta.json();
    const usaMovimientos = data?.ejercicio != null;
    const captura = usaMovimientos ? aPresupuesto(data) :
      data?.captura == null ? null : adaptarPresupuesto(data.captura);
    if ((usaMovimientos || captura !== null) && !presupuestoValido(captura)) {
      return responder({error: 'La captura almacenada tiene un formato inválido.'}, 502);
    }
    return responder({presupuesto: captura});
  } catch {
    return responder({error: 'No se pudo conectar con el servicio de presupuestos.'}, 502);
  }
}

export function GET() {
  return conectar('GET');
}

export async function PUT(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
    return responder({error: 'Se requiere JSON.'}, 415);
  }
  const origen = request.headers.get('origin');
  if (origen) {
    const destino = new URL(request.url);
    const host = request.headers.get('host') || destino.host;
    if (origen !== `${destino.protocol}//${host}`) return responder({error: 'Origen inválido.'}, 403);
  }
  let datos;
  try {
    datos = await request.json();
  } catch {
    return responder({error: 'JSON inválido.'}, 400);
  }
  if (!presupuestoValido(datos)) return responder({error: 'Revisa los importes y los campos del presupuesto.'}, 400);
  return conectar('PUT', datos);
}
