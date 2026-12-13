import { View } from 'react-native';

import type { ContenidoSolicitud } from '../../core/GeneradorSolicitud';
import { useTema } from '../estadoAjustes';
import { Tarjeta } from '../Tarjeta';
import { Texto } from '../Texto';

interface PropsTextoSolicitud {
  contenido: ContenidoSolicitud;
  testID?: string;
}

/**
 * El mismo texto que lleva el PDF, en letra de la app. Sirve para leerlo con
 * "Escuchar" o con lector de pantalla, y como vista previa en celulares que no
 * muestran PDF dentro de la página.
 */
export function TextoSolicitud({ contenido, testID }: PropsTextoSolicitud) {
  const { espacio } = useTema();
  return (
    <Tarjeta titulo="Texto de tu solicitud" nivelTitulo={3} testID={testID}>
      <View style={{ gap: espacio.s }}>
        <Texto>{contenido.lugarYFecha}</Texto>
        {contenido.destinatario.map((linea) => (
          <Texto key={linea}>{linea}</Texto>
        ))}
        <Texto negrita>Asunto: {contenido.titulo}</Texto>
        {contenido.secciones.map((seccion) => (
          <View key={seccion.titulo} style={{ gap: espacio.s, marginTop: espacio.s }}>
            <Texto negrita>{seccion.titulo}</Texto>
            {seccion.parrafos.map((parrafo, i) => (
              <Texto key={`p-${i}`}>{parrafo}</Texto>
            ))}
            {seccion.lista && seccion.lista.length > 0 ? (
              <View accessibilityRole="list" style={{ gap: espacio.s }}>
                {seccion.lista.map((elemento, i) => (
                  <View key={`l-${i}`} accessibilityRole="listitem">
                    <Texto>
                      {i + 1}. {elemento}
                    </Texto>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ))}
        <Texto style={{ marginTop: espacio.m }}>Atentamente,</Texto>
        <Texto>{contenido.firma.nombre}</Texto>
        <Texto>C.C. {contenido.firma.cedula}</Texto>
        <Texto negrita>{contenido.aviso}</Texto>
      </View>
    </Tarjeta>
  );
}
