// components/Footer.tsx
import Link from "next/link"
import { Github, Twitter, Linkedin } from "lucide-react"
import { FooterDashboardLink } from "./FooterDashboardLink"

export default function Footer() {
    return (
        <footer className="border-t bg-card text-card-foreground">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div className="md:col-span-2 space-y-4">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 font-heading text-xl font-medium tracking-tight text-foreground"
                        >
                            <span className="w-2 h-2 rounded-[2px] bg-primary" aria-hidden="true" />
                            Blogify
                        </Link>
                        <p className="text-muted-foreground text-sm max-w-xs leading-relaxed">
                            Editorial publishing for essays, engineering notes, and guides on software and design.
                        </p>
                        <div className="flex items-center gap-4 pt-2">
                            <Link href="https://x.com/HarshKesha91325/" className="text-muted-foreground hover:text-foreground transition-colors">
                                <Twitter className="h-4 w-4" />
                                <span className="sr-only">Twitter</span>
                            </Link>
                            <Link href="https://github.com/Harsh-GitHup/" className="text-muted-foreground hover:text-foreground transition-colors">
                                <Github className="h-4 w-4" />
                                <span className="sr-only">GitHub</span>
                            </Link>
                            <Link href="https://www.linkedin.com/in/harshkesharwani/" className="text-muted-foreground hover:text-foreground transition-colors">
                                <Linkedin className="h-4 w-4" />
                                <span className="sr-only">LinkedIn</span>
                            </Link>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-sm font-medium text-foreground mb-4">Quick Links</h3>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                            <li><Link href="/blog" className="hover:text-foreground transition-colors">Explore Articles</Link></li>
                            <li><Link href="/about" className="hover:text-foreground transition-colors">About Us</Link></li>
                            <li><Link href="/contact" className="hover:text-foreground transition-colors">Contact</Link></li>
                            <FooterDashboardLink />
                        </ul>
                    </div>

                    <div>
                        <h3 className="text-sm font-medium text-foreground mb-4">Legal</h3>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                            <li><Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link></li>
                            <li><Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link></li>
                        </ul>
                    </div>
                </div>

                <div className="border-t mt-12 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
                    <p>© {new Date().getFullYear()} Blogify. All rights reserved.</p>
                    <p>
                        Built by{" "}
                        <Link
                            href="https://harshportfolio-beta.vercel.app/"
                            className="font-medium text-foreground hover:text-primary transition-colors"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Harsh Kesharwani
                        </Link>
                    </p>
                </div>
            </div>
        </footer>
    )
}
