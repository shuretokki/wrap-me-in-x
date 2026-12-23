import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { lookPlugin } from "./tools/look/plugin.ts";

export default defineConfig({
  plugins: [
    lookPlugin(import.meta.dirname),
    sveltekit({ adapter: adapter() }),
  ],
});
