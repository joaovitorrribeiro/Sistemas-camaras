import type { NextConfig } from "next";

// No GitHub Codespaces o sistema é acessado por um endereço *.app.github.dev
const noCodespaces = !!process.env.CODESPACES;

const nextConfig: NextConfig = {
  ...(noCodespaces && { allowedDevOrigins: ["*.app.github.dev"] }),
  experimental: {
    serverActions: {
      // Permite enviar PDFs de até 10 MB (plano de trabalho, relatório de gestão) e planilhas
      bodySizeLimit: "12mb",
      ...(noCodespaces && { allowedOrigins: ["*.app.github.dev", "localhost:3000"] }),
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // O painel público pode ser incorporado (iframe) no portal da Câmara
        source: "/transparencia/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
      {
        // As telas internas não podem ser incorporadas por outros sites
        source: "/((?!transparencia).*)",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }],
      },
    ];
  },
};

export default nextConfig;
