import { PDFDocument, StandardFonts } from 'pdf-lib';

import type { ContenidoSolicitud } from '../../../src/core/GeneradorSolicitud';
import {
  AdaptadorWinAnsi,
  ALTO_CARTA_PT,
  ANCHO_CARTA_PT,
  CARACTER_REEMPLAZO,
  ServicioPDFSolicitud,
} from '../../../src/services/ServicioPDFSolicitud';
import { compactar, leerTextoPDF } from './leerTextoPDF';

const HUELLA = '0123456789abcdef'.repeat(4);

function contenido(cambios: Partial<ContenidoSolicitud> = {}): ContenidoSolicitud {
  return {
    titulo: 'Solicitud de audiencia pública de impugnación del comparendo No. 99000000000123',
    lugarYFecha: 'Bogotá, lunes 16 de noviembre de 2026.',
    destinatario: ['Señores', 'Secretaría de Movilidad de Prueba'],
    secciones: [
      { titulo: 'Datos de quien hace la solicitud', parrafos: ['Nombre: Rosa Elena Prueba.', 'Cédula de ciudadanía: 1012345678.'] },
      { titulo: 'Hechos', parrafos: ['Iba despacio por la calle. El señor de la ñapa dijo “espere”.'] },
      { titulo: 'Pruebas', parrafos: ['Aporto estas pruebas.'], lista: [`Foto del lunes. Huella SHA-256: ${HUELLA}.`] },
    ],
    pruebas: [],
    evidencias: [],
    normasCitadas: [],
    normasOmitidas: [],
    firma: { nombre: 'Rosa Elena Prueba', cedula: '1012345678' },
    aviso: 'VozVial informa y organiza. No reemplaza a un abogado.',
    ...cambios,
  };
}

describe('ServicioPDFSolicitud', () => {
  const servicio = new ServicioPDFSolicitud();

  it('genera un PDF carta con el contenido, la firma, el aviso y "Página n de m"', async () => {
    const bytes = await servicio.generar(contenido());
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');

    const documento = await PDFDocument.load(bytes);
    const { width, height } = documento.getPage(0).getSize();
    expect([width, height]).toEqual([ANCHO_CARTA_PT, ALTO_CARTA_PT]);

    const { texto, paginas, titulo } = leerTextoPDF(bytes);
    const plano = compactar(texto);
    expect(paginas).toBe(1);
    expect(titulo).toBe('Solicitud de audiencia pública de impugnación del comparendo No. 99000000000123');
    for (const esperado of [
      'Bogotá, lunes 16 de noviembre de 2026.',
      'Señores',
      'Secretaría de Movilidad de Prueba',
      'Asunto: Solicitud de audiencia pública de impugnación del comparendo No. 99000000000123',
      'Cédula de ciudadanía: 1012345678.',
      'El señor de la ñapa dijo “espere”.',
      `Huella SHA-256: ${HUELLA}`,
      'Atentamente,',
      'C.C. 1012345678',
      'VozVial informa y organiza. No reemplaza a un abogado.',
      'Página 1 de 1',
    ]) {
      expect(plano).toContain(esperado);
    }
    expect(plano).not.toMatch(/ejemplo|simulaci/i);
  });

  it('parte los párrafos largos en líneas y pagina con "Página n de m"', async () => {
    const largo = Array.from({ length: 40 }, (_, i) => `Frase número ${i + 1} de los hechos que conté con mis palabras.`).join(' ');
    const bytes = await servicio.generar(
      contenido({ secciones: Array.from({ length: 6 }, (_, i) => ({ titulo: `Sección ${i + 1}`, parrafos: [largo] })) }),
    );
    const { texto, paginas } = leerTextoPDF(bytes);
    expect(paginas).toBeGreaterThan(1);
    for (let n = 1; n <= paginas; n++) expect(texto).toContain(`Página ${n} de ${paginas}`);
    // Ninguna línea queda más ancha que la página: el texto se parte en muchas líneas cortas.
    const lineas = texto.split('\n').filter((l) => l.includes('Frase número'));
    expect(lineas.length).toBeGreaterThan(40);
    expect(compactar(texto)).toContain('Frase número 40 de los hechos que conté con mis palabras.');
  });

  it('parte por caracteres una palabra más ancha que la línea', async () => {
    const palabra = 'x'.repeat(200);
    const { texto } = leerTextoPDF(await servicio.generar(contenido({ secciones: [{ titulo: 'Larga', parrafos: [palabra] }] })));
    expect(texto.replace(/\s+/g, '')).toContain(palabra);
  });

  it('sustituye de forma controlada lo que no cabe en WinAnsi sin romper la generación', async () => {
    const bytes = await servicio.generar(
      contenido({ secciones: [{ titulo: 'Raros', parrafos: ['Flecha \u2192 ok. Emoji \u{1F697} fin. \u014Csaka. \u0416.'] }] }),
    );
    const plano = compactar(leerTextoPDF(bytes).texto);
    expect(plano).toContain('Flecha -> ok.');
    expect(plano).toContain(`Emoji ${CARACTER_REEMPLAZO} fin.`);
    expect(plano).toContain('Osaka.');
    expect(plano).toContain(`${CARACTER_REEMPLAZO}.`);
  });

  it('el nombre del archivo lleva el número del comparendo (CA-13.3)', () => {
    expect(ServicioPDFSolicitud.nombreArchivo('99000000000123')).toBe('solicitud-audiencia-99000000000123.pdf');
  });
});

describe('AdaptadorWinAnsi', () => {
  it('conserva tildes, ñ y comillas tipográficas de Helvetica', async () => {
    const fuente = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const adaptador = new AdaptadorWinAnsi(fuente.getCharacterSet());
    expect(adaptador.adaptar('Cédula, ñandú, “sí” — ¿qué?')).toBe('Cédula, ñandú, “sí” — ¿qué?');
    expect(adaptador.adaptar('a\tb\u2009c\u200bd \u2265 2')).toBe('a b cd >= 2');
  });
});
