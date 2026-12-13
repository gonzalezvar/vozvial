// Configuración de Metro: la de Expo más un ajuste para pdf-lib en la web.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// pdf-lib (build ES) importa tslib 1.x. Con la condición "import", Metro elige tslib/modules/index.js, que
// desestructura un "default" que el UMD de tslib no tiene, y la pantalla de la solicitud se cae al cargar.
// Solo para pdf-lib y sus paquetes @pdf-lib se usa tslib.es6.js, que trae las funciones como exportaciones con nombre.
const ORIGEN_PDF_LIB = /[\\/]node_modules[\\/](pdf-lib|@pdf-lib[\\/][^\\/]+)[\\/]/;
const resolverBase = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolver = resolverBase ?? context.resolveRequest;
  if (moduleName === 'tslib' && ORIGEN_PDF_LIB.test(context.originModulePath)) {
    return resolver(context, 'tslib/tslib.es6.js', platform);
  }
  return resolver(context, moduleName, platform);
};

module.exports = config;
