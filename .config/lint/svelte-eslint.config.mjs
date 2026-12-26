import tsParser from "@babel/eslint-parser";
import svelte from "eslint-plugin-svelte";
import svelteParser from "svelte-eslint-parser";

const svelteFiles = ["**/*.svelte"];

// these parts look unlike a button: rows, tiles, tabs, tools and days.
const ownButtons = [
  "Button",
  "Chips",
  "DateField",
  "EditRow",
  "ListRow",
  "PicturePicker",
  "SettingsTabs",
  "Toolbar",
  "WorkPanel",
];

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
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: String.raw`^\.\./`,
              message: "Use a name from imports in package.json.",
            },
          ],
        },
      ],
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
    },
  },
  {
    files: ["src/{studio,service}/**/*.svelte"],
    ignores: ownButtons.map((name) => `src/studio/${name}.svelte`),
    rules: {
      "svelte/no-restricted-html-elements": [
        "error",
        {
          elements: ["button"],
          message: "Use Button or IconButton from #studio.",
        },
      ],
    },
  },
];
