// CA-14.2 con la solicitud real (HU-13): ServicioExportacion recibe ServicioSolicitud como fuente del PDF,
// igual que en src/state/servicios.ts. Con los datos completos el ZIP lleva solicitud-audiencia.pdf.
import JSZip from 'jszip';
import { webcrypto } from 'node:crypto';

import { Caso, type DatosConductor } from '../../../src/core/Caso';
import { Comparendo } from '../../../src/core/Comparendo';
import { Evidencia } from '../../../src/core/Evidencia';
import { FechaCivil } from '../../../src/core/FechaCivil';
import { NOMBRE_LEEME, NOMBRE_PDF, ServicioExportacion } from '../../../src/services/ServicioExportacion';
import { ServicioSolicitud } from '../../../src/services/ServicioSolicitud';
import { compactar, leerTextoPDF } from './leerTextoPDF';

const subtle = (webcrypto as unknown as Crypto).subtle;
// Martes 17 de noviembre de 2026, mediodía en Bogotá.
const reloj = () => new Date('2026-11-17T12:00:00-05:00');
const NUMERO = '99000000001420';
const BYTES_FOTO = new Uint8Array([137, 80, 78, 71, 4, 2, 0]);
const CONDUCTOR_COMPLETO: DatosConductor = {
  nombre: 'Rosa Elena Prueba',
  cedula: '1012345678',
  celular: '3001234567',
  direccion: 'Carrera de prueba 10',
  ciudad: 'Bogotá',
};

function caso(conductor: DatosConductor): Caso {
  return Caso.crear({
    id: 'caso-exportar-pdf',
    creadoEn: '2026-11-13T20:40:00.000Z',
    ubicacion: null,
    motivoSinUbicacion: 'denegada',
    estado: 'abierto',
    hechos: 'Me detuve un minuto para recoger a mi esposa.',
    conductor,
    comparendo: Comparendo.crear({
      numero: NUMERO,
      fecha: FechaCivil.desdeISO('2026-11-13'),
      codigoInfraccion: 'C02',
      tipo: 'via',
      organismo: 'Secretaría de Movilidad de Prueba',
    }),
    evidencias: [
      Evidencia.crear({ id: 'foto-1', tipo: 'foto', creadaEn: '2026-11-13T20:41:00Z', mime: 'image/png', tamano: BYTES_FOTO.length }),
    ],
  });
}

function exportador(): ServicioExportacion {
  const leerContenido = async (id: string): Promise<Uint8Array> => {
    if (id === 'foto-1') return BYTES_FOTO;
    throw new Error(`Sin contenido para ${id}`);
  };
  const fuentePDF = ServicioSolicitud.crear({ subtle, reloj, leerEvidencia: leerContenido });
  return new ServicioExportacion({ lector: { leerContenido }, fuentePDF, reloj });
}

describe('Exportar un caso con la solicitud real (CA-14.2 y HU-13)', () => {
  it('con los datos completos el ZIP lleva solicitud-audiencia.pdf con el comparendo, la cédula y el art. 136', async () => {
    const archivo = await exportador().exportar(caso(CONDUCTOR_COMPLETO));
    expect(archivo.incluyePDF).toBe(true);

    const zip = await JSZip.loadAsync(archivo.bytes);
    const pdf = await zip.file(NOMBRE_PDF)!.async('uint8array');
    expect(new TextDecoder('latin1').decode(pdf.subarray(0, 5))).toBe('%PDF-');
    const texto = compactar(leerTextoPDF(pdf).texto);
    expect(texto).toContain(NUMERO);
    expect(texto).toContain('1012345678');
    expect(texto).toContain('Ley 769 de 2002, artículo 136');
    expect(await zip.file(NOMBRE_LEEME)!.async('string')).toContain(`${NOMBRE_PDF}: la solicitud de audiencia`);
  });

  it('si falta la cédula exporta el resto sin el PDF y LEEME.txt explica qué completar', async () => {
    const { cedula: _sinCedula, ...sinCedula } = CONDUCTOR_COMPLETO;
    const archivo = await exportador().exportar(caso(sinCedula));
    expect(archivo.incluyePDF).toBe(false);

    const zip = await JSZip.loadAsync(archivo.bytes);
    expect(zip.file(NOMBRE_PDF)).toBeNull();
    expect(archivo.archivosEvidencias).toHaveLength(1);
    const leeme = compactar(await zip.file(NOMBRE_LEEME)!.async('string'));
    expect(leeme).toContain(`No incluye ${NOMBRE_PDF}`);
    expect(leeme).toContain('Generar solicitud');
  });
});
