import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Genera un bundle standalone para Docker/Cloud Run.
  // El proxy hacia FastAPI se resuelve en runtime en src/app/api/v1/[...path]/route.ts
  // usando BACKEND_INTERNAL_URL (evita que Next.js congele localhost en build time).
  output: "standalone",
};

export default nextConfig;
