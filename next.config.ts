import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental:{turbopackPluginRuntimeStrategy:process.env.LOCAL_THREADS ? "forceWorkerThreads" : "childProcesses"}, poweredByHeader:false,
  async headers(){
    return [
      {source:"/:path*",headers:[
        {key:"X-Content-Type-Options",value:"nosniff"},
        {key:"Referrer-Policy",value:"no-referrer"},
        {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
        {key:"Content-Security-Policy",value:"base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"},
      ]},
      ...["admin","ticket","api","crear"].map(section=>({source:"/"+section+"/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]}))
    ]
  },
  cacheComponents: true,
  partialPrefetching: true,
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

