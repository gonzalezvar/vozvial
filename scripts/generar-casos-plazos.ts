/**
 * Genera tests/fixtures/plazos-50-casos.json: 50 casos de plazo (25 en vía y 25 por
 * fotodetección) con la fecha límite que calcula un oráculo independiente del código de la app.
 *
 * El oráculo NO importa nada de src/core. Usa:
 * - los festivos públicos de Colombia de la librería date-holidays (país CO, solo tipo "public");
 * - un contador de días hábiles escrito aquí (sin sábados, domingos ni festivos);
 * - el número de días y el punto de partida de data/normativa/parametros.json
 *   (dias_habiles_via y dias_habiles_fotodeteccion, con su sustento).
 *
 * Regla de conteo (parametros.json): el día hábil 1 es el día hábil siguiente a la fecha base.
 * En vía la fecha base es la del comparendo (punto_partida dia_siguiente_evento); en
 * fotodetección es la fecha de recibo del comparendo (dia_siguiente_notificacion).
 *
 * Uso: npx tsx scripts/generar-casos-plazos.ts
 * Método y resultado: docs/evaluacion/plazos-50-casos.md
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import Holidays from 'date-holidays';

const RAIZ = path.resolve(__dirname, '..');
const RUTA_PARAMETROS = path.join(RAIZ, 'data', 'normativa', 'parametros.json');
const RUTA_SALIDA = path.join(RAIZ, 'tests', 'fixtures', 'plazos-50-casos.json');
const RUTA_PAQUETE_ORACULO = path.join(RAIZ, 'node_modules', 'date-holidays', 'package.json');

const PAIS = 'CO';
const TIPO_FESTIVO_PUBLICO = 'public';
const CASOS_POR_TIPO = 25;
const MS_POR_DIA = 86_400_000;
const DOMINGO = 0;
const SABADO = 6;
const LARGO_FECHA_ISO = 10;
/** Tope de seguridad del contador: ningún plazo de 11 días hábiles necesita más de un mes calendario. */
const MAX_DIAS_CALENDARIO = 60;

const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

/**
 * Días que la Ley 2578 de 2026 podría volver festivos (9 de julio y su lunes siguiente).
 * La app los deja "en revisión" y date-holidays ya los trae como festivo: para no decidir
 * esa duda jurídica en el oráculo, ningún caso puede tener estos días dentro de su plazo.
 */
const DIAS_SIN_DECIDIR = ['2026-07-09', '2026-07-13', '2027-07-09', '2027-07-12', '2028-07-09', '2028-07-10'] as const;

type TipoCaso = 'via' | 'fotodeteccion';

type Categoria =
  | 'viernes'
  | 'sabado'
  | 'domingo'
  | 'vispera_puente'
  | 'evento_en_festivo'
  | 'semana_santa_2027'
  | 'fin_de_anio'
  | 'reyes_trasladado';

interface DefinicionCaso {
  tipo: TipoCaso;
  categoria: Categoria;
  fechaBase: string;
  nota: string;
}

interface ParametroCrudo {
  id: string;
  valor: number;
  unidad: string;
  punto_partida?: string;
  sustento: string[];
  verificado: boolean;
}

interface ParametroUsado {
  id: string;
  diasHabiles: number;
  puntoPartida: string;
  sustento: string[];
}

class ErrorOraculo extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorOraculo';
  }
}

const ID_PARAMETRO: Readonly<Record<TipoCaso, string>> = {
  via: 'dias_habiles_via',
  fotodeteccion: 'dias_habiles_fotodeteccion',
};

const PREFIJO_ID: Readonly<Record<TipoCaso, string>> = { via: 'V', fotodeteccion: 'F' };

const SIGNIFICADO_FECHA_BASE: Readonly<Record<TipoCaso, string>> = {
  via: 'fecha del comparendo entregado en la vía',
  fotodeteccion: 'fecha de recibo del comparendo de fotodetección',
};

/** Día de la semana que exige cada categoría ligada a un día (null: cualquiera). */
const DIA_DE_CATEGORIA: Readonly<Partial<Record<Categoria, number>>> = {
  viernes: 5,
  sabado: SABADO,
  domingo: DOMINGO,
};

// Fechas elegidas a mano; la fecha límite la calcula el oráculo, nunca se escribe aquí.
const DEFINICIONES: readonly DefinicionCaso[] = [
  // Vía
  { tipo: 'via', categoria: 'viernes', fechaBase: '2026-11-06', nota: 'semana sin festivos' },
  { tipo: 'via', categoria: 'sabado', fechaBase: '2026-11-07', nota: 'evento en fin de semana' },
  { tipo: 'via', categoria: 'domingo', fechaBase: '2026-11-08', nota: 'evento en fin de semana' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2026-11-13', nota: 'víspera del puente de Independencia de Cartagena (lunes 16 nov)' },
  { tipo: 'via', categoria: 'sabado', fechaBase: '2026-11-14', nota: 'sábado del puente de Independencia de Cartagena' },
  { tipo: 'via', categoria: 'domingo', fechaBase: '2026-11-15', nota: 'domingo del puente de Independencia de Cartagena' },
  { tipo: 'via', categoria: 'evento_en_festivo', fechaBase: '2026-11-16', nota: 'evento el lunes festivo de Independencia de Cartagena' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2026-10-09', nota: 'víspera del puente del Día de la Raza (lunes 12 oct)' },
  { tipo: 'via', categoria: 'viernes', fechaBase: '2026-12-04', nota: 'el plazo cruza la Inmaculada Concepción (martes 8 dic)' },
  { tipo: 'via', categoria: 'evento_en_festivo', fechaBase: '2026-12-08', nota: 'evento el día de la Inmaculada Concepción' },
  { tipo: 'via', categoria: 'fin_de_anio', fechaBase: '2026-12-18', nota: 'el plazo cruza Navidad 2026' },
  { tipo: 'via', categoria: 'fin_de_anio', fechaBase: '2026-12-24', nota: 'víspera de Navidad 2026' },
  { tipo: 'via', categoria: 'fin_de_anio', fechaBase: '2026-12-31', nota: 'víspera de Año Nuevo 2027' },
  { tipo: 'via', categoria: 'sabado', fechaBase: '2027-01-02', nota: 'primer sábado de 2027; el plazo llega al puente de Reyes' },
  { tipo: 'via', categoria: 'reyes_trasladado', fechaBase: '2027-01-06', nota: '6 de enero de 2027: Reyes se pasa al lunes 11, así que este miércoles es hábil' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2027-01-08', nota: 'víspera del puente de Reyes (lunes 11 ene 2027)' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2027-03-19', nota: '19 de marzo de 2027: San José se pasa al lunes 22; víspera del puente' },
  { tipo: 'via', categoria: 'semana_santa_2027', fechaBase: '2027-03-20', nota: 'sábado antes de Semana Santa 2027; el plazo cruza San José, Jueves y Viernes Santo' },
  { tipo: 'via', categoria: 'semana_santa_2027', fechaBase: '2027-03-24', nota: 'miércoles santo, víspera de Jueves Santo 2027' },
  { tipo: 'via', categoria: 'semana_santa_2027', fechaBase: '2027-03-25', nota: 'evento el Jueves Santo 2027' },
  { tipo: 'via', categoria: 'semana_santa_2027', fechaBase: '2027-03-26', nota: 'evento el Viernes Santo 2027' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2027-05-07', nota: 'víspera del puente de la Ascensión (lunes 10 may 2027)' },
  { tipo: 'via', categoria: 'vispera_puente', fechaBase: '2027-05-28', nota: 'víspera del puente de Corpus Christi (lunes 31 may 2027)' },
  { tipo: 'via', categoria: 'fin_de_anio', fechaBase: '2027-12-24', nota: 'víspera de Navidad 2027 (sábado 25 dic)' },
  { tipo: 'via', categoria: 'fin_de_anio', fechaBase: '2027-12-31', nota: 'víspera de Año Nuevo 2028 (sábado 1 ene)' },
  // Fotodetección: la fecha base es el recibo del comparendo.
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2026-11-13', nota: 'recibo en la víspera del puente de Independencia de Cartagena (CA-11.2)' },
  { tipo: 'fotodeteccion', categoria: 'sabado', fechaBase: '2026-11-14', nota: 'recibo en sábado de puente' },
  { tipo: 'fotodeteccion', categoria: 'domingo', fechaBase: '2026-11-15', nota: 'recibo en domingo de puente' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2026-10-30', nota: 'víspera del puente de Todos los Santos (lunes 2 nov); el plazo cruza también el 16 nov' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2026-10-09', nota: 'víspera del puente del Día de la Raza (lunes 12 oct)' },
  { tipo: 'fotodeteccion', categoria: 'viernes', fechaBase: '2026-12-04', nota: 'el plazo cruza la Inmaculada Concepción' },
  { tipo: 'fotodeteccion', categoria: 'fin_de_anio', fechaBase: '2026-12-18', nota: 'el plazo cruza Navidad y Año Nuevo' },
  { tipo: 'fotodeteccion', categoria: 'sabado', fechaBase: '2026-12-19', nota: 'recibo en sábado antes de Navidad' },
  { tipo: 'fotodeteccion', categoria: 'domingo', fechaBase: '2026-12-20', nota: 'recibo en domingo antes de Navidad' },
  { tipo: 'fotodeteccion', categoria: 'fin_de_anio', fechaBase: '2026-12-24', nota: 'recibo en la víspera de Navidad; el plazo llega al puente de Reyes' },
  { tipo: 'fotodeteccion', categoria: 'fin_de_anio', fechaBase: '2026-12-31', nota: 'recibo en la víspera de Año Nuevo; el plazo cruza Año Nuevo y Reyes (lunes 11 ene)' },
  { tipo: 'fotodeteccion', categoria: 'reyes_trasladado', fechaBase: '2027-01-08', nota: 'víspera del puente de Reyes 2027' },
  { tipo: 'fotodeteccion', categoria: 'reyes_trasladado', fechaBase: '2026-01-09', nota: 'víspera del puente de Reyes 2026 (lunes 12 ene); el plazo no llega a San José' },
  { tipo: 'fotodeteccion', categoria: 'semana_santa_2027', fechaBase: '2027-03-12', nota: 'el plazo cruza San José (lunes 22 mar), Jueves y Viernes Santo 2027' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2027-03-19', nota: 'víspera del puente de San José 2027, antes de Semana Santa' },
  { tipo: 'fotodeteccion', categoria: 'semana_santa_2027', fechaBase: '2027-03-24', nota: 'recibo el miércoles santo 2027' },
  { tipo: 'fotodeteccion', categoria: 'semana_santa_2027', fechaBase: '2027-03-25', nota: 'recibo el Jueves Santo 2027' },
  { tipo: 'fotodeteccion', categoria: 'sabado', fechaBase: '2027-03-27', nota: 'recibo el sábado santo 2027' },
  { tipo: 'fotodeteccion', categoria: 'domingo', fechaBase: '2027-03-28', nota: 'recibo el domingo de Pascua 2027' },
  { tipo: 'fotodeteccion', categoria: 'viernes', fechaBase: '2027-04-30', nota: 'el 1 de mayo cae sábado y el plazo cruza la Ascensión (lunes 10 may)' },
  { tipo: 'fotodeteccion', categoria: 'viernes', fechaBase: '2027-06-04', nota: '4 de junio de 2027: Sagrado Corazón se pasa al lunes 7' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2027-08-13', nota: 'víspera del puente de la Asunción (15 ago cae domingo, pasa al lunes 16)' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2027-10-15', nota: 'víspera del puente del Día de la Raza (lunes 18 oct 2027)' },
  { tipo: 'fotodeteccion', categoria: 'vispera_puente', fechaBase: '2027-11-12', nota: 'víspera del puente de Independencia de Cartagena (lunes 15 nov 2027)' },
  { tipo: 'fotodeteccion', categoria: 'fin_de_anio', fechaBase: '2027-12-24', nota: 'el plazo cruza Año Nuevo 2028 (sábado) y Reyes 2028 (lunes 10 ene)' },
];

// --- Aritmética de fechas propia del oráculo (UTC, sin husos horarios) ---

function aMilisegundos(iso: string): number {
  const [anio, mes, dia] = iso.split('-').map(Number);
  if (anio === undefined || mes === undefined || dia === undefined) throw new ErrorOraculo(`Fecha inválida: ${iso}`);
  const ms = Date.UTC(anio, mes - 1, dia);
  if (new Date(ms).toISOString().slice(0, LARGO_FECHA_ISO) !== iso) throw new ErrorOraculo(`Fecha inexistente: ${iso}`);
  return ms;
}

function sumarDias(iso: string, dias: number): string {
  return new Date(aMilisegundos(iso) + dias * MS_POR_DIA).toISOString().slice(0, LARGO_FECHA_ISO);
}

function diaSemana(iso: string): number {
  return new Date(aMilisegundos(iso)).getUTCDay();
}

function esFinDeSemana(iso: string): boolean {
  const dia = diaSemana(iso);
  return dia === SABADO || dia === DOMINGO;
}

/** Festivos públicos de date-holidays, por año. Descarta "observance" y demás tipos. */
class CalendarioOraculo {
  private readonly porAnio = new Map<number, Map<string, string>>();

  constructor(private readonly fuente: Holidays) {}

  festivosDelAnio(anio: number): Map<string, string> {
    let festivos = this.porAnio.get(anio);
    if (!festivos) {
      festivos = new Map();
      for (const h of this.fuente.getHolidays(anio, 'es')) {
        if (h.type !== TIPO_FESTIVO_PUBLICO) continue;
        festivos.set(h.date.slice(0, LARGO_FECHA_ISO), h.name);
      }
      this.porAnio.set(anio, festivos);
    }
    return festivos;
  }

  nombreFestivo(iso: string): string | null {
    return this.festivosDelAnio(Number(iso.slice(0, 4))).get(iso) ?? null;
  }
}

interface ResultadoOraculo {
  fechaLimite: string;
  festivosSaltados: { fecha: string; nombre: string }[];
}

/** Cuenta días hábiles desde el día siguiente a la fecha base. */
class ContadorDiasHabiles {
  constructor(private readonly calendario: CalendarioOraculo) {}

  fechaLimite(fechaBase: string, diasHabiles: number): ResultadoOraculo {
    const festivosSaltados: { fecha: string; nombre: string }[] = [];
    let cursor = fechaBase;
    let contados = 0;
    for (let paso = 1; contados < diasHabiles; paso++) {
      if (paso > MAX_DIAS_CALENDARIO) throw new ErrorOraculo(`El conteo desde ${fechaBase} no terminó`);
      cursor = sumarDias(fechaBase, paso);
      if (esFinDeSemana(cursor)) continue;
      const festivo = this.calendario.nombreFestivo(cursor);
      if (festivo) {
        festivosSaltados.push({ fecha: cursor, nombre: festivo });
        continue;
      }
      contados++;
    }
    return { fechaLimite: cursor, festivosSaltados };
  }
}

function leerParametros(): Record<TipoCaso, ParametroUsado> {
  const json = JSON.parse(readFileSync(RUTA_PARAMETROS, 'utf8')) as { parametros: ParametroCrudo[] };
  const leer = (tipo: TipoCaso): ParametroUsado => {
    const crudo = json.parametros.find((p) => p.id === ID_PARAMETRO[tipo]);
    if (!crudo || crudo.verificado !== true || crudo.unidad !== 'dias_habiles' || !crudo.punto_partida) {
      throw new ErrorOraculo(`El parámetro ${ID_PARAMETRO[tipo]} no está verificado o no está en días hábiles`);
    }
    return { id: crudo.id, diasHabiles: crudo.valor, puntoPartida: crudo.punto_partida, sustento: crudo.sustento };
  };
  return { via: leer('via'), fotodeteccion: leer('fotodeteccion') };
}

function validarDefiniciones(): void {
  for (const tipo of ['via', 'fotodeteccion'] as const) {
    const cantidad = DEFINICIONES.filter((d) => d.tipo === tipo).length;
    if (cantidad !== CASOS_POR_TIPO) throw new ErrorOraculo(`Se esperaban ${CASOS_POR_TIPO} casos de ${tipo} y hay ${cantidad}`);
  }
  const claves = new Set(DEFINICIONES.map((d) => `${d.tipo}:${d.fechaBase}`));
  if (claves.size !== DEFINICIONES.length) throw new ErrorOraculo('Hay casos repetidos (mismo tipo y fecha base)');
  for (const d of DEFINICIONES) {
    const esperado = DIA_DE_CATEGORIA[d.categoria];
    if (esperado !== undefined && diaSemana(d.fechaBase) !== esperado) {
      throw new ErrorOraculo(`${d.fechaBase} no es ${d.categoria}`);
    }
  }
}

/** Ningún plazo puede tocar un día cuya condición de festivo está sin decidir (Ley 2578 de 2026). */
function validarSinDiasDudosos(fechaBase: string, fechaLimite: string): void {
  for (const dudoso of DIAS_SIN_DECIDIR) {
    if (dudoso > fechaBase && dudoso <= fechaLimite) {
      throw new ErrorOraculo(`El plazo ${fechaBase} -> ${fechaLimite} incluye ${dudoso}, que está en revisión jurídica`);
    }
  }
}

function construirCasos(parametros: Record<TipoCaso, ParametroUsado>, contador: ContadorDiasHabiles) {
  const contadores: Record<TipoCaso, number> = { via: 0, fotodeteccion: 0 };
  return DEFINICIONES.map((d) => {
    contadores[d.tipo] += 1;
    const parametro = parametros[d.tipo];
    const { fechaLimite, festivosSaltados } = contador.fechaLimite(d.fechaBase, parametro.diasHabiles);
    validarSinDiasDudosos(d.fechaBase, fechaLimite);
    const entrada = d.tipo === 'via' ? { fechaComparendo: d.fechaBase } : { fechaRecibo: d.fechaBase };
    return {
      id: `${PREFIJO_ID[d.tipo]}${String(contadores[d.tipo]).padStart(2, '0')}`,
      tipo: d.tipo,
      categoria: d.categoria,
      descripcion: `${NOMBRES_DIA[diaSemana(d.fechaBase)]} ${d.fechaBase}: ${d.nota}`,
      entrada,
      significadoFechaBase: SIGNIFICADO_FECHA_BASE[d.tipo],
      diasHabiles: parametro.diasHabiles,
      fechaLimiteEsperada: fechaLimite,
      diaSemanaLimite: NOMBRES_DIA[diaSemana(fechaLimite)],
      festivosSaltados,
    };
  });
}

function principal(): void {
  validarDefiniciones();
  const parametros = leerParametros();
  const calendario = new CalendarioOraculo(new Holidays(PAIS));
  const casos = construirCasos(parametros, new ContadorDiasHabiles(calendario));
  const anioDe = (iso: string) => Number(iso.slice(0, 4));
  const anios = [...new Set(DEFINICIONES.map((d) => anioDe(d.fechaBase)).concat(casos.map((c) => anioDe(c.fechaLimiteEsperada))))].sort(
    (a, b) => a - b,
  );
  const versionOraculo = (JSON.parse(readFileSync(RUTA_PAQUETE_ORACULO, 'utf8')) as { version: string }).version;

  const salida = {
    descripcion:
      'Casos de prueba del motor de plazos. Las fechas límite las calculó un oráculo independiente ' +
      '(date-holidays + contador propio), no CalculadoraPlazos. Archivo generado: no editar a mano.',
    generadoPor: 'scripts/generar-casos-plazos.ts',
    oraculo: {
      libreria: `date-holidays@${versionOraculo}`,
      pais: PAIS,
      tiposDeFestivoUsados: [TIPO_FESTIVO_PUBLICO],
      regla:
        'El día hábil 1 es el día hábil siguiente a la fecha base. Se saltan sábados, domingos y festivos públicos.',
      diasExcluidosDeLosPlazos: DIAS_SIN_DECIDIR,
      motivoExclusion:
        'Ley 2578 de 2026 (9 de julio): la app lo deja en revisión jurídica; ningún caso cruza esas fechas.',
    },
    parametros: { fuente: 'data/normativa/parametros.json', ...parametros },
    festivosDelOraculo: Object.fromEntries(
      anios.map((a) => [a, [...calendario.festivosDelAnio(a).entries()].map(([fecha, nombre]) => ({ fecha, nombre }))]),
    ),
    casos,
  };
  mkdirSync(path.dirname(RUTA_SALIDA), { recursive: true });
  writeFileSync(RUTA_SALIDA, `${JSON.stringify(salida, null, 2)}\n`, 'utf8');
  console.log(`Escritos ${casos.length} casos en ${path.relative(RAIZ, RUTA_SALIDA)}`);
}

principal();
