import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

import {
  CabecerasSeguridad,
  DIRECTIVAS_CSP,
  HSTS_MAX_AGE_SEGUNDOS,
} from '../../../src/servidor/CabecerasSeguridad';

const cabeceras = new CabecerasSeguridad();

/** Separa la CSP en un mapa directiva -> fuentes, para revisar cada directiva por separado. */
function directivasDe(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(';').map((parte) => {
      const [directiva = '', ...fuentes] = parte.trim().split(/\s+/);
      return [directiva, fuentes];
    }),
  );
}

function valorDe(nombre: string): string {
  const cabecera = cabeceras.lista().find((c) => c.key === nombre);
  if (!cabecera) throw new Error(`Falta la cabecera ${nombre}`);
  return cabecera.value;
}

describe('CabecerasSeguridad', () => {
  it('incluye las cabeceras básicas de seguridad', () => {
    expect(valorDe('X-Content-Type-Options')).toBe('nosniff');
    expect(valorDe('X-Frame-Options')).toBe('DENY');
    expect(valorDe('Referrer-Policy')).toBe('no-referrer');
    expect(valorDe('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(valorDe('Strict-Transport-Security')).toBe(`max-age=${HSTS_MAX_AGE_SEGUNDOS}; includeSubDomains`);
    expect(HSTS_MAX_AGE_SEGUNDOS).toBe(365 * 24 * 60 * 60);
  });

  it('la CSP solo permite el propio origen y nunca eval ni scripts en línea', () => {
    const csp = directivasDe(valorDe('Content-Security-Policy'));
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('connect-src')).toEqual(expect.arrayContaining(["'self'"]));
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    const scripts = csp.get('script-src') ?? [];
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain('blob:');
    // Ninguna directiva admite otros dominios ni comodines: todo se sirve desde el mismo origen.
    for (const fuentes of csp.values()) {
      for (const fuente of fuentes) expect(fuente).toMatch(/^('[a-z-]+'|blob:|data:)$/);
    }
  });

  it('la CSP deja funcionar el OCR, las evidencias y el iframe del PDF', () => {
    const csp = directivasDe(valorDe('Content-Security-Policy'));
    expect(csp.get('script-src')).toContain("'wasm-unsafe-eval'");
    expect(csp.get('worker-src')).toEqual(["'self'", 'blob:']);
    expect(csp.get('frame-src')).toEqual(["'self'", 'blob:']);
    expect(csp.get('img-src')).toContain('blob:');
    expect(csp.get('media-src')).toContain('blob:');
  });

  it('la Permissions-Policy deja micrófono, cámara y ubicación solo al propio origen', () => {
    const permisos = valorDe('Permissions-Policy');
    expect(permisos).toContain('microphone=(self)');
    expect(permisos).toContain('camera=(self)');
    expect(permisos).toContain('geolocation=(self)');
    expect(permisos).toContain('payment=()');
  });

  it('acepta directivas propias al construirse', () => {
    const propia = new CabecerasSeguridad({ 'default-src': ["'none'"] }, { camera: '()' });
    expect(propia.politicaContenido()).toBe("default-src 'none'");
    expect(propia.politicaPermisos()).toBe('camera=()');
  });

  it('vercel.json tiene exactamente las mismas cabeceras que el servidor', () => {
    const config = JSON.parse(readFileSync(path.join(__dirname, '../../../vercel.json'), 'utf8')) as {
      headers: { source: string; headers: unknown[] }[];
    };
    const globales = config.headers.find((h) => h.source === '/(.*)');
    expect(globales?.headers).toEqual(cabeceras.lista());
    expect(Object.keys(DIRECTIVAS_CSP)).toContain('frame-src');
  });

  describe('en un servidor HTTP real', () => {
    let servidor: Server;
    let url: string;

    beforeAll(async () => {
      servidor = createServer((_req, res) => {
        cabeceras.aplicar(res);
        res.end('ok');
      });
      await new Promise<void>((resolve) => servidor.listen(0, '127.0.0.1', resolve));
      url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/`;
    });

    afterAll(async () => {
      await new Promise<void>((resolve) => servidor.close(() => resolve()));
    });

    it('envía cada cabecera en la respuesta', async () => {
      const respuesta = await fetch(url);
      for (const { key, value } of cabeceras.lista()) expect(respuesta.headers.get(key)).toBe(value);
    });
  });
});
