// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      // Builds y resultados aislados de scripts/e2e-aislado.sh (dist-<nombre>, test-results-<nombre>).
      'dist-*/**',
      'test-results-*/**',
      '.cache/**',
      // Carpeta local fuera del proyecto.
      'New Folder/**',
      // Worktrees y ajustes locales de las herramientas de desarrollo (no se versionan).
      '.claude/**',
      '.expo/*',
      'node_modules/*',
      'test-results/*',
      'playwright-report/*',
      'evidencias/*',
      // Copias descargadas de las fuentes oficiales: no son codigo del proyecto.
      'data/fuentes/*',
      // Worker y núcleo WASM de tesseract.js copiados de node_modules: código de terceros.
      'public/tesseract/**',
      'expo-env.d.ts',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: { '@typescript-eslint/naming-convention': ['error', ...reglasNombres({ componentes: false })] },
  },
  {
    // En .tsx las funciones y constantes que son componentes React van en PascalCase.
    files: ['**/*.tsx'],
    rules: { '@typescript-eslint/naming-convention': ['error', ...reglasNombres({ componentes: true })] },
  },
]);

/**
 * Convenciones de nombres del proyecto: PascalCase en tipos, camelCase en variables, funciones,
 * parametros y miembros de clase, UPPER_SNAKE_CASE en constantes de modulo.
 *
 * Las propiedades de objetos y tipos aceptan ademas snake_case, UPPER_CASE y PascalCase porque
 * reflejan claves que define otro sistema: el esquema de data/*.json y las columnas de Postgres
 * (snake_case), parametros de las APIs de Anthropic y OpenAI (max_tokens), variables de entorno
 * (DATABASE_URL), cabeceras HTTP (Authorization) y globales del navegador (window.MediaRecorder).
 * Las claves que exigen comillas ('Content-Type') quedan libres. El doble guion bajo inicial
 * solo aparece en los ganchos de prueba que e2e instala en window (__lecturas).
 */
function reglasNombres({ componentes }) {
  const funciones = componentes ? ['camelCase', 'PascalCase'] : ['camelCase'];
  return [
    { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
    { selector: 'import', format: null },
    { selector: 'typeLike', format: ['PascalCase'] },
    { selector: 'enumMember', format: ['PascalCase', 'UPPER_CASE'] },
    { selector: 'function', format: funciones },
    { selector: 'variable', format: funciones, leadingUnderscore: 'allow' },
    { selector: 'variable', modifiers: ['const', 'global'], format: [...funciones, 'UPPER_CASE'] },
    { selector: 'variable', modifiers: ['destructured'], format: null },
    { selector: 'parameter', format: funciones, leadingUnderscore: 'allow' },
    { selector: 'classProperty', modifiers: ['static', 'readonly'], format: ['camelCase', 'UPPER_CASE'] },
    {
      selector: ['objectLiteralProperty', 'typeProperty'],
      format: ['camelCase', 'snake_case', 'UPPER_CASE', 'PascalCase'],
      leadingUnderscore: 'allowDouble',
    },
    {
      selector: ['objectLiteralProperty', 'typeProperty', 'objectLiteralMethod', 'typeMethod'],
      modifiers: ['requiresQuotes'],
      format: null,
    },
  ];
}
