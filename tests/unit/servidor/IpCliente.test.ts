import { IP_DESCONOCIDA, ipCliente } from '../../../src/servidor/IpCliente';

describe('ipCliente', () => {
  it('usa la última entrada de X-Forwarded-For, la que agrega el proxy', () => {
    expect(ipCliente('1.1.1.1, 2.2.2.2', '10.0.0.1')).toBe('2.2.2.2');
    expect(ipCliente(['9.9.9.9', '3.3.3.3'], undefined)).toBe('3.3.3.3');
  });

  it('cambiar la primera entrada (la que escribe el cliente) no cambia la IP', () => {
    const real = '200.1.1.1';
    const ips = ['5.5.5.5', '6.6.6.6', '7.7.7.7'].map((falsa) => ipCliente(`${falsa}, ${real}`, '10.0.0.1'));
    expect(new Set(ips)).toEqual(new Set([real]));
  });

  it('sin cabecera usa el socket y, si no hay socket, un valor fijo', () => {
    expect(ipCliente(undefined, '127.0.0.1')).toBe('127.0.0.1');
    expect(ipCliente('', '127.0.0.1')).toBe('127.0.0.1');
    expect(ipCliente(undefined, undefined)).toBe(IP_DESCONOCIDA);
  });
});
