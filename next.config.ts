import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // pdf.js tries to require('canvas') in Node - resolve to false
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  turbopack: {
    resolveAlias: {
      canvas: { browser: "" },
    },
  },
};

export default nextConfig;
