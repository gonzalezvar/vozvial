/**
 * Opciones de pago de la multa si se acepta la infracción (art. 136 de la Ley 769 de 2002).
 *
 * Los porcentajes salen de data/normativa/parametros.json. Una opción solo se muestra si su
 * parámetro está verificado y todo su sustento existe en la base normativa verificada. El plazo
 * de cada opción se agrega solo si su propio parámetro también está verificado; si no, queda en
 * null y la app no calcula fechas de descuento.
 */
import type { BaseNormativa } from './BaseNormativa';
import type { ParametroJSON, ParametrosJSON } from './ParametrosPlazos';

export type IdOpcionPago = 'primer_plazo' | 'segundo_plazo' | 'fuera_de_plazo';

export type UnidadPlazoPago = 'dias_habiles' | 'dias_calendario';

export interface PlazoPago {
  dias: number;
  unidad: UnidadPlazoPago;
}

export interface OpcionPago {
  id: IdOpcionPago;
  /** Porcentaje del valor de la multa que se paga (no el descuento). */
  porcentaje: number;
  /** Cuándo aplica, en lenguaje sencillo. */
  condicion: string;
  /** Ids de la base normativa que sustentan el porcentaje. */
  sustento: string[];
  /** Plazo verificado para pagar ese porcentaje, o null si no está verificado. */
  plazo: PlazoPago | null;
  /** True si la opción tiene un plazo en la ley, verificado o no (la de fuera de plazo no tiene). */
  tienePlazo: boolean;
}

interface DefinicionOpcion {
  id: IdOpcionPago;
  idPorcentaje: string;
  idPlazo: string | null;
  condicion: string;
}

const UNIDAD_PORCENTAJE = 'porcentaje';
const PORCENTAJE_MAXIMO = 100;
const UNIDADES_PLAZO: readonly UnidadPlazoPago[] = ['dias_habiles', 'dias_calendario'];

/** Orden en que se muestran, del menor al mayor valor a pagar. */
const DEFINICIONES: readonly DefinicionOpcion[] = [
  {
    id: 'primer_plazo',
    idPorcentaje: 'porcentaje_pago_reducido_5_dias',
    idPlazo: 'plazo_pago_reducido_50',
    condicion: 'Si aceptas la infracción, haces el curso sobre normas de tránsito y pagas en el primer plazo del artículo.',
  },
  {
    id: 'segundo_plazo',
    idPorcentaje: 'porcentaje_pago_reducido_20_dias',
    idPlazo: 'plazo_pago_reducido_75',
    condicion: 'Si aceptas la infracción, haces el curso sobre normas de tránsito y pagas en el segundo plazo del artículo.',
  },
  {
    id: 'fuera_de_plazo',
    idPorcentaje: 'porcentaje_pago_fuera_de_plazo',
    idPlazo: null,
    condicion: 'Si aceptas la infracción y no pagas en esos plazos. Además pagas intereses de mora.',
  },
];

/** El JSON de parámetros no tiene la forma esperada. */
export class ErrorOpcionesPago extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorOpcionesPago';
  }
}

function esUnidadPlazo(valor: unknown): valor is UnidadPlazoPago {
  return typeof valor === 'string' && (UNIDADES_PLAZO as readonly string[]).includes(valor);
}

export class OpcionesPagoMulta {
  private constructor(
    private readonly lista: readonly OpcionPago[],
    private readonly omitidos: readonly string[],
  ) {}

  /**
   * Construye las opciones con los parámetros verificados. Lanza ErrorOpcionesPago si el JSON no
   * trae la lista de parámetros; un parámetro faltante o sin verificar solo se omite.
   */
  static desdeJSON(json: ParametrosJSON, base: BaseNormativa): OpcionesPagoMulta {
    if (!json || !Array.isArray(json.parametros)) {
      throw new ErrorOpcionesPago('El JSON de parámetros no tiene la lista "parametros".');
    }
    const porId = new Map(json.parametros.map((p) => [p.id, p]));
    const lista: OpcionPago[] = [];
    const omitidos: string[] = [];
    for (const def of DEFINICIONES) {
      const porcentaje = OpcionesPagoMulta.porcentajeUsable(porId.get(def.idPorcentaje), base);
      if (porcentaje === null) {
        omitidos.push(def.idPorcentaje);
        continue;
      }
      lista.push({
        id: def.id,
        porcentaje: porcentaje.valor,
        condicion: def.condicion,
        sustento: [...porcentaje.sustento],
        plazo: def.idPlazo ? OpcionesPagoMulta.plazoUsable(porId.get(def.idPlazo), base) : null,
        tienePlazo: def.idPlazo !== null,
      });
    }
    return new OpcionesPagoMulta(Object.freeze(lista), Object.freeze(omitidos));
  }

  /** Opciones verificadas, del menor al mayor valor a pagar. */
  opciones(): OpcionPago[] {
    return this.lista.map((o) => ({ ...o, sustento: [...o.sustento], plazo: o.plazo ? { ...o.plazo } : null }));
  }

  hayOpciones(): boolean {
    return this.lista.length > 0;
  }

  /** True si alguna opción tiene plazo en la ley pero ese plazo no está verificado. */
  hayPlazosSinVerificar(): boolean {
    return this.lista.some((o) => o.tienePlazo && o.plazo === null);
  }

  /** Ids únicos de la base que sustentan las opciones mostradas, en orden. */
  sustento(): string[] {
    return [...new Set(this.lista.flatMap((o) => o.sustento))];
  }

  /** Ids de parámetros de porcentaje que no se usan por faltar, no estar verificados o no tener sustento. */
  parametrosOmitidos(): string[] {
    return [...this.omitidos];
  }

  private static sustentoVerificado(p: ParametroJSON, base: BaseNormativa): boolean {
    return Array.isArray(p.sustento) && p.sustento.length > 0 && p.sustento.every((id) => base.existe(id));
  }

  private static porcentajeUsable(p: ParametroJSON | undefined, base: BaseNormativa): ParametroJSON | null {
    if (!p || p.verificado !== true || p.unidad !== UNIDAD_PORCENTAJE) return null;
    if (!Number.isFinite(p.valor) || p.valor <= 0 || p.valor > PORCENTAJE_MAXIMO) return null;
    return OpcionesPagoMulta.sustentoVerificado(p, base) ? p : null;
  }

  private static plazoUsable(p: ParametroJSON | undefined, base: BaseNormativa): PlazoPago | null {
    if (!p || p.verificado !== true || !esUnidadPlazo(p.unidad)) return null;
    if (!Number.isInteger(p.valor) || p.valor <= 0) return null;
    return OpcionesPagoMulta.sustentoVerificado(p, base) ? { dias: p.valor, unidad: p.unidad } : null;
  }
}
