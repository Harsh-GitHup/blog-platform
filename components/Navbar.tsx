// components/Navbar.tsx
"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSession, signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import { Menu, X, ChevronRight, LogOut } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"

export default function Navbar() {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    const pathname = usePathname()
    const { data: session } = useSession()

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 10)
        }
        window.addEventListener("scroll", handleScroll, { passive: true })
        return () => window.removeEventListener("scroll", handleScroll)
    }, [])

    const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen)
    const closeMobileMenu = () => setIsMobileMenuOpen(false)

    const navLinks = [
        { name: "Explore", href: "/blog" },
        ...(session ? [{ name: "Dashboard", href: session.user.username ? `/${session.user.username}` : "/onboarding" }] : []),
    ]

    return (
        <nav
            className={cn(
                "sticky top-0 z-50 h-16 border-b transition-colors duration-200",
                scrolled
                    ? "bg-background/95 backdrop-blur-sm border-border"
                    : "bg-background border-border/60"
            )}
        >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 font-heading text-xl font-medium tracking-tight text-foreground hover:opacity-80 transition-opacity"
                    onClick={closeMobileMenu}
                >
                    <span className="w-2 h-2 rounded-[2px] bg-primary" aria-hidden="true" />
                    Blogify
                </Link>

                {/* Desktop Nav */}
                <div className="hidden md:flex items-center gap-8">
                    <div className="flex items-center gap-6">
                        {navLinks.map((link) => {
                            const isActive =
                                pathname === link.href || pathname.startsWith(`${link.href}/`)
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className={cn(
                                        "text-sm font-medium transition-colors hover:text-foreground relative py-1 group",
                                        isActive ? "text-foreground" : "text-muted-foreground"
                                    )}
                                >
                                    {link.name}
                                    <span
                                        className={cn(
                                            "absolute bottom-0 left-0 w-full h-px bg-primary scale-x-0 transition-transform duration-150 origin-left",
                                            isActive ? "scale-x-100" : "group-hover:scale-x-100"
                                        )}
                                    />
                                </Link>
                            )
                        })}
                    </div>

                    <div className="flex items-center gap-3 border-l border-border pl-6">
                        {!session ? (
                            <>
                                <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
                                    <Link href="/login">Log in</Link>
                                </Button>
                                <Button size="sm" asChild>
                                    <Link href="/register">Get Started</Link>
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => signOut()}
                                className="gap-2 text-muted-foreground hover:text-foreground"
                            >
                                <LogOut className="w-4 h-4" />
                                Log out
                            </Button>
                        )}
                        <ModeToggle />
                    </div>
                </div>

                {/* Mobile Nav Toggle */}
                <div className="md:hidden flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleMobileMenu}
                        aria-label="Toggle menu"
                    >
                        {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                    <ModeToggle />
                </div>
            </div>

            {/* Mobile Menu Dropdown */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="md:hidden border-b border-border bg-background absolute w-full left-0 top-full overflow-hidden"
                    >
                        <div className="flex flex-col px-4 py-6 space-y-6">
                            <div className="flex flex-col space-y-2">
                                {navLinks.map((link) => {
                                    const isActive =
                                        pathname === link.href || pathname.startsWith(`${link.href}/`)
                                    return (
                                        <Link
                                            key={link.href}
                                            href={link.href}
                                            className={cn(
                                                "flex items-center justify-between text-base font-medium p-3 rounded-lg transition-colors",
                                                isActive
                                                    ? "bg-muted text-foreground"
                                                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                            )}
                                            onClick={closeMobileMenu}
                                        >
                                            {link.name}
                                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                        </Link>
                                    )
                                })}
                            </div>
                            <div className="h-px bg-border w-full" />
                            <div className="flex flex-col gap-3">
                                {!session ? (
                                    <>
                                        <Button variant="outline" className="w-full justify-center h-11" asChild>
                                            <Link href="/login" onClick={closeMobileMenu}>
                                                Log in
                                            </Link>
                                        </Button>
                                        <Button className="w-full justify-center h-11" asChild>
                                            <Link href="/register" onClick={closeMobileMenu}>
                                                Get Started
                                            </Link>
                                        </Button>
                                    </>
                                ) : (
                                    <Button
                                        variant="outline"
                                        className="w-full justify-center h-11 gap-2"
                                        onClick={() => {
                                            closeMobileMenu()
                                            signOut()
                                        }}
                                    >
                                        <LogOut className="w-4 h-4" />
                                        Log out
                                    </Button>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    )
}
