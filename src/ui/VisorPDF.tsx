import { createElement } from 'react';
import { Platform } from 'react-native';

import { useTema } from './estadoAjustes';

/** Alto del visor: muestra casi una página carta completa en un celular. */
const ALTO_VISOR_PX = 560;
const GROSOR_BORDE_PX = 2;

interface PropsVisorPDF {
  /** Dirección blob: del PDF. */
  url: string;
  /** Nombre accesible del marco, por ejemplo "Vista previa de tu solicitud en PDF". */
  titulo: string;
  testID?: string;
}

/** Muestra un PDF dentro de la página con un iframe (solo web). En otras plataformas no dibuja nada. */
export function VisorPDF({ url, titulo, testID }: PropsVisorPDF) {
  const { colores, radio } = useTema();
  if (Platform.OS !== 'web') return null;
  return createElement('iframe', {
    src: url,
    title: titulo,
    'aria-label': titulo,
    'data-testid': testID,
    style: {
      width: '100%',
      height: ALTO_VISOR_PX,
      border: `${GROSOR_BORDE_PX}px solid ${colores.borde}`,
      borderRadius: radio.m,
      backgroundColor: colores.superficie,
    },
  });
}
