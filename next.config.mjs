const securityHeaders=[
 {key:"X-Content-Type-Options",value:"nosniff"},
 {key:"X-Frame-Options",value:"SAMEORIGIN"},
 {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
 {key:"Permissions-Policy",value:"camera=(), geolocation=(), payment=(self), microphone=(self)"},
 {key:"Cross-Origin-Opener-Policy",value:"same-origin-allow-popups"},
];
const config={devIndicators:false,experimental:{turbopackFileSystemCacheForBuild:false},outputFileTracingExcludes:{"/*":["./private/**/*","./.env*","./legacy/**/*"]},async headers(){return [{source:"/:path*",headers:securityHeaders}];}};
export default config;
