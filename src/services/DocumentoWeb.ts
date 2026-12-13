import { Platform } from 'react-native';

export const TIPO_PDF = 'application/pdf';

export class ErrorDocumentoWeb extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDocumentoWeb';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Operaciones del navegador sobre archivos generados en el celular: crear la
 * dirección blob: de un PDF para verlo, descargarlo con su nombre y llevar el
 * foco a un campo del formulario. Fuera de la web no hay DOM y los métodos lo dicen.
 */
export class DocumentoWeb {
  static esWeb(): boolean {
    return Platform.OS === 'web' && typeof document !== 'undefined';
  }

  /** Si el navegador muestra PDF dentro de la página. Los celulares Android, por ejemplo, no. */
  static visorPDFDisponible(): boolean {
    return DocumentoWeb.esWeb() && (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true;
  }

  /** Dirección blob: con los bytes del PDF. Hay que liberarla con revocar() cuando ya no se use. */
  static crearUrl(bytes: Uint8Array, tipo: string = TIPO_PDF): string {
    if (!DocumentoWeb.esWeb()) throw new ErrorDocumentoWeb('Ver el PDF solo funciona en la versión web.');
    // Copia a un ArrayBuffer propio: Blob no acepta vistas sobre SharedArrayBuffer.
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    return URL.createObjectURL(new Blob([copia], { type: tipo }));
  }

  static revocar(url: string | null): void {
    if (url && DocumentoWeb.esWeb()) URL.revokeObjectURL(url);
  }

  /** Descarga el archivo de la dirección blob: con el nombre dado. */
  static descargar(url: string, nombreArchivo: string): void {
    if (!DocumentoWeb.esWeb()) throw new ErrorDocumentoWeb('La descarga solo funciona en la versión web.');
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.rel = 'noopener';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
  }

  /** Abre el PDF en otra pestaña (para celulares que no lo muestran dentro de la página). */
  static abrir(url: string): void {
    if (DocumentoWeb.esWeb()) window.open(url, '_blank', 'noopener');
  }

  /** Lleva el foco y la vista al control con ese testID. Devuelve false si no lo encuentra. */
  static enfocar(testID: string): boolean {
    if (!DocumentoWeb.esWeb()) return false;
    const elemento = document.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
    if (!elemento) return false;
    elemento.scrollIntoView({ block: 'center' });
    elemento.focus();
    return true;
  }
}
