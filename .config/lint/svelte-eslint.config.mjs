import tsParser from "@babel/eslint-parser";
import svelte from "eslint-plugin-svelte";
import svelteParser from "svelte-eslint-parser";

const svelteFiles = ["**/*.svelte"];

export const svelteLanguageOptions = {
  parser: svelteParser,
  parserOptions: {
    parser: { ts: tsParser },
    requireConfigFile: false,
    babelOptions: {
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ["typescript"] },
    },
  },
};

export default [
  ...svelte.configs.recommended.map((config) => ({
    ...config,
    files: svelteFiles,
  })),
  {
    files: svelteFiles,
    languageOptions: svelteLanguageOptions,
    rules: {
      "svelte/block-lang": [
        "error",
        { script: "ts", style: [null, "css"] },
      ],
      "svelte/button-has-type": "error",
      "svelte/no-ignored-unsubscribe": "error",
      "svelte/no-nested-style-tag": "error",
      "svelte/no-target-blank": "error",
      "svelte/no-top-level-browser-globals": "error",
      "svelte/prefer-const": "error",
      "svelte/require-store-callbacks-use-set-param": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "motion",
              message: "Import animate from $lib/motion.",
            },
          ],
          patterns: ["motion/*"],
        },
      ],
    },
  },
];
