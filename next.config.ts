import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Modelo de caché clásico: más sencillo de mantener. Las páginas con datos se generan en cada petición.
  cacheComponents: false,
  poweredByHeader: false,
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
