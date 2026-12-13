// Cuenta con la API de TypeScript los elementos de programación orientada a objetos de src/:
// clases, clases abstractas, interfaces, herencia, implementaciones y encapsulamiento.
// Uso: npx tsx scripts/contar-poo.ts [carpeta]   (por defecto src)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';

const CARPETA_PREDETERMINADA = 'src';
const RAIZ = process.cwd();

interface Relacion {
  hija: string;
  padre: string;
  ubicacion: string;
}

interface Conteo {
  archivos: number;
  clases: number;
  clasesAbstractas: number;
  interfaces: number;
  herencias: Relacion[];
  herenciasInterfaz: Relacion[];
  implementaciones: Relacion[];
  privados: number;
  camposHash: number;
  protegidos: number;
  soloLectura: number;
  estaticos: number;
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

function tieneModificador(nodo: ts.Node, tipo: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(nodo) && (ts.getModifiers(nodo) ?? []).some((m) => m.kind === tipo);
}

/** Miembros de la clase, incluidos los parámetros del constructor que declaran propiedades. */
function miembrosDe(clase: ts.ClassLikeDeclaration): ts.Node[] {
  const miembros: ts.Node[] = [...clase.members];
  for (const miembro of clase.members) {
    if (!ts.isConstructorDeclaration(miembro)) continue;
    miembros.push(...miembro.parameters.filter((p) => ts.getModifiers(p)?.length));
  }
  return miembros;
}

function contarMiembros(clase: ts.ClassLikeDeclaration, conteo: Conteo): void {
  for (const miembro of miembrosDe(clase)) {
    if (tieneModificador(miembro, ts.SyntaxKind.PrivateKeyword)) conteo.privados++;
    if (tieneModificador(miembro, ts.SyntaxKind.ProtectedKeyword)) conteo.protegidos++;
    if (tieneModificador(miembro, ts.SyntaxKind.ReadonlyKeyword)) conteo.soloLectura++;
    if (tieneModificador(miembro, ts.SyntaxKind.StaticKeyword)) conteo.estaticos++;
    const nombre = (miembro as { name?: ts.Node }).name;
    if (nombre && ts.isPrivateIdentifier(nombre)) conteo.camposHash++;
  }
}

function registrarClase(clase: ts.ClassLikeDeclaration, fuente: ts.SourceFile, ubicacion: string, conteo: Conteo): void {
  conteo.clases++;
  if (tieneModificador(clase, ts.SyntaxKind.AbstractKeyword)) conteo.clasesAbstractas++;
  const nombre = clase.name?.text ?? '(anónima)';
  for (const clausula of clase.heritageClauses ?? []) {
    const destino = clausula.token === ts.SyntaxKind.ExtendsKeyword ? conteo.herencias : conteo.implementaciones;
    for (const tipo of clausula.types) destino.push({ hija: nombre, padre: tipo.expression.getText(fuente), ubicacion });
  }
  contarMiembros(clase, conteo);
}

function analizarArchivo(ruta: string, conteo: Conteo): void {
  const fuente = ts.createSourceFile(ruta, readFileSync(ruta, 'utf8'), ts.ScriptTarget.Latest, true);
  conteo.archivos++;
  const visitar = (nodo: ts.Node): void => {
    const ubicacion = `${relative(RAIZ, ruta)}:${fuente.getLineAndCharacterOfPosition(nodo.getStart(fuente)).line + 1}`;
    if (ts.isClassDeclaration(nodo) || ts.isClassExpression(nodo)) registrarClase(nodo, fuente, ubicacion, conteo);
    if (ts.isInterfaceDeclaration(nodo)) {
      conteo.interfaces++;
      for (const clausula of nodo.heritageClauses ?? []) {
        for (const tipo of clausula.types) {
          conteo.herenciasInterfaz.push({ hija: nodo.name.text, padre: tipo.expression.getText(fuente), ubicacion });
        }
      }
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(fuente);
}

function imprimirRelaciones(titulo: string, relaciones: readonly Relacion[], verbo: string): void {
  console.log(`\n${titulo} (${relaciones.length})`);
  for (const r of relaciones) console.log(`- ${r.hija} ${verbo} ${r.padre} (${r.ubicacion})`);
}

function main(): void {
  const carpeta = process.argv[2] ?? CARPETA_PREDETERMINADA;
  const conteo: Conteo = {
    archivos: 0,
    clases: 0,
    clasesAbstractas: 0,
    interfaces: 0,
    herencias: [],
    herenciasInterfaz: [],
    implementaciones: [],
    privados: 0,
    camposHash: 0,
    protegidos: 0,
    soloLectura: 0,
    estaticos: 0,
  };
  for (const ruta of listarArchivos(join(RAIZ, carpeta))) analizarArchivo(ruta, conteo);

  const errores = conteo.herencias.filter((h) => /Error$/.test(h.padre) || /^Error/.test(h.padre)).length;
  console.log(`Carpeta: ${carpeta} (${conteo.archivos} archivos .ts/.tsx)\n`);
  console.log('| Elemento | Cantidad |');
  console.log('|---|---|');
  console.log(`| Clases | ${conteo.clases} |`);
  console.log(`| Clases abstractas | ${conteo.clasesAbstractas} |`);
  console.log(`| Interfaces | ${conteo.interfaces} |`);
  console.log(`| Herencia entre clases (extends) | ${conteo.herencias.length} (${errores} de errores propios) |`);
  console.log(`| Herencia entre interfaces (extends) | ${conteo.herenciasInterfaz.length} |`);
  console.log(`| Implementaciones de interfaz (implements) | ${conteo.implementaciones.length} |`);
  console.log(`| Miembros private | ${conteo.privados} |`);
  console.log(`| Campos privados #campo | ${conteo.camposHash} |`);
  console.log(`| Miembros protected | ${conteo.protegidos} |`);
  console.log(`| Miembros readonly | ${conteo.soloLectura} |`);
  console.log(`| Miembros static | ${conteo.estaticos} |`);

  imprimirRelaciones('Herencia entre clases', conteo.herencias, 'extends');
  imprimirRelaciones('Implementaciones', conteo.implementaciones, 'implements');
  imprimirRelaciones('Herencia entre interfaces', conteo.herenciasInterfaz, 'extends');
}

main();
