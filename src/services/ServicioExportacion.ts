import JSZip from 'jszip';

import type { Caso } from '../core/Caso';
import type { Evidencia } from '../core/Evidencia';

/** Lee el contenido descifrado de una evidencia (RepositorioCasos cumple esta interfaz). */
export interface LectorContenidoEvidencia {
  leerContenido(evidenciaId: string): Promise<Uint8Array>;
}

/**
 * Genera el PDF de la solicitud de audiencia de un caso. Devuelve null si el caso todavia no
 * tiene lo necesario (por ejemplo, sin comparendo). La implementacion se inyecta desde afuera.
 */
export interface FuentePDFSolicitud {
  generarPDF(caso: Caso): Promise<Uint8Array | null>;
}

export interface OpcionesServicioExportacion {
  lector: LectorContenidoEvidencia;
  /** Opcional: sin ella el ZIP no lleva la solicitud y LEEME.txt lo explica. */
  fuentePDF?: FuentePDFSolicitud | null;
  reloj?: () => Date;
}

/** Resultado de exportar un caso: el ZIP en memoria y un resumen de lo que lleva. */
export interface ArchivoExportado {
  /** vozvial-caso-<numero>-<AAAA-MM-DD>.zip */
  nombre: string;
  bytes: Uint8Array;
  tipoMime: typeof TIPO_MIME_ZIP;
  /** Rutas de las evidencias dentro del ZIP, en orden cronologico. */
  archivosEvidencias: string[];
  /** Evidencias con archivo (audio o foto) cuyo contenido no se pudo leer. */
  evidenciasSinArchivo: string[];
  incluyePDF: boolean;
}

export type MotivoErrorExportacion = 'zip_fallido';

export class ErrorExportacion extends Error {
  constructor(
    readonly motivo: MotivoErrorExportacion,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorExportacion';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const TIPO_MIME_ZIP = 'application/zip';
export const NOMBRE_JSON = 'caso.json';
export const NOMBRE_LEEME = 'LEEME.txt';
export const NOMBRE_PDF = 'solicitud-audiencia.pdf';
export const CARPETA_EVIDENCIAS = 'evidencias';

const ZONA_COLOMBIA = 'America/Bogota';
/** Largo del id que se usa en el nombre del ZIP cuando el caso no tiene comparendo. */
const LARGO_ID_CORTO = 8;
const VERSION_FORMATO = 1;
const ESPACIOS_JSON = 2;
const DIGITOS_ORDEN = 2;
/** Windows (Bloc de notas antiguo) necesita CRLF para mostrar los saltos de linea. */
const SALTO = '\r\n';
const AVISO_LEGAL = 'VozVial informa y organiza. No reemplaza a un abogado.';

const EXTENSION_POR_MIME: Readonly<Record<string, string>> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/gif': 'gif',
};
const EXTENSION_DESCONOCIDA = 'bin';
const EXTENSION_NOTA = 'txt';

interface EntradaEvidencia {
  evidencia: Evidencia;
  ruta: string;
  contenido: Uint8Array | string | null;
}

/**
 * Arma un ZIP legible con un caso: caso.json descifrado, las evidencias originales con su fecha,
 * la solicitud de audiencia en PDF si se puede generar y un LEEME.txt en lenguaje sencillo.
 * El ZIP no va cifrado: la pantalla debe avisarlo antes de descargarlo (CA-14.2).
 */
export class ServicioExportacion {
  private readonly lector: LectorContenidoEvidencia;
  private readonly fuentePDF: FuentePDFSolicitud | null;
  private readonly reloj: () => Date;

  constructor(opciones: OpcionesServicioExportacion) {
    this.lector = opciones.lector;
    this.fuentePDF = opciones.fuentePDF ?? null;
    this.reloj = opciones.reloj ?? (() => new Date());
  }

  /** Crea el ZIP del caso. Lanza ErrorExportacion si no se pudo armar el archivo. */
  async exportar(caso: Caso): Promise<ArchivoExportado> {
    const ahora = this.reloj();
    const entradas = await this.leerEvidencias(caso);
    const pdf = await this.generarPDF(caso);
    const sinArchivo = entradas.filter((e) => e.contenido === null).map((e) => e.evidencia.id);

    const zip = new JSZip();
    zip.file(NOMBRE_JSON, this.textoJSON(caso, entradas, ahora), { date: ahora });
    for (const entrada of entradas) {
      if (entrada.contenido !== null) zip.file(entrada.ruta, entrada.contenido, { date: new Date(entrada.evidencia.creadaEn) });
    }
    if (pdf) zip.file(NOMBRE_PDF, pdf, { date: ahora });
    zip.file(NOMBRE_LEEME, this.textoLeeme(caso, entradas, pdf !== null, ahora), { date: ahora });

    return {
      nombre: ServicioExportacion.nombreArchivo(caso, ahora),
      bytes: await ServicioExportacion.comprimir(zip),
      tipoMime: TIPO_MIME_ZIP,
      archivosEvidencias: entradas.filter((e) => e.contenido !== null).map((e) => e.ruta),
      evidenciasSinArchivo: sinArchivo,
      incluyePDF: pdf !== null,
    };
  }

  /** "vozvial-caso-<numero>-<AAAA-MM-DD>.zip". Sin comparendo, usa el comienzo del id del caso. */
  static nombreArchivo(caso: Caso, fecha: Date): string {
    const numero = caso.comparendo?.numero ?? caso.id.slice(0, LARGO_ID_CORTO);
    const seguro = numero.replace(/[^A-Za-z0-9-]/g, '');
    return `vozvial-caso-${seguro}-${ServicioExportacion.partesColombia(fecha).fecha}.zip`;
  }

  /** "evidencias/01-foto-2026-12-13-10-45-03.png": orden, tipo y fecha y hora de Colombia. */
  static rutaEvidencia(evidencia: Evidencia, orden: number): string {
    const { fecha, hora } = ServicioExportacion.partesColombia(new Date(evidencia.creadaEn));
    const extension = evidencia.tieneArchivo() ? ServicioExportacion.extension(evidencia.mime) : EXTENSION_NOTA;
    const numero = String(orden).padStart(DIGITOS_ORDEN, '0');
    return `${CARPETA_EVIDENCIAS}/${numero}-${evidencia.tipo}-${fecha}-${hora}.${extension}`;
  }

  private async leerEvidencias(caso: Caso): Promise<EntradaEvidencia[]> {
    const ordenadas = caso.evidenciasOrdenadas();
    return Promise.all(
      ordenadas.map(async (evidencia, i) => ({
        evidencia,
        ruta: ServicioExportacion.rutaEvidencia(evidencia, i + 1),
        contenido: evidencia.tieneArchivo() ? await this.leerArchivo(evidencia.id) : (evidencia.texto ?? ''),
      })),
    );
  }

  /** Un archivo que no se puede leer (por ejemplo, aun no se bajo del servidor) no impide exportar lo demas. */
  private async leerArchivo(id: string): Promise<Uint8Array | null> {
    try {
      return await this.lector.leerContenido(id);
    } catch {
      return null;
    }
  }

  private async generarPDF(caso: Caso): Promise<Uint8Array | null> {
    if (!this.fuentePDF) return null;
    try {
      const pdf = await this.fuentePDF.generarPDF(caso);
      return pdf && pdf.byteLength > 0 ? pdf : null;
    } catch {
      return null;
    }
  }

  private textoJSON(caso: Caso, entradas: readonly EntradaEvidencia[], ahora: Date): string {
    const json = caso.toJSON();
    const rutaPorId = new Map(entradas.map((e) => [e.evidencia.id, e.contenido === null ? null : e.ruta]));
    const contenido = {
      formato: 'vozvial-caso',
      version: VERSION_FORMATO,
      exportadoEn: ahora.toISOString(),
      ...json,
      evidencias: json.evidencias.map((e) => ({ ...e, archivo: rutaPorId.get(e.id) ?? null })),
    };
    return JSON.stringify(contenido, null, ESPACIOS_JSON);
  }

  private textoLeeme(caso: Caso, entradas: readonly EntradaEvidencia[], conPDF: boolean, ahora: Date): string {
    const lineas = [
      'VozVial: copia de tu caso',
      '',
      `Creaste este archivo el ${ServicioExportacion.fechaLarga(ahora)} (hora de Colombia).`,
      '',
      'IMPORTANTE: este archivo NO está cifrado.',
      'Dentro de la app tus datos están protegidos con tu PIN. Aquí no.',
      'Cualquier persona que lo abra puede ver tus datos, tus fotos y escuchar tus audios.',
      'Guárdalo en un lugar seguro y compártelo solo con alguien de confianza, por ejemplo tu abogado.',
      'Si ya no lo necesitas, bórralo.',
      '',
      'Qué contiene:',
      `- ${NOMBRE_JSON}: los datos del caso (comparendo, fecha, ubicación y lista de evidencias).`,
      `- ${CARPETA_EVIDENCIAS}/: tus audios, fotos y notas. El nombre de cada archivo dice el orden, el tipo,`,
      '  la fecha y la hora en que lo guardaste. Las notas van como texto (.txt).',
      ...this.lineasEvidencias(entradas),
      ...this.lineasPDF(conPDF),
      `- ${NOMBRE_LEEME}: este mensaje.`,
      '',
      `Caso: ${caso.comparendo ? `comparendo ${caso.comparendo.numero}` : `sin comparendo (código ${caso.id})`}.`,
      '',
      AVISO_LEGAL,
    ];
    return lineas.join(SALTO) + SALTO;
  }

  private lineasEvidencias(entradas: readonly EntradaEvidencia[]): string[] {
    if (entradas.length === 0) return ['  Este caso no tiene evidencias.'];
    const faltantes = entradas.filter((e) => e.contenido === null).length;
    if (faltantes === 0) return [];
    return [
      `  Atención: ${faltantes === 1 ? 'un archivo no se pudo copiar' : `${faltantes} archivos no se pudieron copiar`}`,
      '  porque no está en este celular. Abre el caso con internet y vuelve a exportar.',
    ];
  }

  private lineasPDF(conPDF: boolean): string[] {
    if (conPDF) return [`- ${NOMBRE_PDF}: la solicitud de audiencia para no aceptar el comparendo.`];
    return [
      `- No incluye ${NOMBRE_PDF} (la solicitud de audiencia) porque al caso le faltan datos`,
      '  (por ejemplo, el comparendo, tu cédula o los hechos). Complétalos en "Generar solicitud"',
      '  y exporta otra vez.',
    ];
  }

  private static async comprimir(zip: JSZip): Promise<Uint8Array> {
    try {
      return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      throw new ErrorExportacion('zip_fallido', `No pudimos crear el archivo del caso: ${detalle}`);
    }
  }

  /** Quita parametros como ";codecs=opus" y busca la extension conocida. */
  private static extension(mime: string | null): string {
    const base = (mime ?? '').split(';')[0]!.trim();
    return EXTENSION_POR_MIME[base] ?? EXTENSION_DESCONOCIDA;
  }

  /** "13 de diciembre de 2026, 10:45 a. m." en hora de Colombia. */
  private static fechaLarga(instante: Date): string {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: ZONA_COLOMBIA,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(instante);
  }

  /** Fecha "AAAA-MM-DD" y hora "HH-MM-SS" en hora de Colombia, aptas para nombres de archivo. */
  private static partesColombia(instante: Date): { fecha: string; hora: string } {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_COLOMBIA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instante);
    const p = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((x) => x.type === tipo)?.value ?? '00';
    return { fecha: `${p('year')}-${p('month')}-${p('day')}`, hora: `${p('hour')}-${p('minute')}-${p('second')}` };
  }
}
