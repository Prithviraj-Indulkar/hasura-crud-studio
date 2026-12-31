import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image.
  output: "standalone",
  experimental: {
    // Uploads pass through middleware.ts, which otherwise cuts them off at 10 MB.
    middlewareClientMaxBodySize: "200mb",
  },
};

export default nextConfig;
