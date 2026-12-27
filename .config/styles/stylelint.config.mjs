import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MAX_FILE_LINES_DEFAULT } from "../../tools/stylelint/max-file-lines.mjs";

const tokenFiles = {
  theme: fileURLToPath(
    new URL("../../src/styles/theme.css", import.meta.url),
  ),
  density: fileURLToPath(
    new URL("../../src/styles/density.css", import.meta.url),
  ),
};

const studioFiles = {
  theme: fileURLToPath(
    new URL("../../src/studio/theme.css", import.meta.url),
  ),
  density: fileURLToPath(
    new URL("../../src/studio/density.css", import.meta.url),
  ),
};

const productFiles = {
  theme: fileURLToPath(
    new URL("../../src/product/theme.css", import.meta.url),
  ),
  density: fileURLToPath(
    new URL("../../src/product/density.css", import.meta.url),
  ),
};

const missingFiles = {
  theme: fileURLToPath(
    new URL("../../src/styles/missing/theme.css", import.meta.url),
  ),
  density: fileURLToPath(
    new URL("../../src/styles/missing/density.css", import.meta.url),
  ),
};

const motionTokens = fileURLToPath(
  new URL("../../src/styles/motion.css", import.meta.url),
);

export default {
  extends: ["stylelint-config-standard"],
  plugins: [
    "../../tools/stylelint/index.mjs",
    "stylelint-high-performance-animation",
    "stylelint-no-unsupported-browser-features",
    "stylelint-order",
    "stylelint-plugin-defensive-css",
    "stylelint-plugin-logical-css",
  ],
  referenceFiles: [
    ...Object.values(tokenFiles),
    ...Object.values(studioFiles),
    ...Object.values(productFiles),
    ...Object.values(missingFiles),
    motionTokens,
  ].filter(existsSync),
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  reportUnscopedDisables: true,
  overrides: [
    {
      files: ["**/*.vue", "**/*.html", "**/*.svelte"],
      customSyntax: "postcss-html",
    },
    {
      files: ["**/*.vue"],
      rules: {
        "selector-pseudo-class-no-unknown": [
          true,
          { ignorePseudoClasses: ["deep", "global", "slotted"] },
        ],
      },
    },
    {
      files: ["**/*.svelte"],
      rules: {
        "selector-pseudo-class-no-unknown": [
          true,
          { ignorePseudoClasses: ["global"] },
        ],
      },
    },
    {
      files: ["../../src/studio/**"],
      rules: {
        "design/spacing-scale": [true, studioFiles],
        "design/token-boundary": [true, studioFiles],
      },
    },
    {
      files: ["../../src/product/**"],
      rules: {
        "design/spacing-scale": [true, productFiles],
        "design/token-boundary": [true, productFiles],
      },
    },
    {
      files: ["../../src/styles/missing/**"],
      rules: {
        "design/spacing-scale": [true, missingFiles],
        "design/token-boundary": [true, missingFiles],
      },
    },
  ],
  ignoreFiles: [
    "**/.nuxt/**",
    "**/.output/**",
    "**/node_modules/**",
    "**/.svelte-kit/**",
  ],
  rules: {
    "import-notation": "string",
    "at-rule-no-unknown": [
      true,
      {
        ignoreAtRules: [
          "apply",
          "config",
          "custom-variant",
          "plugin",
          "reference",
          "source",
          "tailwind",
          "theme",
          "utility",
          "variant",
        ],
      },
    ],
    "at-rule-prelude-no-invalid": [
      true,
      { ignoreAtRules: ["apply", "theme"] },
    ],
    "function-no-unknown": [
      true,
      {
        ignoreFunctions: ["theme", "v-bind", "--alpha", "--spacing"],
      },
    ],
    "max-nesting-depth": [2, { ignore: ["blockless-at-rules"] }],
    "selector-max-specificity": "0,3,2",
    "selector-max-compound-selectors": 4,
    "selector-no-qualifying-type": true,
    "no-unknown-custom-properties": true,
    "plugin/no-unsupported-browser-features": [
      true,
      { severity: "warning" },
    ],
    "plugin/no-low-performance-animation-properties": true,
    "defensive-css/no-accidental-hover": true,
    "defensive-css/no-unsafe-clamp-font-size": true,
    "defensive-css/no-unsafe-will-change": true,
    "defensive-css/require-dynamic-viewport-height": true,
    "defensive-css/require-focus-visible": true,
    "defensive-css/require-overscroll-behavior": true,
    "defensive-css/require-prefers-reduced-motion": true,
    "order/order": ["custom-properties", "declarations", "rules"],
    "logical-css/require-logical-properties": true,
    "logical-css/require-logical-keywords": [
      true,
      {
        ignore: ["caption-side", "offset-anchor", "offset-position"],
      },
    ],
    "declaration-no-important": true,
    "declaration-property-unit-disallowed-list": {
      "/^(?:min-|max-)?(?:height|block-size)$/": ["vh"],
    },
    "design/spacing-scale": [true, tokenFiles],
    "design/spacing-tokens-only": true,
    "design/token-boundary": [true, tokenFiles],
    "design/max-file-lines": MAX_FILE_LINES_DEFAULT,
  },
};
