/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // three.js ships ESM that occasionally needs transpiling through Next's compiler
  transpilePackages: ["three"],
  // Pin the tracing root to this app (the repo root also has a lockfile for the backend/legacy app).
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
