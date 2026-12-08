/** @type {import('next').NextConfig} */
const nextConfig = {
    experimental: {
        serverActions: {
            allowedOrigins: ["blog-platform-roan-three.vercel.app", "localhost:3000"]
        }
    },
    images: {
        remotePatterns: [
            { protocol: "https", hostname: "utfs.io" }, // UploadThing v6 URLs
            { protocol: "https", hostname: "**.ufs.sh" }, // UploadThing v7 ufsUrl subdomains
            { protocol: "https", hostname: "lh3.googleusercontent.com" }, // Google Auth Avatars
            { protocol: "https", hostname: "avatars.githubusercontent.com" }, // GitHub Auth
            { protocol: "https", hostname: "images.unsplash.com" }, // Unsplash Images
            { protocol: "https", hostname: "i.pravatar.cc" }, // Pravatar Images
            { protocol: "https", hostname: "loremflickr.com" }, // Seed Cover Images
            { protocol: "https", hostname: "**.loremflickr.com" } // Seed Cover Subdomains
        ]
    },
    serverExternalPackages: ["uploadthing", "@uploadthing/react"],
    async headers() {
        const isDev = process.env.NODE_ENV !== "production";
        const csp = [
            "default-src 'self'",
            `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            `connect-src 'self' https://*.pusher.com wss://*.pusher.com https://*.uploadthing.com https://*.ufs.sh https://utfs.io${isDev ? " ws:" : ""}`,
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ].join("; ");

        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "Content-Security-Policy",
                        value: csp,
                    },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
                    },
                    {
                        key: "X-Frame-Options",
                        value: "DENY",
                    },
                    {
                        key: "X-Content-Type-Options",
                        value: "nosniff",
                    },
                    {
                        key: "Referrer-Policy",
                        value: "strict-origin-when-cross-origin",
                    },
                    {
                        key: "Strict-Transport-Security",
                        value: "max-age=31536000; includeSubDomains; preload",
                    }
                ],
            },
        ];
    }
};

export default nextConfig;