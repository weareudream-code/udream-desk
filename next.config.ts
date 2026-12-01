import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Twilio and Supabase are server-only; keep them out of client bundles.
  serverExternalPackages: ["twilio"],
};

export default nextConfig;
