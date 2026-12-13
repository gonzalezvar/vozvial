import { Caso } from '../../../src/core/Caso';
import { Comparendo } from '../../../src/core/Comparendo';
import { FechaCivil } from '../../../src/core/FechaCivil';
import {
  aplicarFormulario,
  CAMPOS_EDITABLES,
  esCampoDelComparendo,
  testIdCampo,
  valoresIniciales,
} from '../../../src/ui/solicitud/formularioSolicitud';

const conComparendo = (): Caso =>
  Caso.crear({
    id: 'c1',
    creadoEn: '2026-11-13T20:40:00Z',
    ubicacion: null,
    motivoSinUbicacion: 'denegada',
    comparendo: Comparendo.crear({ numero: '123456', fecha: FechaCivil.desdeISO('2026-11-13'), codigoInfraccion: 'C02', tipo: 'via' }),
  });

describe('formularioSolicitud', () => {
  it('abre con el perfil y con los datos personales del último caso que los tenga', () => {
    const valores = valoresIniciales(
      conComparendo(),
      { nombre: 'Rosa Elena Prueba', celular: '3001234567' },
      { cedula: '1012345678', direccion: 'Calle 1', ciudad: 'Bogotá' },
    );
    expect(valores).toEqual({
      nombre: 'Rosa Elena Prueba',
      cedula: '1012345678',
      celular: '3001234567',
      direccion: 'Calle 1',
      ciudad: 'Bogotá',
      correo: '',
      organismo: '',
      hechos: '',
    });
  });

  it('lo guardado en el caso gana sobre el perfil y los otros casos', () => {
    const caso = conComparendo().conConductor({ nombre: 'Otro Nombre', cedula: '999' }).conHechos('Hechos guardados.');
    const valores = valoresIniciales(caso, { nombre: 'Rosa', celular: '3001234567' }, { cedula: '111' });
    expect(valores.nombre).toBe('Otro Nombre');
    expect(valores.cedula).toBe('999');
    expect(valores.hechos).toBe('Hechos guardados.');
  });

  it('aplica el formulario al caso: datos del conductor, hechos y organismo del comparendo', () => {
    const valores = Object.fromEntries(CAMPOS_EDITABLES.map((c) => [c, ''])) as Record<(typeof CAMPOS_EDITABLES)[number], string>;
    const caso = aplicarFormulario(conComparendo(), {
      ...valores,
      cedula: '1012345678',
      direccion: 'Calle 1',
      organismo: 'Secretaría de Movilidad',
      hechos: 'Lo que pasó.',
    });
    expect(caso.conductor).toEqual({ cedula: '1012345678', direccion: 'Calle 1' });
    expect(caso.comparendo?.organismo).toBe('Secretaría de Movilidad');
    expect(caso.hechos).toBe('Lo que pasó.');
  });

  it('sin comparendo no intenta guardar el organismo', () => {
    const sinComparendo = Caso.crear({ id: 'c2', creadoEn: '2026-11-13T20:40:00Z', ubicacion: null, motivoSinUbicacion: 'denegada' });
    const valores = valoresIniciales(sinComparendo, null, null);
    expect(aplicarFormulario(sinComparendo, { ...valores, organismo: 'X' }).comparendo).toBeNull();
  });

  it('distingue los campos que se corrigen en la pantalla del comparendo', () => {
    expect(esCampoDelComparendo('numeroComparendo')).toBe(true);
    expect(esCampoDelComparendo('cedula')).toBe(false);
    expect(testIdCampo('cedula')).toBe('campo-cedula');
  });
});
