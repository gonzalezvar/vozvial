/** Una cabecera HTTP con el mismo formato que usa vercel.json ("key" y "value"). */
export interface CabeceraHttp {
  key: string;
  value: string;
}

/** Lo mínimo de una respuesta HTTP que hace falta para poner cabeceras (ServerResponse de Node lo cumple). */
export interface RespuestaConCabeceras {
  setHeader(nombre: string, valor: string): unknown;
}

/** Directivas de la CSP: nombre de la directiva y sus fuentes permitidas. */
export type DirectivasCsp = Readonly<Record<string, readonly string[]>>;

/** Un año en segundos: el mínimo que piden las guías de HSTS para que la política sirva. */
export const HSTS_MAX_AGE_SEGUNDOS = 31_536_000;

/**
 * CSP de la app web. Cada fuente que no es 'self' tiene un motivo concreto:
 * - script-src 'wasm-unsafe-eval': tesseract.js compila su núcleo WebAssembly (OCR del comparendo).
 * - worker-src blob:: permite workers creados desde blobs propios (tesseract.js lo hace si no se le pasa workerBlobURL: false).
 *   script-src no admite blob:: la suite e2e completa pasa sin él, y así un blob inyectado no puede ejecutarse como script.
 * - style-src 'unsafe-inline': react-native-web inyecta los estilos en etiquetas <style> en tiempo de ejecución.
 * - img-src, media-src y connect-src blob: y data:: vistas previas de fotos y audios de evidencias,
 *   que se descifran en el celular y se muestran con URL.createObjectURL.
 * - frame-src blob:: vista previa del PDF de la solicitud, generado en el celular con pdf-lib, en un iframe.
 *   El visor de PDF de Chrome abre dentro del iframe aun con object-src 'none' (e2e/seguridad-cabeceras.spec.ts),
 *   así que object-src se deja en 'none': la vista previa debe usar iframe y no <object> ni <embed>.
 * - frame-ancestors 'none': nadie puede incrustar VozVial en un iframe (evita el clickjacking).
 */
export const DIRECTIVAS_CSP: DirectivasCsp = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'worker-src': ["'self'", 'blob:'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'media-src': ["'self'", 'blob:'],
  'font-src': ["'self'", 'data:'],
  'connect-src': ["'self'", 'blob:', 'data:'],
  'frame-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
};

/**
 * Permisos del navegador: micrófono (voz y audio de evidencias), cámara (foto del comparendo) y
 * ubicación (modo "Me pararon") solo para el propio origen; el resto de funciones sensibles, apagadas.
 */
export const PERMISOS_NAVEGADOR: Readonly<Record<string, string>> = {
  microphone: '(self)',
  camera: '(self)',
  geolocation: '(self)',
  payment: '()',
  usb: '()',
  'browsing-topics': '()',
  'interest-cohort': '()',
};

/**
 * Cabeceras de seguridad que el servidor pone en todas las respuestas (app y API).
 * Es la única fuente de verdad: scripts/servidor-e2e.ts (producción en Railway y e2e) las aplica,
 * y una prueba unitaria comprueba que vercel.json tenga exactamente las mismas.
 */
export class CabecerasSeguridad {
  constructor(
    private readonly directivas: DirectivasCsp = DIRECTIVAS_CSP,
    private readonly permisos: Readonly<Record<string, string>> = PERMISOS_NAVEGADOR,
  ) {}

  /** Valor de Content-Security-Policy, con las directivas separadas por "; ". */
  politicaContenido(): string {
    return Object.entries(this.directivas)
      .map(([directiva, fuentes]) => `${directiva} ${fuentes.join(' ')}`)
      .join('; ');
  }

  /** Valor de Permissions-Policy. */
  politicaPermisos(): string {
    return Object.entries(this.permisos)
      .map(([funcion, origenes]) => `${funcion}=${origenes}`)
      .join(', ');
  }

  /** Todas las cabeceras, en el orden en que se envían. */
  lista(): CabeceraHttp[] {
    return [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Permissions-Policy', value: this.politicaPermisos() },
      { key: 'Strict-Transport-Security', value: `max-age=${HSTS_MAX_AGE_SEGUNDOS}; includeSubDomains` },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Content-Security-Policy', value: this.politicaContenido() },
    ];
  }

  /** Pone todas las cabeceras en la respuesta. */
  aplicar(respuesta: RespuestaConCabeceras): void {
    for (const { key, value } of this.lista()) respuesta.setHeader(key, value);
  }
}
