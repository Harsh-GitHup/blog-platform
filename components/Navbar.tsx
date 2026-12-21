// components/Navbar.tsx
"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSession, signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import { Menu, X, ChevronRight, LogOut } from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/BrandLogo"

export default function Navbar() {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    const pathname = usePathname()
    const { data: session } = useSession()
    const shouldReduceMotion = useReducedMotion()

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 12)
        }
        handleScroll()
        window.addEventListener("scroll", handleScroll, { passive: true })
        return () => window.removeEventListener("scroll", handleScroll)
    }, [])

    const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev)
    const closeMobileMenu = () => setIsMobileMenuOpen(false)

    useEffect(() => {
        setIsMobileMenuOpen(false)
    }, [pathname])

    useEffect(() => {
        if (!isMobileMenuOpen) return
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsMobileMenuOpen(false)
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [isMobileMenuOpen])

    const navLinks = [
        { name: "Explore", href: "/blog" },
        ...(session ? [{ name: "Dashboard", href: session.user.username ? `/${session.user.username}` : "/onboarding" }] : []),
    ]

    return (
        <header className="sticky top-0 z-50 px-3 sm:px-6 pt-3">
            <nav
                aria-label="Primary"
                className={cn(
                    "max-w-6xl mx-auto h-14 px-4 sm:px-5 rounded-full flex items-center justify-between transition-[background-color,box-shadow] duration-300 liquid-glass",
                    scrolled && "shadow-lg bg-background/85 dark:bg-zinc-900/75"
                )}
            >
                <Link
                    href="/"
                    className="inline-flex items-center hover:opacity-85 transition-opacity"
                    onClick={closeMobileMenu}
                >
                    <BrandLogo />
                </Link>

                {/* Desktop Nav */}
                <div className="hidden md:flex items-center gap-6">
                    <div className="flex items-center gap-1 p-1 rounded-full bg-muted/50 border border-border/50">
                        {navLinks.map((link) => {
                            const isActive =
                                pathname === link.href || pathname.startsWith(`${link.href}/`)
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className={cn(
                                        "relative px-3.5 py-1.5 text-sm font-medium rounded-full transition-colors",
                                        isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {isActive && (
                                        <motion.span
                                            layoutId="navbar-liquid-pill"
                                            transition={
                                                shouldReduceMotion
                                                    ? { duration: 0 }
                                                    : { type: "spring", stiffness: 360, damping: 30 }
                                            }
                                            className="absolute inset-0 rounded-full bg-background/90 dark:bg-white/10 shadow-sm border border-white/40 dark:border-white/10 -z-10"
                                        />
                                    )}
                                    {link.name}
                                </Link>
                            )
                        })}
                    </div>

                    <div className="flex items-center gap-2.5 border-l border-border/60 pl-4">
                        {!session ? (
                            <>
                                <Button variant="ghost" size="sm" asChild className="rounded-full text-muted-foreground hover:text-foreground">
                                    <Link href="/login">Log in</Link>
                                </Button>
                                <Button size="sm" asChild className="rounded-full px-4 shadow-sm">
                                    <Link href="/register">Get Started</Link>
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => signOut()}
                                className="rounded-full gap-2 text-muted-foreground hover:text-foreground"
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
                    <ModeToggle />
                    <Button
                        variant="outline"
                        size="icon"
                        className="rounded-full bg-background/60 border-border/60"
                        onClick={toggleMobileMenu}
                        aria-label="Toggle menu"
                        aria-expanded={isMobileMenuOpen}
                    >
                        {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                    </Button>
                </div>
            </nav>

            {/* Mobile Menu Dropdown */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            onClick={closeMobileMenu}
                            aria-hidden="true"
                            className="fixed inset-0 top-0 z-[-1] md:hidden bg-background/45 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="md:hidden absolute left-3 right-3 sm:left-6 sm:right-6 top-[calc(100%+0.5rem)] max-w-6xl mx-auto rounded-[24px] p-4 bg-background/95 dark:bg-zinc-900/95 backdrop-blur-2xl border border-border/60 shadow-2xl origin-top"
                        >
                            <div className="flex flex-col space-y-1">
                                {navLinks.map((link) => {
                                    const isActive =
                                        pathname === link.href || pathname.startsWith(`${link.href}/`)
                                    return (
                                        <Link
                                            key={link.href}
                                            href={link.href}
                                            className={cn(
                                                "flex items-center justify-between text-base font-medium px-4 py-3 rounded-2xl transition-colors",
                                                isActive
                                                    ? "bg-primary/15 text-foreground"
                                                    : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                                            )}
                                            onClick={closeMobileMenu}
                                        >
                                            {link.name}
                                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                        </Link>
                                    )
                                })}
                            </div>
                            <div className="my-3 h-px bg-border/60 w-full" />
                            <div className="flex flex-col gap-2">
                                {!session ? (
                                    <>
                                        <Button variant="outline" className="w-full justify-center h-11 rounded-full" asChild>
                                            <Link href="/login" onClick={closeMobileMenu}>
                                                Log in
                                            </Link>
                                        </Button>
                                        <Button className="w-full justify-center h-11 rounded-full" asChild>
                                            <Link href="/register" onClick={closeMobileMenu}>
                                                Get Started
                                            </Link>
                                        </Button>
                                    </>
                                ) : (
                                    <Button
                                        variant="ghost"
                                        onClick={() => {
                                            closeMobileMenu()
                                            signOut()
                                        }}
                                        className="w-full justify-center gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 h-11 rounded-full"
                                    >
                                        <LogOut className="w-4 h-4" />
                                        Log out
                                    </Button>
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </header>
    )
}
