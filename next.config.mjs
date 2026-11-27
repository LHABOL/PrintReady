/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: false,
  images: { unoptimized: true },
  poweredByHeader: false,
  // Branded bilingual 404 (app/global-not-found.tsx) for any unknown URL.
  experimental: { globalNotFound: true },
};
export default nextConfig;
