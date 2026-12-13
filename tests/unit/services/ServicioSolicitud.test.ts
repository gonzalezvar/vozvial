import { createHash, webcrypto } from 'node:crypto';

import { Caso } from '../../../src/core/Caso';
import { Comparendo } from '../../../src/core/Comparendo';
import { Evidencia } from '../../../src/core/Evidencia';
import { FechaCivil } from '../../../src/core/FechaCivil';
import { ErrorSolicitudIncompleta } from '../../../src/core/GeneradorSolicitud';
import { ErrorHuella } from '../../../src/core/HuellaDigital';
import { ServicioSolicitud } from '../../../src/services/ServicioSolicitud';
import { compactar, leerTextoPDF } from './leerTextoPDF';

const subtle = (webcrypto as unknown as Crypto).subtle;
// Martes 17 de noviembre de 2026, mediodía en Bogotá.
const reloj = () => new Date('2026-11-17T12:00:00-05:00');
const BYTES_FOTO = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
const sha256 = (datos: Uint8Array | string) => createHash('sha256').update(datos).digest('hex');

function caso(tipo: 'via' | 'fotodeteccion' = 'via'): Caso {
  return Caso.crear({
    id: 'caso-s',
    creadoEn: '2026-11-13T20:40:00.000Z',
    ubicacion: null,
    motivoSinUbicacion: 'denegada',
    estado: 'abierto',
    hechos: 'Me detuve un minuto para recoger a mi esposa.',
    conductor: {
      nombre: 'Rosa Elena Prueba',
      cedula: '1012345678',
      celular: '3001234567',
      direccion: 'Carrera de prueba 10',
      ciudad: 'Bogotá',
    },
    comparendo: Comparendo.crear({
      numero: '99000000000555',
      fecha: FechaCivil.desdeISO('2026-11-13'),
      codigoInfraccion: 'C02',
      tipo,
      fechaNotificacion: tipo === 'fotodeteccion' ? FechaCivil.desdeISO('2026-11-13') : null,
      organismo: 'Secretaría de Movilidad de Prueba',
    }),
    evidencias: [
      Evidencia.crear({ id: 'foto-1', tipo: 'foto', creadaEn: '2026-11-13T20:41:00Z', mime: 'image/png', tamano: BYTES_FOTO.length }),
      Evidencia.crear({ id: 'nota-1', tipo: 'nota', creadaEn: '2026-11-13T20:42:00Z', texto: 'El agente no me dejó explicar.' }),
      Evidencia.crear({ id: 'audio-perdido', tipo: 'audio', creadaEn: '2026-11-13T20:43:00Z', mime: 'audio/webm', tamano: 10 }),
    ],
  });
}

function servicio(): ServicioSolicitud {
  return ServicioSolicitud.crear({
    subtle,
    reloj,
    leerEvidencia: async (id) => {
      if (id === 'foto-1') return BYTES_FOTO;
      throw new Error('El archivo no está en este celular.');
    },
  });
}

describe('ServicioSolicitud', () => {
  it('arma la solicitud con huellas reales, plazo calculado, infracción del catálogo y art. 136 verificado', async () => {
    const contenido = await servicio().armarContenido(caso());
    expect(contenido.lugarYFecha).toBe('Bogotá, martes 17 de noviembre de 2026.');
    expect(contenido.pruebas.map((p) => [p.id, p.huella])).toEqual([
      ['foto-1', sha256(BYTES_FOTO)],
      ['nota-1', sha256('El agente no me dejó explicar.')],
      // Si el archivo no se puede leer, la prueba queda en la lista sin huella.
      ['audio-perdido', null],
    ]);
    const datos = contenido.secciones.find((s) => s.titulo === 'Datos del comparendo')!.parrafos;
    expect(datos).toContain(
      'Descripción de la infracción, según el artículo 131 de la Ley 769 de 2002: “Estacionar un vehículo en sitios prohibidos.”',
    );
    // 5 días hábiles desde el viernes 13 de noviembre de 2026: el lunes 16 es festivo.
    expect(datos.some((p) => p.includes('fecha límite') || p.includes('Fecha límite'))).toBe(true);
    expect(datos.join(' ')).toContain('lunes 23 de noviembre de 2026');
    expect(contenido.normasCitadas.map((n) => n.id)).toEqual(['L769-2002-art136']);
    expect(contenido.normasOmitidas).toEqual([]);
  });

  it('en fotodetección cita también el art. 8 de la Ley 1843', async () => {
    const contenido = await servicio().armarContenido(caso('fotodeteccion'));
    expect(contenido.normasCitadas.map((n) => n.id)).toEqual(['L769-2002-art136', 'L1843-2017-art8']);
  });

  it('genera el PDF con el número, la cédula, el artículo y la lista de evidencias (CA-13.1)', async () => {
    const generada = await servicio().generar(caso());
    expect(generada.nombreArchivo).toBe('solicitud-audiencia-99000000000555.pdf');
    const plano = compactar(leerTextoPDF(generada.bytes).texto);
    expect(plano).toContain('99000000000555');
    expect(plano).toContain('Cédula de ciudadanía: 1012345678.');
    expect(plano).toContain('Ley 769 de 2002, artículo 136');
    expect(plano).toContain(`Huella SHA-256: ${sha256(BYTES_FOTO)}`);
    expect(plano).toContain('Huella SHA-256: no disponible');
    expect(plano).toContain('Me detuve un minuto para recoger a mi esposa.');
    expect(plano).toContain('VozVial informa y organiza. No reemplaza a un abogado.');
  });

  it('devuelve null en vez del PDF si falta un dato obligatorio (CA-13.2)', async () => {
    const sinCedula = caso().conConductor({ cedula: '' });
    expect(servicio().faltantes(sinCedula).map((f) => f.campo)).toEqual(['cedula']);
    expect(await servicio().generarPDF(sinCedula)).toBeNull();
    await expect(servicio().armarContenido(sinCedula)).rejects.toBeInstanceOf(ErrorSolicitudIncompleta);
  });

  it('generarPDF devuelve los bytes cuando el caso está completo', async () => {
    const bytes = await servicio().generarPDF(caso());
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes!.length).toBeGreaterThan(0);
  });

  it('lanza ErrorHuella si el navegador no trae WebCrypto', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const crear = () => ServicioSolicitud.crear({ leerEvidencia: async () => BYTES_FOTO });
      expect(crear).toThrow(ErrorHuella);
      expect(crear).toThrow(/navegador actualizado/);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
      else delete (globalThis as { crypto?: Crypto }).crypto;
    }
  });
});
