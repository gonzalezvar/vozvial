import type { BaseNormativa } from './BaseNormativa';
import type { TipoComparendo } from './Comparendo';

/** Ley 769 de 2002, art. 136: comparecer en audiencia pública si se rechaza la infracción. */
export const ID_ART_136_LEY_769 = 'L769-2002-art136';
/** Ley 1843 de 2017, art. 8: procedimiento y plazo del comparendo por fotodetección. */
export const ID_ART_8_LEY_1843 = 'L1843-2017-art8';

/** Norma que el llamador ya verificó. Coincide con la forma de Cita, así se puede pasar una Cita directamente. */
export interface NormaParaCitar {
  id: string;
  norma: string;
  articulo: string;
  titulo?: string;
  urlFuente: string;
  fechaConsulta?: string;
  /** Parte del texto literal que se copia en la solicitud. Siempre es un trozo exacto del texto verificado. */
  fragmentoLiteral?: string;
}

/** Norma que la solicitud debería citar pero no puede, porque no está verificada en la base. */
export interface NormaOmitida {
  id: string;
  norma: string;
  articulo: string;
  motivo: string;
}

export interface FundamentoNormativo {
  normas: NormaParaCitar[];
  omitidas: NormaOmitida[];
}

interface NormaPrevista {
  id: string;
  norma: string;
  articulo: string;
  /** Trozo exacto del texto literal. Si no aparece tal cual en la base, no se copia. */
  fragmento: string;
}

// Trozos copiados de data/normativa. El de la Ley 769 empieza a mitad de frase para no
// arrastrar la grafía "Ia" de la fuente; por eso la solicitud lo muestra con "(...)" delante.
const ART_136: NormaPrevista = {
  id: ID_ART_136_LEY_769,
  norma: 'Ley 769 de 2002',
  articulo: '136',
  fragmento:
    'deberá comparecer ante el funcionario en audiencia pública para que éste decrete las pruebas conducentes que le sean solicitadas y las de oficio que considere útiles.',
};

const ART_8: NormaPrevista = {
  id: ID_ART_8_LEY_1843,
  norma: 'Ley 1843 de 2017',
  articulo: '8',
  fragmento:
    'ordenará presentarse ante la autoridad de tránsito competente dentro de los once (11) días hábiles siguientes a la entrega del comparendo, contados a partir del recibo del comparendo en la última dirección registrada por el propietario del vehículo en el Registro Único Nacional de Tránsito, para el inicio del proceso contravencional',
};

export const MOTIVO_NO_VERIFICADA = 'No está verificada en la base normativa de VozVial, por eso no se cita.';

/**
 * Decide qué artículos sustentan la solicitud y los toma solo de la base
 * verificada. El art. 136 de la Ley 769 va siempre; el art. 8 de la Ley 1843
 * solo si el comparendo es por fotodetección. Lo que no esté verificado queda
 * en `omitidas` para que la solicitud lo diga en vez de citarlo.
 */
export class FundamentoSolicitud {
  constructor(private readonly base: BaseNormativa) {}

  /** Ids que se buscan en la base, en el orden en que se citan. */
  static idsPara(tipo: TipoComparendo): string[] {
    return FundamentoSolicitud.previstas(tipo).map((n) => n.id);
  }

  armar(tipo: TipoComparendo): FundamentoNormativo {
    const normas: NormaParaCitar[] = [];
    const omitidas: NormaOmitida[] = [];
    for (const prevista of FundamentoSolicitud.previstas(tipo)) {
      const cita = this.base.cita(prevista.id);
      if (!cita) {
        omitidas.push({ id: prevista.id, norma: prevista.norma, articulo: prevista.articulo, motivo: MOTIVO_NO_VERIFICADA });
        continue;
      }
      normas.push({
        id: cita.id,
        norma: cita.norma,
        articulo: cita.articulo,
        titulo: cita.titulo,
        urlFuente: cita.urlFuente,
        fechaConsulta: cita.fechaConsulta,
        fragmentoLiteral: cita.textoLiteral.includes(prevista.fragmento) ? prevista.fragmento : undefined,
      });
    }
    return { normas, omitidas };
  }

  private static previstas(tipo: TipoComparendo): NormaPrevista[] {
    return tipo === 'fotodeteccion' ? [ART_136, ART_8] : [ART_136];
  }
}
