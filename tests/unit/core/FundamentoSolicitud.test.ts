import { BaseNormativa, type EntradaNormativaJSON } from '../../../src/core/BaseNormativa';
import { obtenerBaseNormativa } from '../../../src/core/cargarDatos';
import {
  FundamentoSolicitud,
  ID_ART_136_LEY_769,
  ID_ART_8_LEY_1843,
  MOTIVO_NO_VERIFICADA,
} from '../../../src/core/FundamentoSolicitud';

describe('FundamentoSolicitud con la base normativa real', () => {
  const fundamento = new FundamentoSolicitud(obtenerBaseNormativa());

  it('en la vía cita solo el art. 136 de la Ley 769, con su fuente y un trozo literal', () => {
    const { normas, omitidas } = fundamento.armar('via');
    expect(omitidas).toEqual([]);
    expect(normas.map((n) => n.id)).toEqual([ID_ART_136_LEY_769]);
    const art136 = normas[0]!;
    expect(art136).toMatchObject({ norma: 'Ley 769 de 2002', articulo: '136', fechaConsulta: '2026-11-08' });
    expect(art136.urlFuente).toMatch(/^http:\/\/www\.secretariasenado\.gov\.co\//);
    // El trozo es copia exacta del texto verificado, no una paráfrasis.
    const texto = obtenerBaseNormativa().porId(ID_ART_136_LEY_769)!.textoLiteral;
    expect(art136.fragmentoLiteral).toBeDefined();
    expect(texto).toContain(art136.fragmentoLiteral!);
  });

  it('en fotodetección agrega el art. 8 de la Ley 1843, también con trozo literal', () => {
    const { normas } = fundamento.armar('fotodeteccion');
    expect(normas.map((n) => n.id)).toEqual([ID_ART_136_LEY_769, ID_ART_8_LEY_1843]);
    const texto = obtenerBaseNormativa().porId(ID_ART_8_LEY_1843)!.textoLiteral;
    expect(texto).toContain(normas[1]!.fragmentoLiteral!);
    expect(FundamentoSolicitud.idsPara('fotodeteccion')).toEqual([ID_ART_136_LEY_769, ID_ART_8_LEY_1843]);
  });
});

describe('FundamentoSolicitud con normas sin verificar', () => {
  function entrada(id: string, verificado: boolean, texto = 'Texto distinto.'): EntradaNormativaJSON {
    return {
      id,
      norma: 'Norma',
      articulo: '1',
      titulo: 'Título',
      texto_literal: texto,
      modificado_por: [],
      resumen_sencillo: '',
      url_fuente: 'https://ejemplo.test',
      fecha_consulta: '2026-11-08',
      temas: [],
      verificado,
      verificado_por: '',
      notas: '',
    };
  }

  it('no cita lo que no está verificado y lo devuelve como omitido', () => {
    const base = new BaseNormativa([entrada(ID_ART_136_LEY_769, true), entrada(ID_ART_8_LEY_1843, false)]);
    const { normas, omitidas } = new FundamentoSolicitud(base).armar('fotodeteccion');
    expect(normas.map((n) => n.id)).toEqual([ID_ART_136_LEY_769]);
    expect(omitidas).toEqual([{ id: ID_ART_8_LEY_1843, norma: 'Ley 1843 de 2017', articulo: '8', motivo: MOTIVO_NO_VERIFICADA }]);
  });

  it('si el texto verificado no contiene el trozo previsto, cita el artículo sin copiar el trozo', () => {
    const base = new BaseNormativa([entrada(ID_ART_136_LEY_769, true)]);
    expect(new FundamentoSolicitud(base).armar('via').normas[0]?.fragmentoLiteral).toBeUndefined();
  });
});
