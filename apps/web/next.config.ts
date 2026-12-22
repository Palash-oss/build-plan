import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The repo root, so a stray lockfile higher up the disk is never picked as the root.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // Loaded by Node as they are: PGlite reads its own files from disk.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  outputFileTracingIncludes: { "/api/**": ["./db/migrations/*.sql"] },
};

export default withNextIntl(nextConfig);
