import path from "node:path";
import { fileURLToPath } from "node:url";

const monorepoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: process.env.NODE_ENV === "production",
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  devIndicators: false,
  turbopack: {
    root: monorepoRoot,
  },
  async redirects() {
    return [
      {
        source: "/dashboard",
        destination: "/dashboard/erp",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
