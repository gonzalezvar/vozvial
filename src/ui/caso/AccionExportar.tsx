import { useState } from 'react';
import { View } from 'react-native';

import type { Caso } from '../../core/Caso';
import { DescargaNavegador, ErrorDescarga } from '../../services/DescargaNavegador';
import { crearServicioExportacion } from '../../state/servicios';
import { Alerta, Boton, Texto, useTema } from '..';

type Paso =
  | { tipo: 'inicial' }
  | { tipo: 'confirmando' }
  | { tipo: 'exportando' }
  | { tipo: 'listo'; nombre: string; aviso: string | null }
  | { tipo: 'error'; mensaje: string };

/** Mensaje sencillo cuando faltan archivos o la solicitud en el ZIP. */
function avisoFaltantes(sinArchivo: number, incluyePDF: boolean): string | null {
  const partes: string[] = [];
  if (sinArchivo > 0) partes.push(sinArchivo === 1 ? 'Un archivo no estaba en este celular.' : `${sinArchivo} archivos no estaban en este celular.`);
  if (!incluyePDF) partes.push('No lleva la solicitud de audiencia en PDF.');
  return partes.length > 0 ? `${partes.join(' ')} El archivo LEEME.txt lo explica.` : null;
}

/**
 * Boton "Exportar" del detalle del caso (CA-14.2). Antes de descargar avisa que el ZIP queda sin
 * cifrar y pide confirmar; luego descarga vozvial-caso-<numero>-<AAAA-MM-DD>.zip.
 */
export function AccionExportar({ caso }: { caso: Caso }) {
  const { espacio } = useTema();
  const [paso, setPaso] = useState<Paso>({ tipo: 'inicial' });

  const exportar = async () => {
    setPaso({ tipo: 'exportando' });
    try {
      const archivo = await crearServicioExportacion().exportar(caso);
      new DescargaNavegador().descargar(archivo.nombre, archivo.bytes, archivo.tipoMime);
      setPaso({
        tipo: 'listo',
        nombre: archivo.nombre,
        aviso: avisoFaltantes(archivo.evidenciasSinArchivo.length, archivo.incluyePDF),
      });
    } catch (error) {
      setPaso({ tipo: 'error', mensaje: error instanceof ErrorDescarga ? error.message : 'No pudimos crear el archivo. Intenta de nuevo.' });
    }
  };

  if (paso.tipo === 'confirmando' || paso.tipo === 'exportando') {
    return (
      <Alerta titulo="El archivo queda sin cifrar" tono="aviso" icono="candado" anunciar testID="aviso-exportar">
        <Texto>
          El ZIP trae tus datos, fotos y audios sin protección. Cualquiera que lo abra puede verlos. Guárdalo en un lugar
          seguro y compártelo solo con alguien de confianza.
        </Texto>
        <View style={{ gap: espacio.s }}>
          <Boton
            etiqueta="Sí, exportar"
            accessibilityRole="button"
            accessibilityLabel="Sí, exportar el caso sin cifrar"
            icono="descargar"
            cargando={paso.tipo === 'exportando'}
            onPress={() => void exportar()}
          />
          <Boton
            etiqueta="No, cancelar"
            accessibilityRole="button"
            accessibilityLabel="No, cancelar la exportación"
            variante="secundaria"
            deshabilitado={paso.tipo === 'exportando'}
            onPress={() => setPaso({ tipo: 'inicial' })}
          />
        </View>
      </Alerta>
    );
  }

  return (
    <>
      {paso.tipo === 'listo' ? (
        <Alerta titulo="Archivo descargado" tono="exito" anunciar testID="resultado-exportar">
          <Texto>{`Se descargó ${paso.nombre}. Recuerda: no está cifrado.`}</Texto>
          {paso.aviso ? <Texto>{paso.aviso}</Texto> : null}
        </Alerta>
      ) : null}
      {paso.tipo === 'error' ? (
        <Alerta titulo="No pudimos exportar el caso" tono="peligro" anunciar testID="resultado-exportar">
          <Texto>{paso.mensaje}</Texto>
        </Alerta>
      ) : null}
      <Boton
        etiqueta="Exportar"
        descripcion="Descarga un ZIP con el caso y sus evidencias"
        accessibilityRole="button"
        accessibilityLabel="Exportar este caso"
        variante="secundaria"
        icono="descargar"
        testID="boton-exportar"
        onPress={() => setPaso({ tipo: 'confirmando' })}
      />
    </>
  );
}
