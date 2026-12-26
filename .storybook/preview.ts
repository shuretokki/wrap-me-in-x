/// <reference types="vite/client" />

import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/sveltekit";
import addonPseudoStates from "storybook-addon-pseudo-states";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";
import { sb } from "storybook/test";
import { get } from "svelte/store";
import { writePreference } from "#boundary/preferences.ts";
import { calm, toggleMovement } from "#lib/motion.ts";
import "#routes/app.css";
import "virtual:look.css";
import "./canvas.css";

// oxlint-disable-next-line import/no-relative-parent-imports -- Storybook cannot resolve this package import alias.
sb.mock(import("../src/lib/ink/plates.ts"), { spy: true });

interface Globals {
  theme?: string;
  movement?: string;
}

function applyGlobals(globals: Globals) {
  document.documentElement.dataset["theme"] =
    globals.theme === "dark" ? "dark" : "light";
  const off = globals.movement === "off";
  if (get(calm) !== off) {
    toggleMovement();
  } else {
    writePreference("movement", off ? "paused" : "playing");
  }
}

const channel = addons.getChannel();
const onGlobals = (event: { globals: Globals }) =>
  applyGlobals(event.globals);
channel.on(GLOBALS_UPDATED, onGlobals);
import.meta.hot?.dispose(() => {
  channel.off(GLOBALS_UPDATED, onGlobals);
});

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonPseudoStates()],
  initialGlobals: { theme: "light", movement: "on" },
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
      },
    },
    movement: {
      description: "Motion",
      toolbar: {
        title: "Motion",
        items: [
          { value: "on", title: "On" },
          { value: "off", title: "Off" },
        ],
      },
    },
  },
  beforeEach: ({ globals }) => {
    applyGlobals(globals);
  },
  parameters: {
    a11y: { test: "error" },
  },
});
