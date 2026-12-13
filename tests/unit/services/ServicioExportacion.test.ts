import JSZip from 'jszip';

import { Caso } from '../../../src/core/Caso';
import { Comparendo } from '../../../src/core/Comparendo';
import { Evidencia } from '../../../src/core/Evidencia';
import { FechaCivil } from '../../../src/core/FechaCivil';
import { DescargaNavegador, ErrorDescarga, type EntornoDescarga } from '../../../src/services/DescargaNavegador';
import {
  ServicioExportacion,
  type FuentePDFSolicitud,
  type LectorContenidoEvidencia,
} from '../../../src/services/ServicioExportacion';

// 13 de diciembre de 2026, 3:00 p. m. en Colombia.
const AHORA = new Date('2026-12-13T20:00:00.000Z');
const NOTA = 'El agente no me mostró el equipo de medición';
const BYTES_AUDIO = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3]);
const BYTES_FOTO = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 9]);
const BYTES_PDF = new TextEncoder().encode('%PDF-1.7 prueba');
/** Precision de la hora en un ZIP (formato DOS): 2 segundos. */
const PRECISION_ZIP_MS = 2000;

const audio = Evidencia.crear({
  id: 'ev-audio',
  tipo: 'audio',
  creadaEn: '2026-12-12T14:05:10.000Z',
  mime: 'audio/webm;codecs=opus',
  tamano: BYTES_AUDIO.byteLength,
  duracionMs: 4000,
});
const foto = Evidencia.crear({
  id: 'ev-foto',
  tipo: 'foto',
  creadaEn: '2026-12-12T14:07:00.000Z',
  mime: 'image/png',
  nombre: 'foto-prueba.png',
  tamano: BYTES_FOTO.byteLength,
});
const nota = Evidencia.crear({ id: 'ev-nota', tipo: 'nota', creadaEn: '2026-12-12T14:08:30.000Z', texto: NOTA });

function casoCon(opciones: { comparendo?: boolean } = {}): Caso {
  return Caso.crear({
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    creadoEn: '2026-12-12T14:05:00.000Z',
    ubicacion: { lat: 4.6097, lon: -74.0817, precision: 12 },
    // Se agregan en desorden para comprobar que el ZIP las numera por fecha.
    evidencias: [nota, foto, audio],
    comparendo: opciones.comparendo === false
      ? null
      : Comparendo.crear({ numero: '99000012345678', fecha: FechaCivil.desdeISO('2026-12-12'), codigoInfraccion: 'C02', tipo: 'via' }),
    estado: 'abierto',
  });
}

function lector(contenidos: Record<string, Uint8Array>): LectorContenidoEvidencia {
  return {
    leerContenido: async (id) => {
      const bytes = contenidos[id];
      if (!bytes) throw new Error(`Sin contenido para ${id}`);
      return bytes;
    },
  };
}

const LECTOR_COMPLETO = lector({ 'ev-audio': BYTES_AUDIO, 'ev-foto': BYTES_FOTO });

async function abrir(bytes: Uint8Array): Promise<JSZip> {
  return JSZip.loadAsync(bytes);
}

function nombres(zip: JSZip): string[] {
  return Object.values(zip.files)
    .filter((f) => !f.dir)
    .map((f) => f.name)
    .sort();
}

describe('ServicioExportacion', () => {
  it('nombra el ZIP con el numero del comparendo y la fecha de hoy en Colombia', async () => {
    const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, reloj: () => AHORA });
    const archivo = await servicio.exportar(casoCon());
    expect(archivo.nombre).toBe('vozvial-caso-99000012345678-2026-12-13.zip');
    expect(archivo.tipoMime).toBe('application/zip');
    // A las 9 p. m. de Colombia ya es otro dia en UTC: el nombre usa el dia de Colombia.
    const deNoche = new Date('2026-12-14T02:00:00.000Z');
    expect(ServicioExportacion.nombreArchivo(casoCon(), deNoche)).toBe('vozvial-caso-99000012345678-2026-12-13.zip');
  });

  it('sin comparendo usa el comienzo del id del caso', () => {
    expect(ServicioExportacion.nombreArchivo(casoCon({ comparendo: false }), AHORA)).toBe('vozvial-caso-a1b2c3d4-2026-12-13.zip');
  });

  it('lleva caso.json legible, las evidencias originales con su fecha y LEEME.txt', async () => {
    const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, reloj: () => AHORA });
    const archivo = await servicio.exportar(casoCon());
    const zip = await abrir(archivo.bytes);

    // Hora de Colombia en los nombres: 14:05:10 UTC son las 09:05:10.
    const esperados = [
      'evidencias/01-audio-2026-12-12-09-05-10.webm',
      'evidencias/02-foto-2026-12-12-09-07-00.png',
      'evidencias/03-nota-2026-12-12-09-08-30.txt',
    ];
    expect(nombres(zip)).toEqual(['LEEME.txt', 'caso.json', ...esperados].sort());
    expect(archivo.archivosEvidencias).toEqual(esperados);

    // Los archivos son los originales, byte por byte, y la nota va como texto.
    expect(await zip.file(esperados[0]!)!.async('uint8array')).toEqual(BYTES_AUDIO);
    expect(await zip.file(esperados[1]!)!.async('uint8array')).toEqual(BYTES_FOTO);
    expect(await zip.file(esperados[2]!)!.async('string')).toBe(NOTA);

    // Cada entrada lleva como fecha la de la evidencia.
    for (const [ruta, evidencia] of [
      [esperados[0]!, audio],
      [esperados[1]!, foto],
      [esperados[2]!, nota],
    ] as const) {
      const fecha = zip.file(ruta)!.date.getTime();
      expect(Math.abs(fecha - Date.parse(evidencia.creadaEn))).toBeLessThan(PRECISION_ZIP_MS);
    }

    const json = JSON.parse(await zip.file('caso.json')!.async('string'));
    expect(json).toMatchObject({
      formato: 'vozvial-caso',
      exportadoEn: AHORA.toISOString(),
      id: 'a1b2c3d4-0000-4000-8000-000000000001',
      estado: 'abierto',
      comparendo: { numero: '99000012345678', fecha: '2026-12-12', codigoInfraccion: 'C02' },
    });
    expect(json.evidencias.map((e: { id: string; archivo: string }) => [e.id, e.archivo])).toEqual([
      ['ev-nota', esperados[2]],
      ['ev-foto', esperados[1]],
      ['ev-audio', esperados[0]],
    ]);
    expect(json.evidencias.find((e: { id: string }) => e.id === 'ev-nota').texto).toBe(NOTA);
  });

  it('LEEME.txt explica en lenguaje sencillo que el archivo no esta cifrado', async () => {
    const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, reloj: () => AHORA });
    const leeme = await (await abrir((await servicio.exportar(casoCon())).bytes)).file('LEEME.txt')!.async('string');
    expect(leeme).toContain('NO está cifrado');
    expect(leeme).toContain('Guárdalo en un lugar seguro');
    expect(leeme).toContain('caso.json');
    expect(leeme).toContain('evidencias/');
    expect(leeme).toContain('13 de diciembre de 2026');
    expect(leeme).toContain('No reemplaza a un abogado');
    expect(leeme).toContain('\r\n');
  });

  it('sin fuente de PDF no incluye la solicitud y LEEME.txt lo dice', async () => {
    const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, reloj: () => AHORA });
    const archivo = await servicio.exportar(casoCon());
    const zip = await abrir(archivo.bytes);
    expect(archivo.incluyePDF).toBe(false);
    expect(zip.file('solicitud-audiencia.pdf')).toBeNull();
    expect(await zip.file('LEEME.txt')!.async('string')).toContain('No incluye solicitud-audiencia.pdf');
  });

  it('con fuente de PDF incluye solicitud-audiencia.pdf', async () => {
    const fuentePDF: FuentePDFSolicitud = { generarPDF: jest.fn(async () => BYTES_PDF) };
    const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, fuentePDF, reloj: () => AHORA });
    const caso = casoCon();
    const archivo = await servicio.exportar(caso);
    const zip = await abrir(archivo.bytes);
    expect(fuentePDF.generarPDF).toHaveBeenCalledWith(caso);
    expect(archivo.incluyePDF).toBe(true);
    expect(await zip.file('solicitud-audiencia.pdf')!.async('uint8array')).toEqual(BYTES_PDF);
    expect(await zip.file('LEEME.txt')!.async('string')).toContain('solicitud-audiencia.pdf: la solicitud de audiencia');
  });

  it('si la fuente de PDF devuelve null o falla, exporta igual sin el PDF', async () => {
    for (const generarPDF of [async () => null, async () => Promise.reject(new Error('sin datos'))]) {
      const servicio = new ServicioExportacion({ lector: LECTOR_COMPLETO, fuentePDF: { generarPDF }, reloj: () => AHORA });
      const archivo = await servicio.exportar(casoCon());
      expect(archivo.incluyePDF).toBe(false);
      expect((await abrir(archivo.bytes)).file('solicitud-audiencia.pdf')).toBeNull();
    }
  });

  it('un archivo que no se puede leer no impide exportar el resto y queda anotado', async () => {
    const servicio = new ServicioExportacion({ lector: lector({ 'ev-audio': BYTES_AUDIO }), reloj: () => AHORA });
    const archivo = await servicio.exportar(casoCon());
    const zip = await abrir(archivo.bytes);
    expect(archivo.evidenciasSinArchivo).toEqual(['ev-foto']);
    expect(nombres(zip).filter((n) => n.startsWith('evidencias/'))).toHaveLength(2);
    const json = JSON.parse(await zip.file('caso.json')!.async('string'));
    expect(json.evidencias.find((e: { id: string }) => e.id === 'ev-foto').archivo).toBeNull();
    expect(await zip.file('LEEME.txt')!.async('string')).toContain('un archivo no se pudo copiar');
  });
});

describe('DescargaNavegador', () => {
  function entornoFalso() {
    const enlace = { href: '', download: '', rel: '', style: { display: '' }, click: jest.fn(), remove: jest.fn() };
    const programadas: (() => void)[] = [];
    const entorno = {
      document: { createElement: jest.fn(() => enlace), body: { appendChild: jest.fn() } },
      URL: { createObjectURL: jest.fn(() => 'blob:prueba'), revokeObjectURL: jest.fn() },
      programar: (fn: () => void) => programadas.push(fn),
    };
    return { entorno: entorno as unknown as EntornoDescarga, crudo: entorno, enlace, programadas };
  }

  it('crea un enlace con el nombre del archivo, lo toca y luego libera el blob', () => {
    const { entorno, crudo, enlace, programadas } = entornoFalso();
    new DescargaNavegador(entorno).descargar('vozvial-caso-1-2026-12-13.zip', new Uint8Array([1, 2]), 'application/zip');
    expect(enlace.download).toBe('vozvial-caso-1-2026-12-13.zip');
    expect(enlace.href).toBe('blob:prueba');
    expect(enlace.click).toHaveBeenCalledTimes(1);
    expect(enlace.remove).toHaveBeenCalledTimes(1);
    expect(crudo.URL.revokeObjectURL).not.toHaveBeenCalled();
    programadas.forEach((fn) => fn());
    expect(crudo.URL.revokeObjectURL).toHaveBeenCalledWith('blob:prueba');
  });

  it('sin navegador lanza ErrorDescarga', () => {
    const descarga = new DescargaNavegador(null);
    expect(descarga.disponible()).toBe(false);
    expect(() => descarga.descargar('a.zip', new Uint8Array([1]), 'application/zip')).toThrow(ErrorDescarga);
  });
});
