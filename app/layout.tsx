// app/layout.tsx
import type { Metadata } from "next"
import { Inter, Newsreader } from "next/font/google"
import "./globals.css"
import Navbar from "@/components/Navbar"
import Footer from "@/components/Footer"
import { Toaster } from "react-hot-toast"
import { ThemeProvider } from "@/components/ThemeProvider"
import { AuthProvider } from "@/components/auth-provider"
import { LiquidBackdrop } from "@/components/LiquidBackdrop"
import { cn } from "@/lib/utils"

const newsreader = Newsreader({
    subsets: ["latin"],
    weight: ["400", "500", "600"],
    variable: "--font-newsreader",
})
const inter = Inter({
    subsets: ["latin"],
    weight: ["400", "500", "600"],
    variable: "--font-inter",
})

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

export const metadata: Metadata = {
    metadataBase: new URL(baseUrl),
    title: {
        template: "%s | Blogify",
        default: "Blogify | Editorial Publishing Platform",
    },
    description: "Long-form essays, engineering guides, and technical writing.",
    openGraph: {
        type: "website",
        siteName: "Blogify",
        title: "Blogify | Editorial Publishing Platform",
        description: "Long-form essays, engineering guides, and technical writing.",
        url: baseUrl,
    },
    twitter: {
        card: "summary_large_image",
        title: "Blogify | Editorial Publishing Platform",
        description: "Long-form essays, engineering guides, and technical writing.",
    },
}

export default function RootLayout({
    children,
}: {
    readonly children: React.ReactNode
}) {
    return (
        <html lang="en" suppressHydrationWarning className={cn("font-sans", newsreader.variable, inter.variable)}>
            <body className={`${inter.className} min-h-screen antialiased selection:bg-primary/20`}>
                <AuthProvider>
                    <ThemeProvider
                        attribute="class"
                        defaultTheme="system"
                        enableSystem
                        disableTransitionOnChange
                    >
                        <Toaster position="bottom-right" />
                        <LiquidBackdrop />
                        <Navbar />
                        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20">
                            {children}
                        </main>
                        <Footer />
                    </ThemeProvider>
                </AuthProvider>
            </body>
        </html>
    )
}
