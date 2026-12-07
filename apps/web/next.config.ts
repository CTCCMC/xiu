import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@xiu/core"],
  // ffmpeg decodes mobile recordings for tone scoring (/api/tone); ship its binary with that route only.
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/tone": ["../../node_modules/ffmpeg-static/ffmpeg"],
    "/api/media": ["../../node_modules/ffmpeg-static/ffmpeg"],
  },
};

export default nextConfig;
