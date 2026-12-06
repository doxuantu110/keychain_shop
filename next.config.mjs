/** @type {import('next').NextConfig} */
const nextConfig = {
    ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' } : {}),
    images: {
      remotePatterns: [
        { protocol: "https", hostname: "placehold.co", port: "" },
        { protocol: "https", hostname: "*.blob.core.windows.net", port: "" },
      ],
  },
    env: {
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    },
    async headers() {
      return [
        {
          source: '/(.*)',
          headers: [
            {
              key: 'X-Frame-Options',
              value: 'DENY',
            },
            {
              key: 'X-Content-Type-Options',
              value: 'nosniff',
            },
            {
              key: 'X-XSS-Protection',
              value: '1; mode=block',
            },
            {
              key: 'Permissions-Policy',
              value: 'camera=(self), microphone=(), geolocation=()',
            },
          ],
        },
      ];
    },
};

export default nextConfig;
