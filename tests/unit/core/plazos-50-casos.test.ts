import { CalculadoraPlazos } from '../../../src/core/CalculadoraPlazos';
import { FechaCivil } from '../../../src/core/FechaCivil';
import { FestivosColombia } from '../../../src/core/FestivosColombia';
import { ParametrosPlazos, type ParametrosJSON, type TipoPlazo } from '../../../src/core/ParametrosPlazos';
import parametrosJSON from '../../../data/normativa/parametros.json';
import fixture from '../../fixtures/plazos-50-casos.json';

/**
 * Compara CalculadoraPlazos con las fechas límite de un oráculo independiente
 * (date-holidays + contador propio). El archivo lo genera scripts/generar-casos-plazos.ts;
 * método y resultado en docs/evaluacion/plazos-50-casos.md.
 */

interface CasoPlazo {
  id: string;
  tipo: TipoPlazo;
  categoria: string;
  descripcion: string;
  entrada: { fechaComparendo?: string; fechaRecibo?: string };
  diasHabiles: number;
  fechaLimiteEsperada: string;
  festivosSaltados: { fecha: string; nombre: string }[];
}

const TOTAL_CASOS = 50;
const CASOS_POR_TIPO = 25;

const casos = fixture.casos as CasoPlazo[];
// Los parámetros reales de la app, no el fixture de 5 y 11 de las otras pruebas.
const parametros = ParametrosPlazos.desdeJSON(parametrosJSON as unknown as ParametrosJSON);
const calculadora = new CalculadoraPlazos(new FestivosColombia(), parametros);

function fechaBase(caso: CasoPlazo): FechaCivil {
  const iso = caso.tipo === 'via' ? caso.entrada.fechaComparendo : caso.entrada.fechaRecibo;
  if (!iso) throw new Error(`El caso ${caso.id} no trae la fecha de entrada de su tipo`);
  return FechaCivil.desdeISO(iso);
}

describe('motor de plazos contra 50 casos del oráculo', () => {
  it('el archivo trae 50 casos: 25 en vía y 25 por fotodetección, con ids únicos', () => {
    expect(casos).toHaveLength(TOTAL_CASOS);
    expect(casos.filter((c) => c.tipo === 'via')).toHaveLength(CASOS_POR_TIPO);
    expect(casos.filter((c) => c.tipo === 'fotodeteccion')).toHaveLength(CASOS_POR_TIPO);
    expect(new Set(casos.map((c) => c.id)).size).toBe(TOTAL_CASOS);
  });

  it('cubre eventos en viernes, sábado y domingo, Semana Santa 2027, fin de año y Reyes', () => {
    const dias = new Set(casos.map((c) => fechaBase(c).diaSemana()));
    expect([...dias]).toEqual(expect.arrayContaining([5, 6, 0]));
    const saltados = new Set(casos.flatMap((c) => c.festivosSaltados.map((f) => f.fecha)));
    // Jueves y Viernes Santo 2027, Navidad 2026, Año Nuevo 2027 y Reyes trasladado (2026, 2027 y 2028).
    for (const festivo of ['2027-03-25', '2027-03-26', '2026-12-25', '2027-01-01', '2026-01-12', '2027-01-11', '2028-01-10']) {
      expect(saltados).toContain(festivo);
    }
  });

  it('los días hábiles del oráculo son los de data/normativa/parametros.json', () => {
    for (const caso of casos) expect(caso.diasHabiles).toBe(parametros.obtener(caso.tipo).diasHabiles);
  });

  test.each(casos.map((c) => [c.id, c.descripcion, c] as const))('%s %s', (_id, _descripcion, caso) => {
    const resultado = calculadora.calcular({ tipo: caso.tipo, fechaBase: fechaBase(caso) });
    expect(resultado.fechaLimite.aISO()).toBe(caso.fechaLimiteEsperada);
    expect(resultado.festivosOmitidos.map((f) => f.fecha.aISO())).toEqual(caso.festivosSaltados.map((f) => f.fecha));
    expect(resultado.diasEnRevision).toEqual([]);
  });
});
