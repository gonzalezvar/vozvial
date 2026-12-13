// Mide el tamaño de funciones, métodos y archivos con la API del compilador de TypeScript.
// Lista las funciones de más de MAXIMO_LINEAS_FUNCION líneas y los archivos de más de
// MAXIMO_LINEAS_ARCHIVO líneas en src/ y app/ (o en las carpetas que se pasen como argumentos).
// Uso: npx tsx scripts/medir-funciones.ts [carpeta...]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';

const MAXIMO_LINEAS_FUNCION = 50;
const MAXIMO_LINEAS_ARCHIVO = 400;
const CARPETAS_PREDETERMINADAS = ['src', 'app'];
const EXTENSIONES = /\.(ts|tsx)$/;
const RAIZ = process.cwd();

interface MedidaFuncion {
  archivo: string;
  linea: number;
  nombre: string;
  lineas: number;
}

interface MedidaArchivo {
  archivo: string;
  lineas: number;
}

/** Recorre una carpeta y devuelve los archivos .ts/.tsx, sin declaraciones .d.ts. */
function listarArchivos(carpeta: string): string[] {
  const resultado: string[] = [];
  for (const entrada of readdirSync(carpeta)) {
    const ruta = join(carpeta, entrada);
    if (statSync(ruta).isDirectory()) resultado.push(...listarArchivos(ruta));
    else if (EXTENSIONES.test(entrada) && !entrada.endsWith('.d.ts')) resultado.push(ruta);
  }
  return resultado;
}

function esFuncion(nodo: ts.Node): nodo is ts.FunctionLikeDeclaration {
  return (
    ts.isFunctionDeclaration(nodo) ||
    ts.isMethodDeclaration(nodo) ||
    ts.isArrowFunction(nodo) ||
    ts.isFunctionExpression(nodo) ||
    ts.isConstructorDeclaration(nodo) ||
    ts.isGetAccessorDeclaration(nodo) ||
    ts.isSetAccessorDeclaration(nodo)
  );
}

/** Nombre legible: Clase.metodo, la variable que recibe la flecha o la propiedad que la guarda. */
function nombreDe(nodo: ts.FunctionLikeDeclaration, fuente: ts.SourceFile): string {
  const padre = nodo.parent;
  const clase = ts.isClassLike(padre) && padre.name ? `${padre.name.text}.` : '';
  if (ts.isConstructorDeclaration(nodo)) return `${clase}constructor`;
  if (nodo.name) return `${clase}${nodo.name.getText(fuente)}`;
  if (ts.isVariableDeclaration(padre) || ts.isPropertyAssignment(padre) || ts.isPropertyDeclaration(padre)) {
    return padre.name.getText(fuente);
  }
  if (ts.isCallExpression(padre)) return `(argumento de ${padre.expression.getText(fuente).slice(0, 40)})`;
  return '(anónima)';
}

function lineaDe(fuente: ts.SourceFile, posicion: number): number {
  return fuente.getLineAndCharacterOfPosition(posicion).line + 1;
}

/** Devuelve todas las funciones del archivo con su largo en líneas (de la firma al cierre). */
function medirFunciones(ruta: string): MedidaFuncion[] {
  const texto = readFileSync(ruta, 'utf8');
  const fuente = ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, true);
  const medidas: MedidaFuncion[] = [];
  const visitar = (nodo: ts.Node): void => {
    if (esFuncion(nodo) && nodo.body) {
      const inicio = lineaDe(fuente, nodo.getStart(fuente));
      const fin = lineaDe(fuente, nodo.getEnd());
      medidas.push({ archivo: relative(RAIZ, ruta), linea: inicio, nombre: nombreDe(nodo, fuente), lineas: fin - inicio + 1 });
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(fuente);
  return medidas;
}

function contarLineas(ruta: string): number {
  return readFileSync(ruta, 'utf8').split('\n').length;
}

function imprimirTabla(titulo: string, encabezado: string, filas: string[]): void {
  console.log(`\n${titulo}`);
  console.log(encabezado);
  console.log(encabezado.replace(/[^|]/g, '-'));
  for (const fila of filas) console.log(fila);
  if (filas.length === 0) console.log('(ninguno)');
}

function main(): void {
  const carpetas = process.argv.length > 2 ? process.argv.slice(2) : CARPETAS_PREDETERMINADAS;
  const archivos = carpetas.flatMap((c) => listarArchivos(join(RAIZ, c)));
  const funciones = archivos.flatMap(medirFunciones);
  const largas = funciones.filter((f) => f.lineas > MAXIMO_LINEAS_FUNCION).sort((a, b) => b.lineas - a.lineas);
  const archivosLargos: MedidaArchivo[] = archivos
    .map((ruta) => ({ archivo: relative(RAIZ, ruta), lineas: contarLineas(ruta) }))
    .filter((a) => a.lineas > MAXIMO_LINEAS_ARCHIVO)
    .sort((a, b) => b.lineas - a.lineas);

  console.log(`Carpetas: ${carpetas.join(', ')}`);
  console.log(`Archivos analizados: ${archivos.length}. Funciones y métodos: ${funciones.length}.`);
  imprimirTabla(
    `Funciones de más de ${MAXIMO_LINEAS_FUNCION} líneas: ${largas.length}`,
    '| líneas | función | archivo:línea |',
    largas.map((f) => `| ${f.lineas} | ${f.nombre} | ${f.archivo}:${f.linea} |`),
  );
  imprimirTabla(
    `Archivos de más de ${MAXIMO_LINEAS_ARCHIVO} líneas: ${archivosLargos.length}`,
    '| líneas | archivo |',
    archivosLargos.map((a) => `| ${a.lineas} | ${a.archivo} |`),
  );
}

main();
