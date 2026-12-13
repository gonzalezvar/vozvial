/** Partes del navegador que usa la descarga. Las pruebas unitarias pasan unas falsas. */
export interface EntornoDescarga {
  document: Pick<Document, 'createElement' | 'body'>;
  URL: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  programar: (fn: () => void, ms: number) => void;
}

export class ErrorDescarga extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDescarga';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Espera antes de liberar el blob: algunos navegadores empiezan la descarga despues del clic. */
const ESPERA_LIBERAR_MS = 60_000;

function entornoNavegador(): EntornoDescarga | null {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  return { document, URL, programar: (fn, ms) => void setTimeout(fn, ms) };
}

/** Descarga un archivo generado en memoria con un enlace temporal (solo web). */
export class DescargaNavegador {
  constructor(private readonly entorno: EntornoDescarga | null = entornoNavegador()) {}

  disponible(): boolean {
    return this.entorno !== null;
  }

  /** Lanza ErrorDescarga si no hay navegador (por ejemplo en Android con Expo Go). */
  descargar(nombre: string, bytes: Uint8Array, tipoMime: string): void {
    const entorno = this.entorno;
    if (!entorno) throw new ErrorDescarga('Este dispositivo no permite descargar archivos desde la app.');
    const copia = new Uint8Array(bytes.byteLength);
    copia.set(bytes);
    const url = entorno.URL.createObjectURL(new Blob([copia], { type: tipoMime }));
    const enlace = entorno.document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.rel = 'noopener';
    enlace.style.display = 'none';
    entorno.document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    entorno.programar(() => entorno.URL.revokeObjectURL(url), ESPERA_LIBERAR_MS);
  }
}
