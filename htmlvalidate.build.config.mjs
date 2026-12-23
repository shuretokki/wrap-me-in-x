import { defineConfig } from 'html-validate';

export default defineConfig({
  root: true,
  extends: ['./htmlvalidate.config.mjs'],
  rules: {
    'no-trailing-whitespace': 'off',
    'void-style': 'off',
  },
});
