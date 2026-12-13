import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

import type { ContenidoSolicitud, SeccionSolicitud } from '../core/GeneradorSolicitud';

/** Tamaño carta en puntos (8,5 x 11 pulgadas; 72 puntos por pulgada). */
export const ANCHO_CARTA_PT = 612;
export const ALTO_CARTA_PT = 792;
/** Márgenes de una pulgada. */
export const MARGEN_PT = 72;
/** Letra del cuerpo: Helvetica de 11 puntos, legible impresa. */
export const TAMANO_TEXTO_PT = 11;
export const TAMANO_TITULO_PT = 12;
export const TAMANO_SECCION_PT = 12;
export const TAMANO_PIE_PT = 9;
/** Alto de línea como múltiplo del tamaño de letra. */
const INTERLINEADO = 1.4;
const ESPACIO_ENTRE_PARRAFOS_PT = 4;
const ESPACIO_ANTES_SECCION_PT = 12;
const ESPACIO_BLOQUE_PT = 14;
/** Sangría de los elementos numerados de una lista. */
const SANGRIA_LISTA_PT = 20;
/** Hueco para firmar a mano antes de la línea de firma. */
const ESPACIO_FIRMA_PT = 44;
const ANCHO_LINEA_FIRMA_PT = 230;
const GROSOR_LINEA_FIRMA_PT = 0.8;
/** El pie "Página n de m" va dentro del margen inferior, a esta altura del borde. */
const ALTURA_PIE_PT = 36;
const ANCHO_UTIL_PT = ANCHO_CARTA_PT - 2 * MARGEN_PT;
const COLOR_TEXTO = rgb(0, 0, 0);

/** Sustitutos para caracteres que las fuentes estándar (WinAnsi) no pueden dibujar. */
const SUSTITUTOS: Readonly<Record<string, string>> = {
  '\t': ' ',
  '\u2009': ' ',
  '\u200b': '',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u2260': '!=',
  '\u2713': 'v',
  '\u2715': 'x',
  '\u2212': '-',
};
/** Lo que se dibuja si un carácter no tiene equivalente en WinAnsi. */
export const CARACTER_REEMPLAZO = '?';
const MARCAS_DIACRITICAS = /[\u0300-\u036f]/g;

/**
 * Adapta un texto al juego de caracteres de una fuente estándar de PDF
 * (WinAnsi). Las tildes, la ñ y las comillas tipográficas se conservan; lo
 * demás se sustituye de forma controlada: primero por una tabla conocida,
 * luego quitando la marca diacrítica y, si no hay equivalente, por "?".
 */
export class AdaptadorWinAnsi {
  private readonly permitidos: ReadonlySet<number>;

  constructor(caracteresDeLaFuente: readonly number[]) {
    this.permitidos = new Set(caracteresDeLaFuente);
  }

  adaptar(texto: string): string {
    let salida = '';
    for (const caracter of texto) salida += this.adaptarCaracter(caracter);
    return salida;
  }

  private adaptarCaracter(caracter: string): string {
    if (this.admite(caracter)) return caracter;
    const sustituto = SUSTITUTOS[caracter];
    if (sustituto !== undefined) return sustituto;
    const base = caracter.normalize('NFD').replace(MARCAS_DIACRITICAS, '');
    if (base !== '' && [...base].every((c) => this.admite(c))) return base;
    return CARACTER_REEMPLAZO;
  }

  private admite(caracter: string): boolean {
    return this.permitidos.has(caracter.codePointAt(0) ?? -1);
  }
}

interface EstiloTexto {
  fuente: PDFFont;
  tamano: number;
  /** Distancia desde el margen izquierdo. */
  sangria?: number;
}

interface Fuentes {
  normal: PDFFont;
  negrita: PDFFont;
  cursiva: PDFFont;
}

/**
 * Lleva la posición de escritura en el documento: parte los párrafos en
 * líneas según el ancho medido de cada palabra y abre una página nueva
 * cuando la actual se llena.
 */
class MaquetadorPDF {
  private pagina: PDFPage;
  private y: number;

  constructor(
    private readonly documento: PDFDocument,
    readonly fuentes: Fuentes,
    private readonly adaptador: AdaptadorWinAnsi,
  ) {
    this.pagina = this.nuevaPagina();
    this.y = ALTO_CARTA_PT - MARGEN_PT;
  }

  /** Escribe un párrafo con ajuste de línea. Un prefijo ("1.") queda colgado a la izquierda de la sangría. */
  parrafo(texto: string, estilo: EstiloTexto, prefijo?: string): void {
    const sangria = estilo.sangria ?? 0;
    const lineas = this.partirEnLineas(this.adaptador.adaptar(texto), estilo.fuente, estilo.tamano, ANCHO_UTIL_PT - sangria);
    lineas.forEach((linea, i) => {
      this.asegurarEspacio(this.altoLinea(estilo.tamano));
      this.y -= estilo.tamano;
      if (i === 0 && prefijo) {
        this.dibujar(prefijo, MARGEN_PT + sangria - estilo.fuente.widthOfTextAtSize(`${prefijo} `, estilo.tamano), estilo);
      }
      this.dibujar(linea, MARGEN_PT + sangria, estilo);
      this.y -= this.altoLinea(estilo.tamano) - estilo.tamano;
    });
  }

  espacio(puntos: number): void {
    this.y -= puntos;
  }

  /** Abre página nueva si no caben `alto` puntos más en la actual. */
  asegurarEspacio(alto: number): void {
    if (this.y - alto < MARGEN_PT) {
      this.pagina = this.nuevaPagina();
      this.y = ALTO_CARTA_PT - MARGEN_PT;
    }
  }

  lineaHorizontal(ancho: number, grosor: number): void {
    this.pagina.drawLine({
      start: { x: MARGEN_PT, y: this.y },
      end: { x: MARGEN_PT + ancho, y: this.y },
      thickness: grosor,
      color: COLOR_TEXTO,
    });
  }

  altoLinea(tamano: number): number {
    return tamano * INTERLINEADO;
  }

  /** Escribe "Página n de m" centrado en el pie de cada página. Se llama al final, cuando ya se sabe m. */
  numerarPaginas(): void {
    const paginas = this.documento.getPages();
    paginas.forEach((pagina, i) => {
      const texto = `Página ${i + 1} de ${paginas.length}`;
      const ancho = this.fuentes.normal.widthOfTextAtSize(texto, TAMANO_PIE_PT);
      pagina.drawText(this.adaptador.adaptar(texto), {
        x: (ANCHO_CARTA_PT - ancho) / 2,
        y: ALTURA_PIE_PT,
        size: TAMANO_PIE_PT,
        font: this.fuentes.normal,
        color: COLOR_TEXTO,
      });
    });
  }

  private dibujar(texto: string, x: number, estilo: EstiloTexto): void {
    this.pagina.drawText(texto, { x, y: this.y, size: estilo.tamano, font: estilo.fuente, color: COLOR_TEXTO });
  }

  private nuevaPagina(): PDFPage {
    return this.documento.addPage([ANCHO_CARTA_PT, ALTO_CARTA_PT]);
  }

  /** Ajuste de línea por ancho medido. Una palabra más ancha que la línea se parte por caracteres. */
  private partirEnLineas(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
    const cabe = (t: string) => fuente.widthOfTextAtSize(t, tamano) <= ancho;
    const lineas: string[] = [];
    let actual = '';
    for (const palabra of texto.split(/\s+/).filter((p) => p !== '')) {
      const candidata = actual === '' ? palabra : `${actual} ${palabra}`;
      if (cabe(candidata)) {
        actual = candidata;
        continue;
      }
      if (actual !== '') lineas.push(actual);
      actual = palabra;
      while (!cabe(actual)) {
        const corte = MaquetadorPDF.mayorPrefijoQueCabe(actual, cabe);
        lineas.push(actual.slice(0, corte));
        actual = actual.slice(corte);
      }
    }
    if (actual !== '') lineas.push(actual);
    return lineas.length > 0 ? lineas : [''];
  }

  private static mayorPrefijoQueCabe(palabra: string, cabe: (t: string) => boolean): number {
    let corte = palabra.length - 1;
    while (corte > 1 && !cabe(palabra.slice(0, corte))) corte--;
    return Math.max(corte, 1);
  }
}

/**
 * Dibuja la solicitud de audiencia en un PDF tamaño carta con pdf-lib, en el
 * navegador y sin servidor. Recibe el contenido ya armado y validado por
 * GeneradorSolicitud; no agrega datos propios ni datos de ejemplo.
 */
export class ServicioPDFSolicitud {
  /** Devuelve los bytes del PDF. */
  async generar(contenido: ContenidoSolicitud): Promise<Uint8Array> {
    const documento = await PDFDocument.create();
    ServicioPDFSolicitud.ponerMetadatos(documento, contenido);
    const fuentes: Fuentes = {
      normal: await documento.embedFont(StandardFonts.Helvetica),
      negrita: await documento.embedFont(StandardFonts.HelveticaBold),
      cursiva: await documento.embedFont(StandardFonts.HelveticaOblique),
    };
    const maquetador = new MaquetadorPDF(documento, fuentes, new AdaptadorWinAnsi(fuentes.normal.getCharacterSet()));

    ServicioPDFSolicitud.encabezado(maquetador, contenido);
    for (const seccion of contenido.secciones) ServicioPDFSolicitud.seccion(maquetador, seccion);
    ServicioPDFSolicitud.firma(maquetador, contenido);
    maquetador.numerarPaginas();
    return documento.save();
  }

  /** "solicitud-audiencia-<numero>.pdf" (CA-13.3). */
  static nombreArchivo(numeroComparendo: string): string {
    return `solicitud-audiencia-${numeroComparendo}.pdf`;
  }

  private static ponerMetadatos(documento: PDFDocument, contenido: ContenidoSolicitud): void {
    documento.setTitle(contenido.titulo);
    documento.setLanguage('es-CO');
    documento.setCreator('VozVial');
    documento.setProducer('VozVial (pdf-lib)');
  }

  private static encabezado(m: MaquetadorPDF, contenido: ContenidoSolicitud): void {
    const normal = { fuente: m.fuentes.normal, tamano: TAMANO_TEXTO_PT };
    m.parrafo(contenido.lugarYFecha, normal);
    m.espacio(ESPACIO_BLOQUE_PT);
    for (const linea of contenido.destinatario) m.parrafo(linea, normal);
    m.espacio(ESPACIO_BLOQUE_PT);
    m.parrafo(`Asunto: ${contenido.titulo}`, { fuente: m.fuentes.negrita, tamano: TAMANO_TITULO_PT });
  }

  private static seccion(m: MaquetadorPDF, seccion: SeccionSolicitud): void {
    const normal = { fuente: m.fuentes.normal, tamano: TAMANO_TEXTO_PT };
    m.espacio(ESPACIO_ANTES_SECCION_PT);
    // El título no se queda solo al final de una página: se pide espacio para él y una línea más.
    m.asegurarEspacio(m.altoLinea(TAMANO_SECCION_PT) + m.altoLinea(TAMANO_TEXTO_PT));
    m.parrafo(seccion.titulo, { fuente: m.fuentes.negrita, tamano: TAMANO_SECCION_PT });
    for (const parrafo of seccion.parrafos) {
      m.espacio(ESPACIO_ENTRE_PARRAFOS_PT);
      m.parrafo(parrafo, normal);
    }
    (seccion.lista ?? []).forEach((elemento, i) => {
      m.espacio(ESPACIO_ENTRE_PARRAFOS_PT);
      m.parrafo(elemento, { ...normal, sangria: SANGRIA_LISTA_PT }, `${i + 1}.`);
    });
  }

  private static firma(m: MaquetadorPDF, contenido: ContenidoSolicitud): void {
    const normal = { fuente: m.fuentes.normal, tamano: TAMANO_TEXTO_PT };
    const altoBloque = ESPACIO_BLOQUE_PT + 3 * m.altoLinea(TAMANO_TEXTO_PT) + ESPACIO_FIRMA_PT;
    m.espacio(ESPACIO_BLOQUE_PT);
    m.asegurarEspacio(altoBloque);
    m.parrafo('Atentamente,', normal);
    m.espacio(ESPACIO_FIRMA_PT);
    m.lineaHorizontal(ANCHO_LINEA_FIRMA_PT, GROSOR_LINEA_FIRMA_PT);
    m.parrafo(contenido.firma.nombre, normal);
    m.parrafo(`C.C. ${contenido.firma.cedula}`, normal);
    m.espacio(ESPACIO_BLOQUE_PT);
    m.parrafo(contenido.aviso, { fuente: m.fuentes.cursiva, tamano: TAMANO_TEXTO_PT });
  }
}
