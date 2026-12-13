/**
 * Huella SHA-256 de un archivo o un texto, en hexadecimal. Sirve para que la
 * solicitud identifique cada prueba: si el archivo cambia, la huella cambia.
 * Usa WebCrypto (crypto.subtle.digest), que recibe por inyección para poder
 * probarse en Node y correr igual en el navegador.
 */

export const ALGORITMO_HUELLA = 'SHA-256';

/** 32 bytes de SHA-256 escritos en hexadecimal son 64 caracteres. */
export const LARGO_HUELLA_HEX = 64;

const PATRON_HUELLA = new RegExp(`^[0-9a-f]{${LARGO_HUELLA_HEX}}$`);
const BASE_HEXADECIMAL = 16;
const DIGITOS_POR_BYTE = 2;

export class ErrorHuella extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorHuella';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class HuellaDigital {
  constructor(private readonly subtle: SubtleCrypto) {}

  /** Huella de los bytes de un archivo (audio o foto). */
  async deBytes(bytes: Uint8Array): Promise<string> {
    try {
      // Copia a un ArrayBuffer propio: digest no acepta vistas sobre SharedArrayBuffer.
      const copia = new Uint8Array(bytes.byteLength);
      copia.set(bytes);
      const resumen = await this.subtle.digest(ALGORITMO_HUELLA, copia);
      return HuellaDigital.aHex(new Uint8Array(resumen));
    } catch (error) {
      throw new ErrorHuella(`No se pudo calcular la huella ${ALGORITMO_HUELLA}: ${(error as Error).message}`);
    }
  }

  /** Huella del texto en UTF-8 (para las notas, que no tienen archivo). */
  deTexto(texto: string): Promise<string> {
    return this.deBytes(new TextEncoder().encode(texto));
  }

  static esValida(huella: string): boolean {
    return PATRON_HUELLA.test(huella);
  }

  private static aHex(bytes: Uint8Array): string {
    return Array.from(bytes, (b) => b.toString(BASE_HEXADECIMAL).padStart(DIGITOS_POR_BYTE, '0')).join('');
  }
}
