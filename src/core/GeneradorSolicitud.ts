import { CatalogoInfracciones } from './CatalogoInfracciones';
import { Caso, type DatosConductor } from './Caso';
import type { Comparendo, TipoComparendo } from './Comparendo';
import type { Evidencia, TipoEvidencia } from './Evidencia';
import { FechaCivil } from './FechaCivil';
import type { NormaOmitida, NormaParaCitar } from './FundamentoSolicitud';


/** Campos que la solicitud necesita, en el orden en que aparecen en la pantalla. */
export type CampoSolicitud =
  | 'nombre'
  | 'cedula'
  | 'celular'
  | 'direccion'
  | 'ciudad'
  | 'correo'
  | 'numeroComparendo'
  | 'fechaComparendo'
  | 'codigoInfraccion'
  | 'fechaNotificacion'
  | 'organismo'
  | 'hechos';

export interface Faltante {
  campo: CampoSolicitud;
  mensaje: string;
}

/**
 * Datos sueltos del formulario, antes de existir un Comparendo válido. Sirve
 * para decir qué falta mientras el conductor llena la pantalla.
 */
export interface DatosSolicitud {
  conductor: DatosConductor;
  comparendo: {
    numero?: string | null;
    fecha?: FechaCivil | null;
    codigoInfraccion?: string | null;
    tipo?: TipoComparendo | null;
    fechaNotificacion?: FechaCivil | null;
    organismo?: string | null;
  } | null;
  /** Lo que pasó, contado por el conductor. */
  hechos?: string | null;
}

/** Infracción tomada del catálogo verificado (data/infracciones.json). */
export interface InfraccionParaCitar {
  /** Texto literal del Código de Tránsito para ese código. */
  descripcionLiteral: string;
  /** "artículo 131 de la Ley 769 de 2002", solo si ese artículo está verificado en la base. */
  fuente?: string;
}

/** Lo que la solicitud necesita de un ResultadoPlazo de CalculadoraPlazos. */
export interface PlazoParaSolicitud {
  fechaBase: FechaCivil;
  fechaLimite: FechaCivil;
  diasHabiles: number;
  advertencias: readonly string[];
}

export interface OpcionesSolicitud {
  /** Normas verificadas que sustentan la solicitud. El generador no agrega ninguna por su cuenta. */
  normasCitadas: readonly NormaParaCitar[];
  /** Normas que deberían citarse pero no están verificadas: la solicitud lo dice. */
  normasOmitidas?: readonly NormaOmitida[];
  /** Fecha en que se firma la solicitud. */
  fechaElaboracion: FechaCivil;
  /** Infracción del catálogo verificado. Si no está, la solicitud no trae la descripción. */
  infraccion?: InfraccionParaCitar | null;
  /** Fecha límite calculada con CalculadoraPlazos. */
  plazo?: PlazoParaSolicitud | null;
  /** Huella SHA-256 en hexadecimal de cada evidencia, por id. */
  huellas?: ReadonlyMap<string, string>;
  /**
   * Desfase horario en minutos respecto a UTC para mostrar la hora de las
   * evidencias. Colombia usa UTC-5 todo el año, por eso DESFASE_COLOMBIA_MINUTOS por defecto.
   */
  desfaseMinutos?: number;
}

export interface SeccionSolicitud {
  titulo: string;
  parrafos: string[];
  /** Elementos numerados que van después de los párrafos (pruebas, normas). */
  lista?: string[];
}

/** Una prueba de la lista: tipo, fecha y hora, y su huella. */
export interface PruebaSolicitud {
  id: string;
  tipo: TipoEvidencia;
  /** "Foto del viernes 13 de noviembre de 2026 a las 12:05 p. m." */
  descripcion: string;
  /** SHA-256 en hexadecimal, o null si no se pudo calcular. */
  huella: string | null;
}

export interface NormaCitadaSolicitud {
  id: string;
  norma: string;
  articulo: string;
  url: string;
}

export interface FirmaSolicitud {
  nombre: string;
  cedula: string;
}

/** Contenido completo de la solicitud. ServicioPDFSolicitud lo dibuja tal cual, en este orden. */
export interface ContenidoSolicitud {
  titulo: string;
  /** "Bogotá, lunes 16 de noviembre de 2026." */
  lugarYFecha: string;
  /** Líneas del encabezado: "Señores" y el organismo de tránsito. */
  destinatario: string[];
  secciones: SeccionSolicitud[];
  pruebas: PruebaSolicitud[];
  /** Una línea por evidencia, como aparece en la lista de pruebas. */
  evidencias: string[];
  normasCitadas: NormaCitadaSolicitud[];
  normasOmitidas: NormaOmitida[];
  firma: FirmaSolicitud;
  aviso: string;
}

export class ErrorSolicitudIncompleta extends Error {
  constructor(readonly faltantes: readonly Faltante[]) {
    super(faltantes.map((f) => f.mensaje).join(' '));
    this.name = 'ErrorSolicitudIncompleta';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const AVISO_SOLICITUD = 'VozVial informa y organiza. No reemplaza a un abogado.';

export const MENSAJES_FALTANTE: Readonly<Record<CampoSolicitud, string>> = {
  nombre: 'Falta tu nombre completo.',
  cedula: 'Falta tu número de cédula.',
  celular: 'Falta tu número de celular.',
  direccion: 'Falta tu dirección para recibir notificaciones.',
  ciudad: 'Falta tu ciudad.',
  correo: 'Revisa tu correo. Debe ser como nombre@correo.com.',
  numeroComparendo: 'Falta el número del comparendo.',
  fechaComparendo: 'Falta la fecha del comparendo.',
  codigoInfraccion: 'Falta el código de la infracción.',
  fechaNotificacion: 'Falta la fecha en que recibiste la notificación.',
  organismo: 'Falta el organismo de tránsito al que va dirigida la solicitud.',
  hechos: 'Falta contar lo que pasó (los hechos).',
};

const MENSAJE_CEDULA_FORMATO = 'Revisa tu número de cédula. Escribe solo números, sin puntos.';
const MENSAJE_CELULAR_FORMATO = 'Escribe tu celular de 10 dígitos, por ejemplo 3001234567';
const MENSAJE_CODIGO_FORMATO = 'Revisa el código. Es una letra y dos números, por ejemplo C02.';

const NOMBRE_TIPO_EVIDENCIA: Readonly<Record<TipoEvidencia, string>> = {
  audio: 'Audio',
  foto: 'Foto',
  nota: 'Nota',
};

const FORMA_IMPOSICION: Readonly<Record<TipoComparendo, string>> = {
  via: 'Forma en que se impuso: en la vía, por un agente de tránsito.',
  fotodeteccion: 'Forma en que se impuso: por fotodetección (cámara u otro medio tecnológico).',
};

/** Cédula de ciudadanía: de 3 a 10 dígitos, una vez quitados espacios y puntos. */
const PATRON_CEDULA = /^\d{3,10}$/;
const SEPARADORES_CEDULA = /[\s.]/g;
/** Celular colombiano: 10 dígitos que empiezan por 3, sin espacios ni guiones. */
const PATRON_CELULAR = /^3\d{9}$/;
const SEPARADORES_CELULAR = /[\s-]/g;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Separa los hechos en párrafos por los saltos de línea que escribió el conductor. */
const SALTOS_DE_LINEA = /\n+/;

/** Colombia usa UTC-5 todo el año (sin horario de verano). */
export const DESFASE_COLOMBIA_MINUTOS = -300;
const MS_POR_MINUTO = 60_000;
const HORAS_MEDIO_DIA = 12;

type DatosComparendoSolicitud = DatosSolicitud['comparendo'];
type AgregarFaltante = (campo: CampoSolicitud, mensaje?: string) => void;

function vacio(valor: string | null | undefined): boolean {
  return valor == null || valor.trim() === '';
}

/** Agrega el faltante si el campo está vacío, o el mensaje de formato si no pasa la validación. */
function revisarCampo(
  campo: CampoSolicitud,
  valor: string | null | undefined,
  agregar: AgregarFaltante,
  formato?: { esValido: (valor: string) => boolean; mensaje: string },
): void {
  if (vacio(valor)) agregar(campo);
  else if (formato && !formato.esValido(valor ?? '')) agregar(campo, formato.mensaje);
}

/** Deja la cédula solo con dígitos: "1.012.345.678" pasa a "1012345678". */
export function normalizarCedula(texto: string): string {
  return texto.replace(SEPARADORES_CEDULA, '');
}

const FORMATO_CEDULA = {
  esValido: (v: string) => PATRON_CEDULA.test(normalizarCedula(v)),
  mensaje: MENSAJE_CEDULA_FORMATO,
};
const FORMATO_CELULAR = {
  esValido: (v: string) => PATRON_CELULAR.test(v.replace(SEPARADORES_CELULAR, '')),
  mensaje: MENSAJE_CELULAR_FORMATO,
};
const FORMATO_CODIGO = {
  esValido: (v: string) => CatalogoInfracciones.normalizarCodigo(v) !== null,
  mensaje: MENSAJE_CODIGO_FORMATO,
};

/** Datos del caso ya validados: los obligatorios están presentes. */
interface DatosCompletos {
  caso: Caso;
  conductor: Required<Pick<DatosConductor, 'nombre' | 'cedula' | 'celular' | 'direccion' | 'ciudad'>> &
    Pick<DatosConductor, 'correo'>;
  comparendo: Comparendo & { organismo: string };
  hechos: string;
}

/**
 * Arma el contenido de la solicitud de audiencia pública para impugnar un
 * comparendo. No inventa normas: cita solo las que recibe en las opciones.
 * El PDF lo dibuja ServicioPDFSolicitud.
 */
export class GeneradorSolicitud {
  /** Lista lo que falta o está mal escrito, en el orden en que aparece en la pantalla (CA-13.2). */
  faltantes(datos: Caso | DatosSolicitud): Faltante[] {
    const { conductor, comparendo, hechos } = datos instanceof Caso ? GeneradorSolicitud.desdeCaso(datos) : datos;
    const salida: Faltante[] = [];
    const agregar: AgregarFaltante = (campo, mensaje = MENSAJES_FALTANTE[campo]) => {
      salida.push({ campo, mensaje });
    };
    GeneradorSolicitud.revisarConductor(conductor, agregar);
    GeneradorSolicitud.revisarComparendo(comparendo, agregar);
    revisarCampo('hechos', hechos, agregar);
    return salida;
  }

  private static revisarConductor(conductor: DatosConductor, agregar: AgregarFaltante): void {
    revisarCampo('nombre', conductor.nombre, agregar);
    revisarCampo('cedula', conductor.cedula, agregar, FORMATO_CEDULA);
    revisarCampo('celular', conductor.celular, agregar, FORMATO_CELULAR);
    revisarCampo('direccion', conductor.direccion, agregar);
    revisarCampo('ciudad', conductor.ciudad, agregar);
    // El correo es opcional: solo se revisa si el conductor lo escribió.
    if (!vacio(conductor.correo) && !PATRON_CORREO.test((conductor.correo ?? '').trim())) agregar('correo');
  }

  private static revisarComparendo(comparendo: DatosComparendoSolicitud, agregar: AgregarFaltante): void {
    revisarCampo('numeroComparendo', comparendo?.numero, agregar);
    if (!(comparendo?.fecha instanceof FechaCivil)) agregar('fechaComparendo');
    revisarCampo('codigoInfraccion', comparendo?.codigoInfraccion, agregar, FORMATO_CODIGO);
    if (comparendo?.tipo === 'fotodeteccion' && !(comparendo.fechaNotificacion instanceof FechaCivil)) {
      agregar('fechaNotificacion');
    }
    revisarCampo('organismo', comparendo?.organismo, agregar);
  }

  /**
   * Arma el texto de la solicitud. Lanza ErrorSolicitudIncompleta si falta
   * algún dato obligatorio. Las normas citadas salen solo de opciones.
   */
  armarContenido(caso: Caso, opciones: OpcionesSolicitud): ContenidoSolicitud {
    const datos = this.validar(caso);
    const desfase = opciones.desfaseMinutos ?? DESFASE_COLOMBIA_MINUTOS;
    const pruebas = caso.evidenciasOrdenadas().map((e) => ({
      id: e.id,
      tipo: e.tipo,
      descripcion: GeneradorSolicitud.describirEvidencia(e, desfase),
      huella: opciones.huellas?.get(e.id) ?? null,
    }));
    const evidencias = pruebas.map(GeneradorSolicitud.lineaPrueba);
    const { conductor, comparendo } = datos;

    return {
      titulo: `Solicitud de audiencia pública de impugnación del comparendo No. ${comparendo.numero}`,
      lugarYFecha: `${conductor.ciudad}, ${opciones.fechaElaboracion.formatoLargo()}.`,
      destinatario: ['Señores', comparendo.organismo],
      secciones: [
        GeneradorSolicitud.seccionSolicitante(datos),
        GeneradorSolicitud.seccionComparendo(datos, opciones),
        GeneradorSolicitud.seccionHechos(datos.hechos),
        GeneradorSolicitud.seccionPeticion(),
        GeneradorSolicitud.seccionPruebas(pruebas, evidencias),
        GeneradorSolicitud.seccionFundamento(opciones.normasCitadas, opciones.normasOmitidas ?? []),
      ],
      pruebas,
      evidencias,
      normasCitadas: opciones.normasCitadas.map((n) => ({ id: n.id, norma: n.norma, articulo: n.articulo, url: n.urlFuente })),
      normasOmitidas: [...(opciones.normasOmitidas ?? [])],
      firma: { nombre: conductor.nombre, cedula: conductor.cedula },
      aviso: AVISO_SOLICITUD,
    };
  }

  /** "Audio del viernes 13 de noviembre de 2026 a las 3:45 p. m." */
  static describirEvidencia(evidencia: Evidencia, desfaseMinutos = DESFASE_COLOMBIA_MINUTOS): string {
    const local = new Date(evidencia.instante() + desfaseMinutos * MS_POR_MINUTO);
    // Se leen los campos UTC del instante ya desplazado: así no influye el huso del dispositivo.
    const fecha = FechaCivil.de(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
    const h24 = local.getUTCHours();
    const minutos = local.getUTCMinutes().toString().padStart(2, '0');
    const h12 = h24 % HORAS_MEDIO_DIA === 0 ? HORAS_MEDIO_DIA : h24 % HORAS_MEDIO_DIA;
    const sufijo = h24 < HORAS_MEDIO_DIA ? 'a. m.' : 'p. m.';
    return `${NOMBRE_TIPO_EVIDENCIA[evidencia.tipo]} del ${fecha.formatoLargo()} a las ${h12}:${minutos} ${sufijo}`;
  }

  /** Lanza ErrorSolicitudIncompleta o devuelve los datos con los obligatorios presentes. */
  private validar(caso: Caso): DatosCompletos {
    const faltantes = this.faltantes(caso);
    const comparendo = caso.comparendo;
    if (faltantes.length > 0 || comparendo === null || comparendo.organismo === null || caso.hechos === null) {
      throw new ErrorSolicitudIncompleta(faltantes);
    }
    const c = caso.conductor;
    return {
      caso,
      conductor: {
        nombre: c.nombre ?? '',
        cedula: normalizarCedula(c.cedula ?? ''),
        celular: c.celular ?? '',
        direccion: c.direccion ?? '',
        ciudad: c.ciudad ?? '',
        correo: c.correo,
      },
      comparendo: comparendo as Comparendo & { organismo: string },
      hechos: caso.hechos,
    };
  }

  private static seccionSolicitante({ conductor: c }: DatosCompletos): SeccionSolicitud {
    const parrafos = [
      `Nombre: ${c.nombre}.`,
      `Cédula de ciudadanía: ${c.cedula}.`,
      `Celular: ${c.celular}.`,
      `Dirección para recibir notificaciones: ${c.direccion}, ${c.ciudad}.`,
    ];
    if (c.correo) parrafos.push(`Correo electrónico: ${c.correo}.`);
    return { titulo: 'Datos de quien hace la solicitud', parrafos };
  }

  private static seccionComparendo({ comparendo }: DatosCompletos, opciones: OpcionesSolicitud): SeccionSolicitud {
    const parrafos = [
      `Número del comparendo: ${comparendo.numero}.`,
      `Fecha de la infracción: ${comparendo.fecha.formatoLargo()}.`,
    ];
    if (comparendo.placa) parrafos.push(`Placa del vehículo: ${comparendo.placa}.`);
    parrafos.push(`Código de la infracción: ${comparendo.codigoInfraccion}.`);
    const infraccion = opciones.infraccion;
    if (infraccion) {
      const fuente = infraccion.fuente ? `, según el ${infraccion.fuente}` : '';
      parrafos.push(`Descripción de la infracción${fuente}: “${infraccion.descripcionLiteral}”`);
    }
    parrafos.push(FORMA_IMPOSICION[comparendo.tipo]);
    if (comparendo.tipo === 'fotodeteccion' && comparendo.fechaNotificacion) {
      parrafos.push(`Fecha en que recibí el comparendo (notificación): ${comparendo.fechaNotificacion.formatoLargo()}.`);
    }
    if (opciones.plazo) parrafos.push(...GeneradorSolicitud.parrafosPlazo(opciones.plazo));
    return { titulo: 'Datos del comparendo', parrafos };
  }

  private static parrafosPlazo(plazo: PlazoParaSolicitud): string[] {
    const dias = plazo.diasHabiles === 1 ? '1 día hábil' : `${plazo.diasHabiles} días hábiles`;
    return [
      `Fecha límite para presentarme ante la autoridad de tránsito, según el cálculo de VozVial: ` +
        `${plazo.fechaLimite.formatoLargo()} (${dias} contados desde el día siguiente al ${plazo.fechaBase.formatoLargo()}).`,
      ...plazo.advertencias,
    ];
  }

  private static seccionHechos(hechos: string): SeccionSolicitud {
    const parrafos = hechos
      .split(SALTOS_DE_LINEA)
      .map((p) => p.trim())
      .filter((p) => p !== '');
    return { titulo: 'Hechos', parrafos };
  }

  private static seccionPeticion(): SeccionSolicitud {
    return {
      titulo: 'Lo que solicito',
      parrafos: [
        'Solicito que se fije fecha y hora para la audiencia pública en la que pueda impugnar este comparendo.',
        'Impugnar quiere decir que no estoy de acuerdo con el comparendo y pido que se revise.',
        'Pido que en la audiencia se tengan en cuenta las pruebas de la lista de este documento.',
      ],
    };
  }

  private static seccionPruebas(pruebas: readonly PruebaSolicitud[], lineas: string[]): SeccionSolicitud {
    if (pruebas.length === 0) {
      return { titulo: 'Pruebas', parrafos: ['Por ahora no aporto pruebas. Las presentaré en la audiencia si las tengo.'] };
    }
    const parrafos = [
      'Aporto las pruebas que registré con VozVial. Cada una lleva su huella SHA-256: un código que se calcula ' +
        'con el archivo y cambia si el archivo cambia. Sirve para comprobar que el archivo que entrego es el mismo que registré.',
    ];
    if (pruebas.some((p) => p.tipo === 'nota')) parrafos.push('La huella de una nota se calcula sobre su texto.');
    return { titulo: 'Pruebas', parrafos, lista: lineas };
  }

  private static seccionFundamento(normas: readonly NormaParaCitar[], omitidas: readonly NormaOmitida[]): SeccionSolicitud {
    const parrafos =
      normas.length > 0
        ? ['Me baso en estos artículos. El texto entre comillas está copiado de la fuente oficial.']
        : ['No cito normas porque ninguna de las previstas está verificada en la base normativa de VozVial.'];
    for (const o of omitidas) parrafos.push(`No se cita el artículo ${o.articulo} de la ${o.norma}. ${o.motivo}`);
    return { titulo: 'Fundamento normativo', parrafos, lista: normas.map(GeneradorSolicitud.lineaNorma) };
  }

  /** La descripción termina en "a. m." o "p. m.", por eso no se agrega otro punto. */
  private static lineaPrueba(prueba: PruebaSolicitud): string {
    return `${prueba.descripcion} Huella SHA-256: ${prueba.huella ?? 'no disponible'}.`;
  }

  private static lineaNorma(norma: NormaParaCitar): string {
    const titulo = norma.titulo ? ` (${norma.titulo})` : '';
    const fragmento = norma.fragmentoLiteral ? ` Dice: “(...) ${norma.fragmentoLiteral}”` : '';
    const consulta = norma.fechaConsulta ? `, consultada el ${GeneradorSolicitud.fechaConsulta(norma.fechaConsulta)}` : '';
    return `${norma.norma}, artículo ${norma.articulo}${titulo}.${fragmento} Fuente: ${norma.urlFuente}${consulta}.`;
  }

  /** "2026-11-08" pasa a "domingo 8 de noviembre de 2026"; si no es una fecha ISO, se deja igual. */
  private static fechaConsulta(iso: string): string {
    try {
      return FechaCivil.desdeISO(iso).formatoLargo();
    } catch {
      return iso;
    }
  }

  private static desdeCaso(caso: Caso): DatosSolicitud {
    const c = caso.comparendo;
    return {
      conductor: caso.conductor,
      comparendo: c
        ? {
            numero: c.numero,
            fecha: c.fecha,
            codigoInfraccion: c.codigoInfraccion,
            tipo: c.tipo,
            fechaNotificacion: c.fechaNotificacion,
            organismo: c.organismo,
          }
        : null,
      hechos: caso.hechos,
    };
  }
}
