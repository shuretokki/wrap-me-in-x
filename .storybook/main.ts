import { defineMain } from "@storybook/sveltekit/node";

export default defineMain({
  stories: ["../src/**/*.stories.svelte"],
  addons: [
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "storybook-addon-pseudo-states",
  ],
  framework: "@storybook/sveltekit",
});
