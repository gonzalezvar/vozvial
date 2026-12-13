/** Valor que se usa cuando no se conoce la IP: todas esas peticiones comparten un mismo cupo. */
export const IP_DESCONOCIDA = 'desconocida';

/**
 * IP del cliente para los topes por IP (LimitadorPeticiones y ControlConsumo).
 * Detrás del proxy de Railway se toma la ÚLTIMA entrada de X-Forwarded-For, que es la que agrega el
 * proxy. La primera la escribe el propio cliente: si se usara, bastaría con cambiarla en cada
 * petición para saltarse el tope.
 * Sin cabecera (local, sin proxy), se usa la dirección del socket.
 */
export function ipCliente(reenviada: string | string[] | undefined, direccionSocket: string | undefined): string {
  const lista = (Array.isArray(reenviada) ? reenviada.join(',') : (reenviada ?? '')).split(',');
  const ultima = lista[lista.length - 1]?.trim();
  return ultima || direccionSocket || IP_DESCONOCIDA;
}
