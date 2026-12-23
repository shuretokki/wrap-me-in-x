import { defineConfig } from 'html-validate';

export default defineConfig({
  root: true,
  extends: ['./htmlvalidate.config.mjs'],
  rules: {
    'attribute-boolean-style': 'off',
    'no-trailing-whitespace': 'off',
    'void-style': 'off',
  },
});
