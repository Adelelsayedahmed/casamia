// The security headers every storefront response carries (contracts/routes.md, "Every response";
// T181), set in next.config.ts. Strict-Transport-Security has effect only over HTTPS, which Caddy
// serves in deploy.
export const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
