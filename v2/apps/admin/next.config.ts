import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagen de Docker: server.js mínimo con solo los archivos que usa. La raíz de trazado es v2/
  // para incluir @rutas/contracts y las dependencias del workspace.
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
