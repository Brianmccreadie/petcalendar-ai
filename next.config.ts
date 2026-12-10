import type { NextConfig } from 'next'

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname
  } catch {
    return null
  }
})()

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseHost ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }] : [],
  },
  // The print fonts are read from disk at runtime by lib/print/pdf.ts.
  outputFileTracingIncludes: {
    // Fonts are read from disk at runtime; sharp's native binaries must ship with every API route.
    '/api/**': ['./lib/print/fonts/**', './node_modules/sharp/**', './node_modules/@img/**'],
  },
  serverExternalPackages: ['sharp'],
  // The flip-through film was removed; old links to it open the shared calendar instead.
  async redirects() {
    return [{ source: '/reveal/:id', destination: '/share/:id', permanent: false }]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
