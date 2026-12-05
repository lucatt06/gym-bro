import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // PDF y fotos de rutinas (hasta 6 archivos de 10 MB)
    serverActions: { bodySizeLimit: "60mb" },
  },
};

export default nextConfig;
