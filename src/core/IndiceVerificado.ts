import MiniSearch from 'minisearch';

import type { BaseNormativa, Cita } from './BaseNormativa';
import { raizLigera, type NormalizadorEspanol } from './NormalizadorEspanol';
import type { PreguntaVerificadaJSON, PreguntasVerificadasJSON } from './ProveedorVerificado';

/** Pesos de cada campo en MiniSearch: la formulación manda y el texto de las normas solo ayuda a encontrar. */
const REFUERZO_CAMPOS = Object.freeze({ texto: 3, temas: 1.5, respuesta: 1, base: 0.3 });
/** Un término de al menos este largo también encuentra palabras que empiezan igual. */
const LARGO_MINIMO_PREFIJO = 5;
/** Un término de al menos este largo tolera errores de escritura. */
const LARGO_MINIMO_DIFUSO = 6;
/** Fracción de letras distintas que tolera la búsqueda difusa. */
const TOLERANCIA_DIFUSA = 0.2;
/** Guiones y guiones bajos de los temas ("pico_y_placa") se leen como espacios. */
const SEPARADORES_TEMA = /[_-]/g;

/** Pregunta verificada lista para puntuar: sus citas y los términos de cada campo. */
export interface PreguntaIndexada {
  readonly id: string;
  readonly respuesta: string;
  readonly citas: readonly Cita[];
  readonly idsCitas: readonly string[];
  readonly terminosTemas: readonly string[];
  readonly terminosRespuesta: readonly string[];
  /** Términos del título, el resumen y los temas de las normas citadas. */
  readonly terminosBase: readonly string[];
}

/** Una forma de decir la pregunta: la pregunta principal o una de sus variantes. */
export interface Formulacion {
  readonly preguntaId: string;
  readonly terminos: readonly string[];
}

/** Todo lo que el modo verificado precalcula una sola vez: preguntas, índice de búsqueda e IDF. */
export interface IndiceVerificado {
  readonly preguntas: ReadonlyMap<string, PreguntaIndexada>;
  readonly formulaciones: ReadonlyMap<string, Formulacion>;
  /** Ids de preguntas que no se indexaron (sin cita verificada, sin respuesta o repetidas). */
  readonly descartadas: readonly string[];
  readonly busqueda: MiniSearch;
  /** Frecuencia de documento por raíz ligera, para el IDF. */
  readonly df: ReadonlyMap<string, number>;
  readonly totalDocumentos: number;
  /** Términos de cada párrafo del texto literal, por id de entrada de la base. */
  readonly parrafosPorEntrada: ReadonlyMap<string, readonly (readonly string[])[]>;
  /** Todos los términos indexados; con él se precalculan los términos afines a cada palabra del usuario. */
  readonly vocabulario: readonly string[];
}

/** Id de la formulación i de una pregunta: 0 es la pregunta principal, 1.. las variantes. */
export function idFormulacion(preguntaId: string, i: number): string {
  return `${preguntaId}#${i}`;
}

type DocumentoBusqueda = Record<string, string>;

/**
 * Construye el IndiceVerificado a partir de las preguntas verificadas y la base normativa.
 * Una pregunta sin ninguna cita verificada se descarta: el asistente nunca responde sin cita.
 */
export class ConstructorIndiceVerificado {
  private readonly parrafosPorEntrada = new Map<string, string[][]>();
  private readonly preguntas = new Map<string, PreguntaIndexada>();
  private readonly formulaciones = new Map<string, Formulacion>();
  private readonly descartadas: string[] = [];
  private readonly documentos: DocumentoBusqueda[] = [];

  constructor(
    private readonly base: BaseNormativa,
    private readonly normalizador: NormalizadorEspanol,
  ) {}

  construir(json: PreguntasVerificadasJSON): IndiceVerificado {
    for (const p of json.preguntas) this.indexarPregunta(p);
    const corpus = this.corpusIdf();
    return {
      preguntas: this.preguntas,
      formulaciones: this.formulaciones,
      descartadas: Object.freeze([...this.descartadas]),
      busqueda: this.crearBusqueda(),
      df: frecuenciasDocumento(corpus),
      totalDocumentos: corpus.length,
      parrafosPorEntrada: this.parrafosPorEntrada,
      vocabulario: this.vocabulario(corpus),
    };
  }

  private indexarPregunta(p: PreguntaVerificadaJSON): void {
    const citas = this.base.citas(p.citas ?? []);
    if (citas.length === 0 || !p.respuesta_sencilla?.trim() || this.preguntas.has(p.id)) {
      this.descartadas.push(p.id);
      return;
    }
    const n = this.normalizador;
    const textoBase = this.textoNormasCitadas(citas);
    const temas = (p.temas ?? []).join(' ');
    this.preguntas.set(p.id, {
      id: p.id,
      respuesta: p.respuesta_sencilla,
      citas,
      idsCitas: citas.map((c) => c.id),
      terminosTemas: n.terminosUnicos(temas.replace(SEPARADORES_TEMA, ' ')),
      terminosRespuesta: n.terminosUnicos(p.respuesta_sencilla),
      terminosBase: n.terminosUnicos(textoBase.replace(SEPARADORES_TEMA, ' ')),
    });
    for (const c of citas) this.parrafosDe(c.id, c.textoLiteral);
    [p.pregunta, ...(p.variantes ?? [])].forEach((texto, i) => {
      const id = idFormulacion(p.id, i);
      const terminos = n.terminosUnicos(texto);
      if (terminos.length === 0) return;
      this.formulaciones.set(id, { preguntaId: p.id, terminos });
      this.documentos.push({ id, preguntaId: p.id, texto, temas, respuesta: p.respuesta_sencilla, base: textoBase });
    });
  }

  /** Título, resumen sencillo y temas de las normas citadas, en un solo texto. */
  private textoNormasCitadas(citas: readonly Cita[]): string {
    return citas
      .map((c) => {
        const e = this.base.porId(c.id);
        return `${c.titulo} ${e?.resumenSencillo ?? ''} ${(e?.temas ?? []).join(' ')}`;
      })
      .join(' ');
  }

  /** Términos de cada párrafo del texto literal de una entrada; se calcula una vez por entrada. */
  private parrafosDe(id: string, texto: string): string[][] {
    let lista = this.parrafosPorEntrada.get(id);
    if (!lista) {
      lista = texto
        .split(/\n+/)
        .map((parrafo) => this.normalizador.terminosUnicos(parrafo))
        .filter((t) => t.length > 0);
      this.parrafosPorEntrada.set(id, lista);
    }
    return lista;
  }

  private crearBusqueda(): MiniSearch {
    const n = this.normalizador;
    const busqueda = new MiniSearch({
      idField: 'id',
      fields: ['texto', 'temas', 'respuesta', 'base'],
      storeFields: ['preguntaId'],
      tokenize: (texto: string) => n.tokens(texto.replace(SEPARADORES_TEMA, ' ')),
      // Los términos ya salen normalizados del tokenizador.
      processTerm: (termino: string) => termino,
      searchOptions: {
        boost: { ...REFUERZO_CAMPOS },
        prefix: (termino: string) => termino.length >= LARGO_MINIMO_PREFIJO,
        fuzzy: (termino: string) => (termino.length >= LARGO_MINIMO_DIFUSO ? TOLERANCIA_DIFUSA : false),
        combineWith: 'OR',
      },
    });
    busqueda.addAll(this.documentos);
    return busqueda;
  }

  /** Corpus del IDF: cada párrafo verificado de la base y cada respuesta con sus temas. */
  private corpusIdf(): string[][] {
    const corpus: string[][] = [];
    for (const e of this.base.todas()) corpus.push(...this.parrafosDe(e.id, e.textoLiteral));
    for (const p of this.preguntas.values()) corpus.push([...new Set([...p.terminosRespuesta, ...p.terminosTemas])]);
    return corpus;
  }

  private vocabulario(corpus: readonly string[][]): string[] {
    const vocabulario = new Set<string>();
    for (const doc of corpus) doc.forEach((t) => vocabulario.add(t));
    for (const f of this.formulaciones.values()) f.terminos.forEach((t) => vocabulario.add(t));
    for (const p of this.preguntas.values()) {
      [...p.terminosTemas, ...p.terminosRespuesta, ...p.terminosBase].forEach((t) => vocabulario.add(t));
    }
    return [...vocabulario];
  }
}

/** En cuántos documentos del corpus aparece cada raíz ligera. */
function frecuenciasDocumento(corpus: readonly string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const doc of corpus) {
    for (const clave of new Set(doc.map(raizLigera))) df.set(clave, (df.get(clave) ?? 0) + 1);
  }
  return df;
}
