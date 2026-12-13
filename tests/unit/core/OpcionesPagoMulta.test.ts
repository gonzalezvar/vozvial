import parametrosReales from '../../../data/normativa/parametros.json';
import { BaseNormativa, type EntradaNormativaJSON } from '../../../src/core/BaseNormativa';
import { obtenerBaseNormativa } from '../../../src/core/cargarDatos';
import { ErrorOpcionesPago, OpcionesPagoMulta } from '../../../src/core/OpcionesPagoMulta';
import type { ParametroJSON, ParametrosJSON } from '../../../src/core/ParametrosPlazos';

const ID_ART = 'X-art136';

function entrada(id: string, verificado = true): EntradaNormativaJSON {
  return {
    id,
    norma: 'Ley de prueba',
    articulo: '136',
    titulo: 'Reducción',
    texto_literal: 'Texto literal',
    modificado_por: [],
    resumen_sencillo: 'Resumen',
    url_fuente: 'https://www.secretariasenado.gov.co/',
    fecha_consulta: '2026-11-08',
    temas: [],
    verificado,
    verificado_por: 'Equipo',
    notas: '',
  };
}

function parametro(id: string, valor: number, unidad: string, cambios: Partial<ParametroJSON> = {}): ParametroJSON {
  return { id, valor, unidad, descripcion: id, sustento: [ID_ART], verificado: true, ...cambios };
}

/** Parámetros con la misma forma que data/normativa/parametros.json. */
function parametrosPrueba(cambios: Record<string, Partial<ParametroJSON>> = {}): ParametrosJSON {
  const lista = [
    parametro('porcentaje_pago_reducido_5_dias', 50, 'porcentaje'),
    parametro('plazo_pago_reducido_50', 5, 'dias_sin_precisar', { verificado: false }),
    parametro('porcentaje_pago_reducido_20_dias', 75, 'porcentaje'),
    parametro('plazo_pago_reducido_75', 20, 'dias_sin_precisar', { verificado: false }),
    parametro('porcentaje_pago_fuera_de_plazo', 100, 'porcentaje'),
  ];
  return { parametros: lista.map((p) => ({ ...p, ...cambios[p.id] })) };
}

const base = new BaseNormativa([entrada(ID_ART)]);

describe('OpcionesPagoMulta', () => {
  it('devuelve los porcentajes verificados en orden, con su sustento y sin plazo si el plazo no está verificado', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(parametrosPrueba(), base);
    const lista = opciones.opciones();
    expect(lista.map((o) => [o.id, o.porcentaje])).toEqual([
      ['primer_plazo', 50],
      ['segundo_plazo', 75],
      ['fuera_de_plazo', 100],
    ]);
    expect(lista.every((o) => o.plazo === null)).toBe(true);
    expect(lista.map((o) => o.tienePlazo)).toEqual([true, true, false]);
    expect(opciones.hayPlazosSinVerificar()).toBe(true);
    expect(opciones.sustento()).toEqual([ID_ART]);
    expect(opciones.parametrosOmitidos()).toEqual([]);
  });

  it('omite un porcentaje sin verificar, fuera de rango o con sustento que no está en la base', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(
      parametrosPrueba({
        porcentaje_pago_reducido_5_dias: { verificado: false },
        porcentaje_pago_reducido_20_dias: { sustento: ['X-art999'] },
        porcentaje_pago_fuera_de_plazo: { valor: 120 },
      }),
      base,
    );
    expect(opciones.hayOpciones()).toBe(false);
    expect(opciones.parametrosOmitidos()).toEqual([
      'porcentaje_pago_reducido_5_dias',
      'porcentaje_pago_reducido_20_dias',
      'porcentaje_pago_fuera_de_plazo',
    ]);
  });

  it('omite un porcentaje expresado en otra unidad', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(parametrosPrueba({ porcentaje_pago_reducido_5_dias: { unidad: 'pesos' } }), base);
    expect(opciones.opciones().map((o) => o.id)).toEqual(['segundo_plazo', 'fuera_de_plazo']);
  });

  it('no usa un sustento que la base descartó por no estar verificado', () => {
    const baseSinVerificar = new BaseNormativa([entrada(ID_ART, false)]);
    expect(OpcionesPagoMulta.desdeJSON(parametrosPrueba(), baseSinVerificar).hayOpciones()).toBe(false);
  });

  it('agrega el plazo solo si su parámetro está verificado y en días hábiles o calendario', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(
      parametrosPrueba({
        plazo_pago_reducido_50: { verificado: true, unidad: 'dias_habiles' },
        plazo_pago_reducido_75: { verificado: true },
      }),
      base,
    );
    const [primero, segundo] = opciones.opciones();
    expect(primero!.plazo).toEqual({ dias: 5, unidad: 'dias_habiles' });
    expect(segundo!.plazo).toBeNull();
    expect(opciones.hayPlazosSinVerificar()).toBe(true);
  });

  it('las copias que entrega no cambian el estado interno', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(parametrosPrueba(), base);
    opciones.opciones()[0]!.sustento.push('otro');
    expect(opciones.opciones()[0]!.sustento).toEqual([ID_ART]);
  });

  it('lanza ErrorOpcionesPago si el JSON no trae la lista de parámetros', () => {
    expect(() => OpcionesPagoMulta.desdeJSON({} as ParametrosJSON, base)).toThrow(ErrorOpcionesPago);
  });

  it('con los datos reales: 50 %, 75 % y 100 % del art. 136 de la Ley 769, sin plazos porque no están verificados', () => {
    const opciones = OpcionesPagoMulta.desdeJSON(parametrosReales as unknown as ParametrosJSON, obtenerBaseNormativa());
    expect(opciones.opciones().map((o) => o.porcentaje)).toEqual([50, 75, 100]);
    expect(opciones.sustento()).toEqual(['L769-2002-art136']);
    expect(opciones.opciones().every((o) => o.plazo === null)).toBe(true);
    expect(opciones.hayPlazosSinVerificar()).toBe(true);
  });
});
