import { Caso } from '../../../src/core/Caso';
import { Comparendo } from '../../../src/core/Comparendo';
import { Evidencia } from '../../../src/core/Evidencia';
import { FechaCivil } from '../../../src/core/FechaCivil';
import {
  AVISO_SOLICITUD,
  ErrorSolicitudIncompleta,
  GeneradorSolicitud,
  normalizarCedula,
  type ContenidoSolicitud,
  type OpcionesSolicitud,
} from '../../../src/core/GeneradorSolicitud';
import type { NormaParaCitar } from '../../../src/core/FundamentoSolicitud';

const f = (iso: string) => FechaCivil.desdeISO(iso);

// Norma ficticia: el generador solo copia lo que recibe.
const normaPrueba: NormaParaCitar = {
  id: 'PRUEBA-art1',
  norma: 'Norma de prueba',
  articulo: '1',
  titulo: 'Artículo de prueba',
  urlFuente: 'https://ejemplo.test/norma',
  fechaConsulta: '2026-11-08',
  fragmentoLiteral: 'texto literal de prueba.',
};

const HUELLA_A = 'a'.repeat(64);
const HUELLA_F = 'f'.repeat(64);

function casoCompleto(): Caso {
  return Caso.crear({
    id: 'caso-1',
    creadoEn: '2026-11-13T20:40:00.000Z',
    ubicacion: null,
    motivoSinUbicacion: 'denegada',
    estado: 'abierto',
    hechos: 'No estaba estacionado.\nEstaba dejando a mi nieta en la puerta.',
    conductor: {
      nombre: 'Persona de Prueba',
      cedula: '1.000.000.001',
      celular: '3001234567',
      correo: 'persona@ejemplo.test',
      direccion: 'Calle de prueba 1',
      ciudad: 'Ciudad de Prueba',
    },
    comparendo: Comparendo.crear({
      numero: '99999000000012345678',
      fecha: f('2026-11-13'),
      placa: 'XYZ123',
      codigoInfraccion: 'C02',
      tipo: 'via',
      organismo: 'Organismo de Tránsito de Prueba',
    }),
    evidencias: [
      Evidencia.crear({ id: 'n1', tipo: 'nota', creadaEn: '2026-11-14T02:10:00Z', texto: 'Nota' }),
      Evidencia.crear({
        id: 'a1',
        tipo: 'audio',
        creadaEn: '2026-11-13T20:45:00Z',
        mime: 'audio/webm',
        tamano: 100,
      }),
      Evidencia.crear({ id: 'f1', tipo: 'foto', creadaEn: '2026-11-13T17:05:00Z', mime: 'image/jpeg', tamano: 100 }),
    ],
  });
}

function textoDe(contenido: ContenidoSolicitud): string {
  return contenido.secciones.flatMap((s) => [s.titulo, ...s.parrafos, ...(s.lista ?? [])]).join('\n');
}

function seccion(contenido: ContenidoSolicitud, titulo: string) {
  const s = contenido.secciones.find((x) => x.titulo === titulo);
  if (!s) throw new Error(`No está la sección ${titulo}`);
  return s;
}

const opciones: OpcionesSolicitud = { normasCitadas: [normaPrueba], fechaElaboracion: f('2026-11-16') };

describe('GeneradorSolicitud.faltantes', () => {
  const generador = new GeneradorSolicitud();

  it('un caso completo no tiene faltantes', () => {
    expect(generador.faltantes(casoCompleto())).toEqual([]);
  });

  it('dice qué falta con mensajes sencillos (CA-13.2)', () => {
    const caso = Caso.crear({ id: 'c', creadoEn: '2026-11-13T20:40:00Z', ubicacion: null, motivoSinUbicacion: 'denegada' });
    expect(generador.faltantes(caso)).toEqual([
      { campo: 'nombre', mensaje: 'Falta tu nombre completo.' },
      { campo: 'cedula', mensaje: 'Falta tu número de cédula.' },
      { campo: 'celular', mensaje: 'Falta tu número de celular.' },
      { campo: 'direccion', mensaje: 'Falta tu dirección para recibir notificaciones.' },
      { campo: 'ciudad', mensaje: 'Falta tu ciudad.' },
      { campo: 'numeroComparendo', mensaje: 'Falta el número del comparendo.' },
      { campo: 'fechaComparendo', mensaje: 'Falta la fecha del comparendo.' },
      { campo: 'codigoInfraccion', mensaje: 'Falta el código de la infracción.' },
      { campo: 'organismo', mensaje: 'Falta el organismo de tránsito al que va dirigida la solicitud.' },
      { campo: 'hechos', mensaje: 'Falta contar lo que pasó (los hechos).' },
    ]);
  });

  it('solo pide la cédula cuando es lo único que falta', () => {
    const sinCedula = casoCompleto().conConductor({ cedula: '' });
    expect(generador.faltantes(sinCedula)).toEqual([{ campo: 'cedula', mensaje: 'Falta tu número de cédula.' }]);
  });

  it('exige la dirección para recibir notificaciones, aunque lo demás esté completo (CA-13.2)', () => {
    const sinDireccion = casoCompleto().conConductor({ direccion: '' });
    expect(generador.faltantes(sinDireccion)).toEqual([
      { campo: 'direccion', mensaje: 'Falta tu dirección para recibir notificaciones.' },
    ]);
    expect(() => generador.armarContenido(sinDireccion, opciones)).toThrow(ErrorSolicitudIncompleta);
  });

  it('exige el organismo de tránsito y los hechos', () => {
    const base = casoCompleto();
    const caso = base.conComparendo(base.comparendo!.con({ organismo: null })).conHechos(null);
    expect(generador.faltantes(caso).map((x) => x.campo)).toEqual(['organismo', 'hechos']);
  });

  it('pide la fecha de notificación si el formulario dice fotodetección', () => {
    const faltan = generador.faltantes({
      conductor: { nombre: 'Persona', cedula: '1.000.000.001', celular: '300 123 4567', direccion: 'Calle 1', ciudad: 'Pueblo' },
      comparendo: {
        numero: '123456',
        fecha: f('2026-11-13'),
        codigoInfraccion: 'c.2',
        tipo: 'fotodeteccion',
        organismo: 'Organismo',
      },
      hechos: 'Lo que pasó.',
    });
    expect(faltan).toEqual([{ campo: 'fechaNotificacion', mensaje: 'Falta la fecha en que recibiste la notificación.' }]);
  });

  it('revisa el formato de cédula, celular, correo y código', () => {
    const faltan = generador.faltantes({
      conductor: { nombre: 'Persona', cedula: '12AB', celular: '2001234567', direccion: 'Calle 1', ciudad: 'Pueblo', correo: 'sin-arroba' },
      comparendo: { numero: '123456', fecha: f('2026-11-13'), codigoInfraccion: 'Z99', tipo: 'via', organismo: 'Organismo' },
      hechos: 'Lo que pasó.',
    });
    expect(faltan.map((x) => x.campo)).toEqual(['cedula', 'celular', 'correo', 'codigoInfraccion']);
    expect(faltan[1]?.mensaje).toBe('Escribe tu celular de 10 dígitos, por ejemplo 3001234567');
  });

  it('normaliza la cédula a solo dígitos', () => {
    expect(normalizarCedula('1.012 345.678')).toBe('1012345678');
  });
});

describe('GeneradorSolicitud.armarContenido', () => {
  const generador = new GeneradorSolicitud();
  const completas: OpcionesSolicitud = {
    ...opciones,
    infraccion: { descripcionLiteral: 'Descripción literal de prueba.', fuente: 'artículo 9 de la Norma de prueba' },
    plazo: { fechaBase: f('2026-11-13'), fechaLimite: f('2026-11-23'), diasHabiles: 5, advertencias: ['Advertencia de prueba.'] },
    huellas: new Map([
      ['a1', HUELLA_A],
      ['f1', HUELLA_F],
    ]),
  };

  it('arma encabezado, ciudad y fecha, datos del solicitante y del comparendo (CA-13.1)', () => {
    const contenido = generador.armarContenido(casoCompleto(), completas);
    expect(contenido.titulo).toBe('Solicitud de audiencia pública de impugnación del comparendo No. 99999000000012345678');
    expect(contenido.destinatario).toEqual(['Señores', 'Organismo de Tránsito de Prueba']);
    expect(contenido.lugarYFecha).toBe('Ciudad de Prueba, lunes 16 de noviembre de 2026.');
    expect(seccion(contenido, 'Datos de quien hace la solicitud').parrafos).toEqual([
      'Nombre: Persona de Prueba.',
      'Cédula de ciudadanía: 1000000001.',
      'Celular: 3001234567.',
      'Dirección para recibir notificaciones: Calle de prueba 1, Ciudad de Prueba.',
      'Correo electrónico: persona@ejemplo.test.',
    ]);
    expect(seccion(contenido, 'Datos del comparendo').parrafos).toEqual([
      'Número del comparendo: 99999000000012345678.',
      'Fecha de la infracción: viernes 13 de noviembre de 2026.',
      'Placa del vehículo: XYZ123.',
      'Código de la infracción: C02.',
      'Descripción de la infracción, según el artículo 9 de la Norma de prueba: “Descripción literal de prueba.”',
      'Forma en que se impuso: en la vía, por un agente de tránsito.',
      'Fecha límite para presentarme ante la autoridad de tránsito, según el cálculo de VozVial: lunes 23 de noviembre de 2026 ' +
        '(5 días hábiles contados desde el día siguiente al viernes 13 de noviembre de 2026).',
      'Advertencia de prueba.',
    ]);
    expect(contenido.firma).toEqual({ nombre: 'Persona de Prueba', cedula: '1000000001' });
    expect(contenido.aviso).toBe(AVISO_SOLICITUD);
  });

  it('copia los hechos por párrafos y pide la audiencia pública para impugnar', () => {
    const contenido = generador.armarContenido(casoCompleto(), completas);
    expect(seccion(contenido, 'Hechos').parrafos).toEqual([
      'No estaba estacionado.',
      'Estaba dejando a mi nieta en la puerta.',
    ]);
    expect(seccion(contenido, 'Lo que solicito').parrafos[0]).toBe(
      'Solicito que se fije fecha y hora para la audiencia pública en la que pueda impugnar este comparendo.',
    );
  });

  it('lista cada prueba con tipo, fecha, hora y huella SHA-256, en orden cronológico', () => {
    const contenido = generador.armarContenido(casoCompleto(), completas);
    expect(contenido.evidencias).toEqual([
      `Foto del viernes 13 de noviembre de 2026 a las 12:05 p. m. Huella SHA-256: ${HUELLA_F}.`,
      `Audio del viernes 13 de noviembre de 2026 a las 3:45 p. m. Huella SHA-256: ${HUELLA_A}.`,
      'Nota del viernes 13 de noviembre de 2026 a las 9:10 p. m. Huella SHA-256: no disponible.',
    ]);
    expect(seccion(contenido, 'Pruebas').lista).toEqual(contenido.evidencias);
    expect(seccion(contenido, 'Pruebas').parrafos).toContain('La huella de una nota se calcula sobre su texto.');
    expect(contenido.pruebas.map((p) => [p.id, p.tipo, p.huella])).toEqual([
      ['f1', 'foto', HUELLA_F],
      ['a1', 'audio', HUELLA_A],
      ['n1', 'nota', null],
    ]);
  });

  it('cita solo las normas recibidas, con su texto literal, fuente y fecha de consulta', () => {
    const contenido = generador.armarContenido(casoCompleto(), completas);
    expect(seccion(contenido, 'Fundamento normativo').lista).toEqual([
      'Norma de prueba, artículo 1 (Artículo de prueba). Dice: “(...) texto literal de prueba.” ' +
        'Fuente: https://ejemplo.test/norma, consultada el domingo 8 de noviembre de 2026.',
    ]);
    expect(contenido.normasCitadas).toEqual([
      { id: 'PRUEBA-art1', norma: 'Norma de prueba', articulo: '1', url: 'https://ejemplo.test/norma' },
    ]);
  });

  it('dice qué norma no cita por no estar verificada y no cita nada que no reciba', () => {
    const contenido = generador.armarContenido(casoCompleto(), {
      ...opciones,
      normasCitadas: [],
      normasOmitidas: [{ id: 'X', norma: 'Ley de prueba', articulo: '7', motivo: 'No está verificada.' }],
    });
    expect(contenido.normasCitadas).toEqual([]);
    expect(seccion(contenido, 'Fundamento normativo').parrafos).toEqual([
      'No cito normas porque ninguna de las previstas está verificada en la base normativa de VozVial.',
      'No se cita el artículo 7 de la Ley de prueba. No está verificada.',
    ]);
    expect(seccion(contenido, 'Fundamento normativo').lista).toEqual([]);
  });

  it('nunca afirma que el documento cumple un artículo', () => {
    const texto = textoDe(generador.armarContenido(casoCompleto(), completas)).toLowerCase();
    expect(texto).not.toMatch(/cumple|garantiza/);
  });

  it('explica la fotodetección y la fecha de recibo', () => {
    const base = casoCompleto();
    const caso = base.conComparendo(
      Comparendo.crear({
        numero: '123456',
        fecha: f('2026-11-13'),
        codigoInfraccion: 'C02',
        tipo: 'fotodeteccion',
        fechaNotificacion: f('2026-11-20'),
        organismo: 'Organismo de prueba',
      }),
    );
    const datos = seccion(generador.armarContenido(caso, opciones), 'Datos del comparendo').parrafos;
    expect(datos).toContain('Forma en que se impuso: por fotodetección (cámara u otro medio tecnológico).');
    expect(datos).toContain('Fecha en que recibí el comparendo (notificación): viernes 20 de noviembre de 2026.');
    expect(datos.some((p) => p.startsWith('Placa'))).toBe(false);
    expect(datos.some((p) => p.startsWith('Descripción'))).toBe(false);
  });

  it('sin evidencias lo dice', () => {
    const caso = Caso.crear({ ...casoCompleto().toJSON(), evidencias: [], comparendo: casoCompleto().comparendo });
    const contenido = generador.armarContenido(caso, opciones);
    expect(contenido.evidencias).toEqual([]);
    expect(seccion(contenido, 'Pruebas').parrafos[0]).toContain('no aporto pruebas');
    expect(seccion(contenido, 'Pruebas').lista).toBeUndefined();
  });

  it('no arma la solicitud si falta un dato obligatorio', () => {
    const caso = casoCompleto().conConductor({ cedula: '' });
    expect(() => generador.armarContenido(caso, opciones)).toThrow(ErrorSolicitudIncompleta);
    try {
      generador.armarContenido(caso, opciones);
    } catch (e) {
      expect((e as ErrorSolicitudIncompleta).faltantes).toEqual([
        { campo: 'cedula', mensaje: 'Falta tu número de cédula.' },
      ]);
    }
  });
});
