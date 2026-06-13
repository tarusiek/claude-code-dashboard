import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a minimal, self-contained server build for easy self-hosting / Docker.
  output: "standalone",
};

export default nextConfig;
