import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "src/service/server/schema.ts",
  out: "src/service/migrations",
});
