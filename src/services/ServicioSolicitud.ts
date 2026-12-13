import infraccionesJSON from '../../data/infracciones.json';
import type { BaseNormativa } from '../core/BaseNormativa';
import type { Caso } from '../core/Caso';
import { CatalogoInfracciones, type CatalogoInfraccionesJSON } from '../core/CatalogoInfracciones';
import { obtenerBaseNormativa } from '../core/cargarDatos';
import type { Comparendo } from '../core/Comparendo';
import type { Evidencia } from '../core/Evidencia';
import { FechaCivil, type Reloj } from '../core/FechaCivil';
import { FundamentoSolicitud } from '../core/FundamentoSolicitud';
import {
  ErrorSolicitudIncompleta,
  GeneradorSolicitud,
  type ContenidoSolicitud,
  type Faltante,
  type InfraccionParaCitar,
  type PlazoParaSolicitud,
} from '../core/GeneradorSolicitud';
import { ErrorHuella, HuellaDigital } from '../core/HuellaDigital';
import { ErrorParametroPlazo } from '../core/ParametrosPlazos';
import { ServicioPDFSolicitud } from './ServicioPDFSolicitud';
import type { FuentePDFSolicitud } from './ServicioExportacion';
import { obtenerServicioPlazos, type ServicioPlazos } from './ServicioPlazos';

/** Lee los bytes descifrados de una evidencia (audio o foto) por su id. */
export type LectorEvidencia = (evidenciaId: string) => Promise<Uint8Array>;

export interface DependenciasSolicitud {
  leerEvidencia: LectorEvidencia;
  subtle: SubtleCrypto;
  plazos: Pick<ServicioPlazos, 'calcular'>;
  base: BaseNormativa;
  catalogo: CatalogoInfracciones;
  reloj?: Reloj;
  pdf?: ServicioPDFSolicitud;
}

/** Solicitud lista: el contenido que se ve en pantalla y los bytes del PDF. */
export interface SolicitudGenerada {
  contenido: ContenidoSolicitud;
  bytes: Uint8Array;
  nombreArchivo: string;
}

/**
 * Arma la solicitud de audiencia de un caso: calcula la huella SHA-256 de
 * cada evidencia, la fecha límite con CalculadoraPlazos, toma la infracción
 * del catálogo verificado y las normas de la base verificada, y dibuja el PDF.
 * Todo corre en el celular; nada de esto viaja al servidor.
 */
export class ServicioSolicitud implements FuentePDFSolicitud {
  private readonly generador = new GeneradorSolicitud();
  private readonly huellas: HuellaDigital;
  private readonly fundamento: FundamentoSolicitud;
  private readonly pdf: ServicioPDFSolicitud;
  private readonly reloj: Reloj;

  constructor(private readonly deps: DependenciasSolicitud) {
    this.huellas = new HuellaDigital(deps.subtle);
    this.fundamento = new FundamentoSolicitud(deps.base);
    this.pdf = deps.pdf ?? new ServicioPDFSolicitud();
    this.reloj = deps.reloj ?? (() => new Date());
  }

  /**
   * Servicio con la base normativa, el catálogo y los plazos verificados de data/.
   * Lanza ErrorHuella si el navegador no trae WebCrypto (sin él no hay huellas SHA-256).
   */
  static crear(opciones: { leerEvidencia: LectorEvidencia; subtle?: SubtleCrypto; reloj?: Reloj }): ServicioSolicitud {
    const subtle = opciones.subtle ?? globalThis.crypto?.subtle;
    if (!subtle) throw new ErrorHuella('Este navegador no permite calcular huellas. Abre VozVial en un navegador actualizado.');
    return new ServicioSolicitud({
      leerEvidencia: opciones.leerEvidencia,
      subtle,
      plazos: obtenerServicioPlazos(),
      base: obtenerBaseNormativa(),
      catalogo: new CatalogoInfracciones(infraccionesJSON as unknown as CatalogoInfraccionesJSON),
      reloj: opciones.reloj,
    });
  }

  /** Lo que falta para generar la solicitud de este caso (CA-13.2). Vacío si está completo. */
  faltantes(caso: Caso): Faltante[] {
    return this.generador.faltantes(caso);
  }

  /** Arma el contenido. Lanza ErrorSolicitudIncompleta si falta algún dato. */
  async armarContenido(caso: Caso): Promise<ContenidoSolicitud> {
    const faltantes = this.faltantes(caso);
    if (faltantes.length > 0 || caso.comparendo === null) throw new ErrorSolicitudIncompleta(faltantes);
    const comparendo = caso.comparendo;
    const { normas, omitidas } = this.fundamento.armar(comparendo.tipo);
    return this.generador.armarContenido(caso, {
      normasCitadas: normas,
      normasOmitidas: omitidas,
      fechaElaboracion: FechaCivil.hoy(this.reloj),
      infraccion: this.infraccion(comparendo),
      plazo: this.plazo(comparendo),
      huellas: await this.calcularHuellas(caso.evidencias),
    });
  }

  /** Contenido y bytes del PDF. Lanza ErrorSolicitudIncompleta si falta algún dato. */
  async generar(caso: Caso): Promise<SolicitudGenerada> {
    const contenido = await this.armarContenido(caso);
    const numero = caso.comparendo?.numero ?? '';
    return { contenido, bytes: await this.pdf.generar(contenido), nombreArchivo: ServicioPDFSolicitud.nombreArchivo(numero) };
  }

  /** Bytes del PDF de un caso, o null si le faltan datos obligatorios. */
  async generarPDF(caso: Caso): Promise<Uint8Array | null> {
    if (this.faltantes(caso).length > 0) return null;
    return (await this.generar(caso)).bytes;
  }

  /** Huella de cada evidencia. Si el archivo no se puede leer, esa evidencia queda sin huella. */
  private async calcularHuellas(evidencias: readonly Evidencia[]): Promise<Map<string, string>> {
    const huellas = new Map<string, string>();
    for (const evidencia of evidencias) {
      const huella = await this.huellaDe(evidencia).catch(() => null);
      if (huella) huellas.set(evidencia.id, huella);
    }
    return huellas;
  }

  private async huellaDe(evidencia: Evidencia): Promise<string | null> {
    if (evidencia.tieneArchivo()) return this.huellas.deBytes(await this.deps.leerEvidencia(evidencia.id));
    return evidencia.texto === null ? null : this.huellas.deTexto(evidencia.texto);
  }

  private infraccion(comparendo: Comparendo): InfraccionParaCitar | null {
    const infraccion = this.deps.catalogo.buscar(comparendo.codigoInfraccion);
    if (!infraccion) return null;
    const articulo = this.deps.base.cita(infraccion.articuloId);
    return {
      descripcionLiteral: infraccion.descripcionLiteral,
      fuente: articulo ? `artículo ${articulo.articulo} de la ${articulo.norma}` : undefined,
    };
  }

  /** Fecha límite con los parámetros verificados. Si un parámetro no está verificado, no se incluye. */
  private plazo(comparendo: Comparendo): PlazoParaSolicitud | null {
    try {
      return this.deps.plazos.calcular(comparendo);
    } catch (error) {
      if (error instanceof ErrorParametroPlazo) return null;
      throw error;
    }
  }
}
