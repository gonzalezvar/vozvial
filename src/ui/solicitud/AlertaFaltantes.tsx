import { View } from 'react-native';

import type { CampoSolicitud, Faltante } from '../../core/GeneradorSolicitud';
import { Alerta } from '../Alerta';
import { Boton } from '../Boton';
import { useTema } from '../estadoAjustes';
import { Texto } from '../Texto';
import { ETIQUETA_CAMPO } from './formularioSolicitud';

interface PropsAlertaFaltantes {
  faltantes: readonly Faltante[];
  /** Lleva al campo: lo enfoca si está en esta pantalla o abre la del comparendo. */
  irAlCampo: (campo: CampoSolicitud) => void;
}

/** CA-13.2: dice qué falta y ofrece un botón para ir a cada campo. */
export function AlertaFaltantes({ faltantes, irAlCampo }: PropsAlertaFaltantes) {
  const { espacio } = useTema();
  const titulo = faltantes.length === 1 ? 'Falta un dato' : `Faltan ${faltantes.length} datos`;
  return (
    <Alerta titulo={titulo} tono="aviso" anunciar testID="datos-faltantes">
      <Texto>Todavía no se genera la solicitud. Completa esto:</Texto>
      <View accessibilityRole="list" style={{ gap: espacio.m }}>
        {faltantes.map((f) => (
          <View key={f.campo} accessibilityRole="listitem" style={{ gap: espacio.s }} testID={`faltante-${f.campo}`}>
            <Texto negrita>{f.mensaje}</Texto>
            <Boton
              etiqueta={`Ir a: ${ETIQUETA_CAMPO[f.campo]}`}
              accessibilityRole="button"
              accessibilityLabel={`Ir a: ${ETIQUETA_CAMPO[f.campo]}`}
              variante="secundaria"
              icono="siguiente"
              onPress={() => irAlCampo(f.campo)}
              testID={`ir-a-${f.campo}`}
            />
          </View>
        ))}
      </View>
    </Alerta>
  );
}
