import { BaseNormativa, type EntradaNormativaJSON } from '../../../src/core/BaseNormativa';
import { ConstructorIndiceVerificado, idFormulacion } from '../../../src/core/IndiceVerificado';
import { NormalizadorEspanol } from '../../../src/core/NormalizadorEspanol';

function entrada(id: string, texto: string, verificado = true): EntradaNormativaJSON {
  return {
    id,
    norma: 'Ley de prueba',
    articulo: id,
    titulo: `Título ${id}`,
    texto_literal: texto,
    modificado_por: [],
    resumen_sencillo: '',
    url_fuente: 'https://example.org/ley',
    fecha_consulta: '2026-11-08',
    temas: [],
    verificado,
    verificado_por: verificado ? 'Equipo' : '',
    notas: '',
  };
}

describe('ConstructorIndiceVerificado', () => {
  const base = new BaseNormativa([
    entrada('X-art1', 'Toda persona puede grabar al agente.\n\nEl agente debe identificarse.'),
    entrada('X-art2', 'Texto dudoso.', false),
  ]);
  const construir = () =>
    new ConstructorIndiceVerificado(base, new NormalizadorEspanol()).construir({
      preguntas: [
        {
          id: 'P1',
          pregunta: '¿Puedo grabar al agente?',
          variantes: ['¿Y si es de noche en la autopista?'],
          respuesta_sencilla: 'Sí, puedes grabar.',
          citas: ['X-art1'],
          temas: ['grabacion_agente'],
        },
        { id: 'P2', pregunta: '¿Texto dudoso?', variantes: [], respuesta_sencilla: 'Dudoso.', citas: ['X-art2'], temas: [] },
        { id: 'P1', pregunta: 'Repetida', variantes: [], respuesta_sencilla: 'Otra.', citas: ['X-art1'], temas: [] },
        { id: 'P3', pregunta: '¿Sin respuesta?', variantes: [], respuesta_sencilla: '  ', citas: ['X-art1'], temas: [] },
      ],
    });

  it('descarta preguntas sin cita verificada, sin respuesta o con id repetido', () => {
    const indice = construir();
    expect([...indice.preguntas.keys()]).toEqual(['P1']);
    expect(indice.descartadas).toEqual(['P2', 'P1', 'P3']);
  });

  it('indexa la pregunta principal y cada variante como formulaciones propias', () => {
    const indice = construir();
    expect([...indice.formulaciones.keys()]).toEqual([idFormulacion('P1', 0), idFormulacion('P1', 1)]);
    const resultados = indice.busqueda.search('noche autopista', { fields: ['texto'] });
    expect(resultados[0]?.id).toBe(idFormulacion('P1', 1));
  });

  it('parte el texto literal en párrafos y arma el corpus del IDF con párrafos y respuestas', () => {
    const indice = construir();
    expect(indice.parrafosPorEntrada.get('X-art1')).toHaveLength(2);
    // Dos párrafos de X-art1 y la respuesta de P1; X-art2 no está verificada y la base no la expone.
    expect(indice.totalDocumentos).toBe(3);
    expect(indice.vocabulario.length).toBeGreaterThan(0);
    expect([...indice.df.values()].every((d) => d >= 1 && d <= indice.totalDocumentos)).toBe(true);
  });
});
