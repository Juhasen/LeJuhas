import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          // Raw constants (e.g. TABLE_LIMIT) must go through formatBalance.
          selector:
            "CallExpression[callee.name='setAnnouncement'] TemplateLiteral > Identifier[name=/^[A-Z][A-Z0-9_]*$/]",
          message: 'Wrap amounts in formatBalance() inside setAnnouncement().',
        },
      ],
    },
  },
  prettier,
]);
