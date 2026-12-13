import type { Caso, DatosConductor } from '../../core/Caso';
import type { CampoSolicitud } from '../../core/GeneradorSolicitud';

/** Campos que se llenan en la pantalla de la solicitud. Los del comparendo se llenan en su propia pantalla. */
export type CampoEditable = 'nombre' | 'cedula' | 'celular' | 'direccion' | 'ciudad' | 'correo' | 'organismo' | 'hechos';

export type ValoresFormulario = Record<CampoEditable, string>;

export const CAMPOS_EDITABLES: readonly CampoEditable[] = [
  'nombre',
  'cedula',
  'celular',
  'direccion',
  'ciudad',
  'correo',
  'organismo',
  'hechos',
];

/** Etiqueta visible de cada campo. La usan el formulario y los botones "Ir a ..." (CA-13.2). */
export const ETIQUETA_CAMPO: Readonly<Record<CampoSolicitud, string>> = {
  nombre: 'Tu nombre completo',
  cedula: 'Tu cédula',
  celular: 'Tu celular',
  direccion: 'Tu dirección para recibir notificaciones',
  ciudad: 'Tu ciudad',
  correo: 'Tu correo (opcional)',
  numeroComparendo: 'Número del comparendo',
  fechaComparendo: 'Fecha del comparendo',
  codigoInfraccion: 'Código de la infracción',
  fechaNotificacion: 'Fecha en que recibiste la notificación',
  organismo: 'Organismo de tránsito',
  hechos: 'Lo que pasó (los hechos)',
};

const CAMPOS_DEL_COMPARENDO: ReadonlySet<CampoSolicitud> = new Set([
  'numeroComparendo',
  'fechaComparendo',
  'codigoInfraccion',
  'fechaNotificacion',
]);

/** Los datos del comparendo se corrigen en la pantalla del comparendo, no aquí. */
export function esCampoDelComparendo(campo: CampoSolicitud): boolean {
  return CAMPOS_DEL_COMPARENDO.has(campo);
}

export function testIdCampo(campo: CampoSolicitud): string {
  return `campo-${campo}`;
}

const CAMPOS_PERSONALES = ['cedula', 'direccion', 'ciudad', 'correo'] as const;

/**
 * Valores con los que abre el formulario: primero lo guardado en el caso; si
 * falta, el nombre y el celular del perfil, y la cédula, la dirección, la
 * ciudad y el correo del último caso donde el conductor ya los escribió.
 */
export function valoresIniciales(
  caso: Caso,
  perfil: { nombre: string; celular: string } | null,
  anterior: DatosConductor | null,
): ValoresFormulario {
  const c = caso.conductor;
  const valores: ValoresFormulario = {
    nombre: c.nombre ?? perfil?.nombre ?? '',
    cedula: '',
    celular: c.celular ?? perfil?.celular ?? '',
    direccion: '',
    ciudad: '',
    correo: '',
    organismo: caso.comparendo?.organismo ?? '',
    hechos: caso.hechos ?? '',
  };
  for (const campo of CAMPOS_PERSONALES) valores[campo] = c[campo] ?? anterior?.[campo] ?? '';
  return valores;
}

/** Caso con lo escrito en el formulario. El organismo solo se guarda si ya hay comparendo. */
export function aplicarFormulario(caso: Caso, v: ValoresFormulario): Caso {
  let actualizado = caso
    .conConductor({
      nombre: v.nombre,
      cedula: v.cedula,
      celular: v.celular,
      direccion: v.direccion,
      ciudad: v.ciudad,
      correo: v.correo,
    })
    .conHechos(v.hechos);
  if (actualizado.comparendo) {
    actualizado = actualizado.conComparendo(actualizado.comparendo.con({ organismo: v.organismo }));
  }
  return actualizado;
}
