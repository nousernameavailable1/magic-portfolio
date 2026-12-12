import mdx from "@next/mdx";

const withMDX = mdx({
  extension: /\.mdx?$/,
  options: {},
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  serverExternalPackages: ["pdfkit", "pg"],
  outputFileTracingExcludes: {
    "/*": [
      "./src/**/*.{ts,tsx,scss,css}",
      "./docs/**/*",
      "./.env*",
      "./public/images/gallery/originals/**/*",
    ],
  },
  outputFileTracingIncludes: {
    "/blog": ["./src/app/blog/posts/*.mdx"],
    "/blog/*": ["./src/app/blog/posts/*.mdx"],
    "/api/rss": ["./src/app/blog/posts/*.mdx"],
    "/": ["./src/app/projects/projects/*.mdx"],
    "/projects": ["./src/app/projects/projects/*.mdx"],
    "/projects/*": ["./src/app/projects/projects/*.mdx"],
    "/api/og/generate": ["./src/resources/fonts/Geist-Regular.ttf"],
    "/invoice/*/pdf": ["./src/resources/fonts/*.ttf"],
    "/uber/invoice/*/pdf": ["./src/resources/fonts/*.ttf"],
    "/api/admin/invoices/*/pdf": ["./src/resources/fonts/*.ttf"],
  },
  experimental: { serverActions: { bodySizeLimit: "64kb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
          {
            key: "Content-Security-Policy-Report-Only",
            value:
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; form-action 'self'",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/projects/automate-design-handovers-with-a-figma-to-code-pipeline",
        destination: "/projects/self-hosted-vpn",
        permanent: true,
      },
      {
        source: "/work/:path*",
        destination: "/projects/:path*",
        permanent: true,
      },
    ];
  },
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  transpilePackages: ["next-mdx-remote"],
  sassOptions: {
    compiler: "modern",
    silenceDeprecations: ["legacy-js-api"],
  },
};

export default withMDX(nextConfig);
