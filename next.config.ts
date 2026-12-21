import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Modelo de caché clásico: más sencillo de mantener. Las páginas con datos se generan en cada petición.
  cacheComponents: false,
  poweredByHeader: false,
  // Subida de fotos (máx. 4 MB por foto). Vercel no acepta peticiones de más de 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
