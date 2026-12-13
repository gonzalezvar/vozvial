// Cuenta las clases e interfaces exportadas que no tienen JSDoc (un comentario /** ... */ justo antes).
// Uso: npx tsx scripts/contar-jsdoc.ts [carpeta]   (por defecto src/core)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';

const CARPETA_PREDETERMINADA = 'src/core';
const RAIZ = process.cwd();

interface Declaracion {
  archivo: string;
  linea: number;
  tipo: 'clase' | 'interfaz';
  nombre: string;
  documentada: boolean;
}

function listarArchivos(carpeta: string): string[] {
  const resultado: string[] = [];
  for (const entrada of readdirSync(carpeta)) {
    const ruta = join(carpeta, entrada);
    if (statSync(ruta).isDirectory()) resultado.push(...listarArchivos(ruta));
    else if (/\.tsx?$/.test(entrada) && !entrada.endsWith('.d.ts')) resultado.push(ruta);
  }
  return resultado;
}

function esExportada(nodo: ts.ClassDeclaration | ts.InterfaceDeclaration): boolean {
  return (ts.getModifiers(nodo) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
}

/** JSDoc = comentario de bloque que empieza con /** inmediatamente antes de la declaración. */
function tieneJsDoc(nodo: ts.Node, texto: string): boolean {
  const comentarios = ts.getLeadingCommentRanges(texto, nodo.getFullStart()) ?? [];
  return comentarios.some((c) => c.kind === ts.SyntaxKind.MultiLineCommentTrivia && texto.startsWith('/**', c.pos));
}

function declaracionesDe(ruta: string): Declaracion[] {
  const texto = readFileSync(ruta, 'utf8');
  const fuente = ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, true);
  const resultado: Declaracion[] = [];
  for (const nodo of fuente.statements) {
    const esClase = ts.isClassDeclaration(nodo);
    if ((!esClase && !ts.isInterfaceDeclaration(nodo)) || !esExportada(nodo) || !nodo.name) continue;
    resultado.push({
      archivo: relative(RAIZ, ruta),
      linea: fuente.getLineAndCharacterOfPosition(nodo.getStart(fuente)).line + 1,
      tipo: esClase ? 'clase' : 'interfaz',
      nombre: nodo.name.text,
      documentada: tieneJsDoc(nodo, texto),
    });
  }
  return resultado;
}

function main(): void {
  const carpeta = process.argv[2] ?? CARPETA_PREDETERMINADA;
  const todas = listarArchivos(join(RAIZ, carpeta)).flatMap(declaracionesDe);
  const faltan = todas.filter((d) => !d.documentada);
  const contar = (tipo: Declaracion['tipo']) => {
    const delTipo = todas.filter((d) => d.tipo === tipo);
    return `${delTipo.length - delTipo.filter((d) => !d.documentada).length}/${delTipo.length}`;
  };
  console.log(`Carpeta: ${carpeta}`);
  console.log(`Clases exportadas con JSDoc: ${contar('clase')}`);
  console.log(`Interfaces exportadas con JSDoc: ${contar('interfaz')}`);
  console.log(`Sin JSDoc: ${faltan.length}`);
  for (const d of faltan) console.log(`- ${d.tipo} ${d.nombre} (${d.archivo}:${d.linea})`);
}

main();
