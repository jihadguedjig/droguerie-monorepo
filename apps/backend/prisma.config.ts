import "dotenv/config";
import path from "node:path";

import { defineConfig, env } from "prisma/config";

/**
 * Prisma CLI configuration (replaces deprecated `package.json#prisma`).
 * @see https://www.prisma.io/docs/orm/reference/prisma-config-reference
 */
export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  migrations: {
    path: path.join("prisma", "migrations"),
    seed: "ts-node prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
