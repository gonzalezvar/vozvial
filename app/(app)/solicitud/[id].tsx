import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { MAX_CARACTERES_HECHOS, type Caso, type DatosConductor } from '../../../src/core/Caso';
import type { CampoSolicitud, ContenidoSolicitud, Faltante } from '../../../src/core/GeneradorSolicitud';
import { DocumentoWeb } from '../../../src/services/DocumentoWeb';
import { ServicioSolicitud } from '../../../src/services/ServicioSolicitud';
import { useCasos } from '../../../src/state/casos';
import { obtenerRepositorioCasos } from '../../../src/state/servicios';
import { useSesion } from '../../../src/state/sesion';
import { Alerta, Boton, Cargando, CampoTexto, Pantalla, Seccion, Tarjeta, Texto, useTema } from '../../../src/ui';
import { AyudaPantalla } from '../../../src/ui/guia/AyudaPantalla';
import { AlertaFaltantes } from '../../../src/ui/solicitud/AlertaFaltantes';
import {
  aplicarFormulario,
  esCampoDelComparendo,
  ETIQUETA_CAMPO,
  testIdCampo,
  valoresIniciales,
  type CampoEditable,
  type ValoresFormulario,
} from '../../../src/ui/solicitud/formularioSolicitud';
import { TextoSolicitud } from '../../../src/ui/solicitud/TextoSolicitud';
import { VisorPDF } from '../../../src/ui/VisorPDF';

type Carga = { estado: 'cargando' } | { estado: 'listo'; caso: Caso } | { estado: 'no_existe' } | { estado: 'error' };

interface Generada {
  contenido: ContenidoSolicitud;
  url: string;
  nombreArchivo: string;
}

const AYUDA_CAMPO: Partial<Record<CampoEditable, string>> = {
  cedula: 'Solo números, sin puntos.',
  direccion: 'Donde te pueden enviar cartas sobre este comparendo.',
  organismo: 'A quién va dirigida la solicitud. Aparece en el comparendo; por ejemplo, la Secretaría de Movilidad de tu ciudad.',
  hechos: 'Cuéntalo con tus palabras: qué pasó, dónde y por qué no estás de acuerdo con el comparendo.',
};

const TECLADO_CAMPO: Partial<Record<CampoEditable, 'number-pad' | 'phone-pad' | 'email-address'>> = {
  cedula: 'number-pad',
  celular: 'phone-pad',
  correo: 'email-address',
};

const MAX_CEDULA = 13;
const MAX_CELULAR = 12;

/** Datos personales que el conductor ya escribió en otro caso, para no pedírselos de nuevo. */
async function datosDeOtroCaso(idActual: string): Promise<DatosConductor | null> {
  const casos = await obtenerRepositorioCasos().listar();
  return casos.find((c) => c.id !== idActual && c.conductor.cedula)?.conductor ?? null;
}

export default function Solicitud() {
  const { espacio } = useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const perfil = useSesion((s) => s.perfil);
  const actualizarEnLista = useCasos((s) => s.actualizarEnLista);
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' });
  const [valores, setValores] = useState<ValoresFormulario | null>(null);
  const [faltantes, setFaltantes] = useState<Faltante[]>([]);
  const [generada, setGenerada] = useState<Generada | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  const servicio = useMemo(
    () => ServicioSolicitud.crear({ leerEvidencia: (evidenciaId) => obtenerRepositorioCasos().leerContenido(evidenciaId) }),
    [],
  );

  useEffect(() => {
    let vigente = true;
    const pedido = String(id);
    (async () => {
      const caso = await obtenerRepositorioCasos().obtener(pedido);
      if (!vigente) return;
      if (!caso) return setCarga({ estado: 'no_existe' });
      const anterior = await datosDeOtroCaso(pedido).catch(() => null);
      if (!vigente) return;
      setValores(valoresIniciales(caso, perfil, anterior));
      setCarga({ estado: 'listo', caso });
    })().catch(() => vigente && setCarga({ estado: 'error' }));
    return () => {
      vigente = false;
    };
  }, [id, perfil]);

  // La dirección blob: del PDF anterior se libera al regenerar o al salir de la pantalla.
  useEffect(() => () => DocumentoWeb.revocar(generada?.url ?? null), [generada]);

  const cambiar = useCallback((campo: CampoEditable, texto: string) => {
    setValores((v) => (v ? { ...v, [campo]: texto } : v));
  }, []);

  /** Guarda lo escrito en el caso (cifrado en el celular; al servidor solo llega cifrado). */
  const guardar = useCallback(
    async (caso: Caso, v: ValoresFormulario): Promise<Caso> => {
      const actualizado = aplicarFormulario(caso, v);
      await obtenerRepositorioCasos().guardar(actualizado);
      actualizarEnLista(actualizado);
      setCarga({ estado: 'listo', caso: actualizado });
      return actualizado;
    },
    [actualizarEnLista],
  );

  const irAlCampo = useCallback(
    async (campo: CampoSolicitud) => {
      if (!esCampoDelComparendo(campo)) {
        DocumentoWeb.enfocar(testIdCampo(campo));
        return;
      }
      if (carga.estado === 'listo' && valores) await guardar(carga.caso, valores);
      router.push({ pathname: '/comparendo/nuevo', params: { caso: String(id) } });
    },
    [carga, valores, guardar, id],
  );

  const generar = async () => {
    if (carga.estado !== 'listo' || !valores) return;
    setTrabajando(true);
    setAviso(null);
    try {
      let caso = await guardar(carga.caso, valores);
      const pendientes = servicio.faltantes(caso);
      setFaltantes(pendientes);
      if (pendientes.length > 0) {
        setGenerada(null);
        return;
      }
      const resultado = await servicio.generar(caso);
      caso = caso.marcarSolicitudGenerada();
      await obtenerRepositorioCasos().guardar(caso);
      actualizarEnLista(caso);
      setCarga({ estado: 'listo', caso });
      setGenerada({ contenido: resultado.contenido, url: DocumentoWeb.crearUrl(resultado.bytes), nombreArchivo: resultado.nombreArchivo });
    } catch {
      setAviso({ tono: 'peligro', texto: 'No pudimos generar la solicitud. Intenta de nuevo.' });
    } finally {
      setTrabajando(false);
    }
  };

  const descargar = () => {
    if (!generada) return;
    try {
      DocumentoWeb.descargar(generada.url, generada.nombreArchivo);
      setAviso({ tono: 'exito', texto: `Descargaste ${generada.nombreArchivo}. Revísalo, fírmalo y preséntalo antes de la fecha límite.` });
    } catch {
      setAviso({ tono: 'peligro', texto: 'No pudimos descargar el archivo. La descarga funciona en la versión web.' });
    }
  };

  if (carga.estado !== 'listo' || !valores) {
    return (
      <Pantalla titulo={carga.estado === 'cargando' ? 'Abriendo la solicitud' : 'Solicitud no disponible'} volverA="/casos">
        {carga.estado === 'cargando' ? (
          <Cargando texto="Abriendo la solicitud" />
        ) : (
          <Alerta
            titulo={carga.estado === 'no_existe' ? 'Este caso no existe' : 'No pudimos abrir el caso'}
            tono={carga.estado === 'no_existe' ? 'aviso' : 'peligro'}
            anunciar
            accion={{ etiqueta: 'Ir a mis casos', accessibilityLabel: 'Ir a mis casos', href: '/casos', icono: 'casos' }}
          >
            {carga.estado === 'no_existe' ? 'Puede que lo hayas borrado.' : 'Intenta de nuevo.'}
          </Alerta>
        )}
      </Pantalla>
    );
  }

  const { caso } = carga;
  const campo = (nombre: CampoEditable, extra: { multilinea?: boolean; maxLength?: number } = {}) => (
    <CampoTexto
      etiqueta={ETIQUETA_CAMPO[nombre]}
      valor={valores[nombre]}
      alCambiar={(t) => cambiar(nombre, t)}
      ayuda={AYUDA_CAMPO[nombre]}
      teclado={TECLADO_CAMPO[nombre]}
      testID={testIdCampo(nombre)}
      {...extra}
    />
  );

  return (
    <Pantalla
      titulo="Solicitud de audiencia"
      descripcion="Con este documento pides la audiencia para decir que no estás de acuerdo con el comparendo. Tú lo presentas ante el organismo de tránsito."
      volverA={`/casos/${caso.id}`}
      extraEncabezado={<AyudaPantalla pantalla="solicitud" />}
      testID="pantalla-solicitud"
    >
      {faltantes.length > 0 ? <AlertaFaltantes faltantes={faltantes} irAlCampo={(c) => void irAlCampo(c)} /> : null}

      <Seccion titulo="Tus datos" descripcion="Van en la solicitud para que el organismo de tránsito te pueda responder.">
        {campo('nombre')}
        {campo('cedula', { maxLength: MAX_CEDULA })}
        {campo('celular', { maxLength: MAX_CELULAR })}
        {campo('direccion')}
        {campo('ciudad')}
        {campo('correo')}
        <Texto variante="nota" color="textoSuave">
          Tu cédula y tu dirección se guardan cifradas en este celular. La copia del servidor también va cifrada y el servidor
          no la puede leer. El PDF se arma aquí, en tu celular.
        </Texto>
      </Seccion>

      <Seccion titulo="Tu comparendo" style={{ marginTop: espacio.l }}>
        {caso.comparendo ? (
          <Tarjeta testID="resumen-comparendo">
            <Texto>Número: {caso.comparendo.numero}</Texto>
            <Texto>Código: {caso.comparendo.codigoInfraccion}</Texto>
            <Texto>Fecha: {caso.comparendo.fecha.formatoLargo()}</Texto>
          </Tarjeta>
        ) : (
          <Alerta
            titulo="Este caso no tiene comparendo"
            tono="aviso"
            testID="sin-comparendo"
            accion={{
              etiqueta: 'Registrar el comparendo',
              accessibilityLabel: 'Registrar el comparendo de este caso',
              icono: 'comparendo',
              onPress: () => void irAlCampo('numeroComparendo'),
            }}
          >
            Para pedir la audiencia necesitas los datos del comparendo.
          </Alerta>
        )}
        {campo('organismo')}
      </Seccion>

      <Seccion titulo="Lo que pasó" style={{ marginTop: espacio.l }}>
        {campo('hechos', { multilinea: true, maxLength: MAX_CARACTERES_HECHOS })}
      </Seccion>

      <Boton
        etiqueta={generada ? 'Generar de nuevo' : 'Generar solicitud'}
        accessibilityRole="button"
        accessibilityLabel={generada ? 'Generar de nuevo la solicitud' : 'Generar solicitud'}
        icono="solicitud"
        variante={generada ? 'secundaria' : 'primaria'}
        cargando={trabajando}
        onPress={() => void generar()}
        testID="generar-solicitud"
      />

      {generada ? (
        <Seccion
          titulo="Vista previa"
          descripcion="Este es el PDF que vas a presentar. Revísalo con calma."
          style={{ marginTop: espacio.xl }}
          testID="vista-previa"
        >
          {DocumentoWeb.visorPDFDisponible() ? (
            <VisorPDF url={generada.url} titulo="Vista previa de tu solicitud en PDF" testID="visor-pdf" />
          ) : (
            <Alerta titulo="Tu navegador no muestra el PDF aquí" tono="info" testID="sin-visor-pdf">
              Abajo tienes el mismo texto del documento. Con &quot;Descargar PDF&quot; obtienes el archivo.
            </Alerta>
          )}
          <View style={{ gap: espacio.s, marginTop: espacio.m }}>
            <Boton
              etiqueta="Descargar PDF"
              accessibilityRole="button"
              accessibilityLabel={`Descargar PDF de la solicitud, archivo ${generada.nombreArchivo}`}
              icono="descargar"
              onPress={descargar}
              testID="descargar-solicitud"
            />
            {!DocumentoWeb.visorPDFDisponible() ? (
              <Boton
                etiqueta="Abrir el PDF"
                accessibilityRole="button"
                accessibilityLabel="Abrir el PDF de la solicitud en otra pestaña"
                variante="secundaria"
                icono="externo"
                onPress={() => DocumentoWeb.abrir(generada.url)}
              />
            ) : null}
          </View>
          <TextoSolicitud contenido={generada.contenido} testID="texto-solicitud" />
        </Seccion>
      ) : null}

      {aviso ? (
        <Alerta titulo={aviso.tono === 'exito' ? 'Listo' : 'Algo salió mal'} tono={aviso.tono} anunciar testID="aviso-solicitud">
          {aviso.texto}
        </Alerta>
      ) : null}
    </Pantalla>
  );
}
