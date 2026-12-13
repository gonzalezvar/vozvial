// Sirve dist/ como SPA, /api/asistente y la API de cuentas y datos cifrados (src/servidor/rutas.ts) en el mismo origen.
// Lo usan Playwright y el despliegue en Railway.
import { createServer } from 'node:http';
import path from 'node:path';

import serveHandler from 'serve-handler';

import handler from '../api/asistente';
import { CabecerasSeguridad } from '../src/servidor/CabecerasSeguridad';
import { crearManejadorDatos } from '../src/servidor/rutas';
import { ejecutarHandlerVercel, rutaDe } from './adaptador-vercel';

const PUERTO = Number(process.env.PORT ?? 4173);
const RAIZ = path.resolve(__dirname, '..');
const DIST = path.join(RAIZ, process.env.E2E_DIST ?? 'dist');

// Las mismas cabeceras de seguridad en producción y en e2e, para que e2e detecte problemas de CSP.
const cabeceras = new CabecerasSeguridad();

// Postgres si hay DATABASE_URL (Railway); si no, PGlite en memoria (o en PGLITE_DIR). Migra al arrancar.
const apiDatos = crearManejadorDatos();
void apiDatos.listo.then((api) => {
  if (!api) return;
  // Solo el tipo de base y de dónde salió el secreto; nunca la URL ni el secreto.
  console.log(`API de datos lista (${api.descripcion()})`);
});

const servidor = createServer((req, res) => {
  cabeceras.aplicar(res);

  const ruta = rutaDe(req);
  if (ruta === '/api/asistente') {
    void ejecutarHandlerVercel(handler, req, res);
    return;
  }
  if (ruta.startsWith('/api/')) {
    void apiDatos.manejar(req, res).then((atendida) => {
      if (atendida) return;
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'no_encontrado' }));
    });
    return;
  }

  void serveHandler(req, res, {
    public: DIST,
    cleanUrls: false,
    directoryListing: false,
    // Cualquier ruta que no sea un archivo existente cae en index.html (SPA).
    rewrites: [{ source: '**', destination: '/index.html' }],
  });
});

servidor.listen(PUERTO, () => {
  console.log(`Servidor e2e en http://localhost:${PUERTO}`);
});
