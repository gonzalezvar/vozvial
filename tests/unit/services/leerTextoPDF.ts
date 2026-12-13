// Lee el texto de un PDF con pdf-parse. Corre en un proceso de Node aparte porque pdf.js carga su
// worker con import() dinámico, que la máquina virtual de Jest no permite sin banderas experimentales.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SCRIPT = `
import { readFileSync } from 'node:fs';
import { PDFParse } from 'pdf-parse';
const parser = new PDFParse({ data: new Uint8Array(readFileSync(process.argv[1])) });
const resultado = await parser.getText();
const info = await parser.getInfo();
await parser.destroy();
process.stdout.write(JSON.stringify({ texto: resultado.text, paginas: resultado.total, titulo: info.info?.Title ?? null }));
`;

export interface TextoPDF {
  texto: string;
  paginas: number;
  titulo: string | null;
}

export function leerTextoPDF(bytes: Uint8Array): TextoPDF {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'vozvial-pdf-'));
  const archivo = path.join(carpeta, 'solicitud.pdf');
  try {
    writeFileSync(archivo, bytes);
    const salida = execFileSync(process.execPath, ['--input-type=module', '-e', SCRIPT, archivo], {
      encoding: 'utf8',
      cwd: path.join(__dirname, '..', '..', '..'),
    });
    return JSON.parse(salida) as TextoPDF;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

/** Junta espacios y saltos de línea para buscar frases que el PDF partió en varias líneas. */
export function compactar(texto: string): string {
  return texto.replace(/\s+/g, ' ');
}
