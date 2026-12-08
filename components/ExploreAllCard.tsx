"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

export default function ExploreAllCard() {
    return (
        <Link
            href="/blog"
            className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
        >
            <div className="h-full flex flex-col justify-center items-center bg-card rounded-xl border border-border p-8 transition-colors duration-150 hover:border-foreground/25 group">
                <div className="p-3 bg-muted rounded-lg mb-5 text-foreground group-hover:text-primary transition-colors">
                    <ArrowRight
                        className="h-5 w-5 transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                    />
                </div>
                <h3 className="text-lg font-medium mb-2 text-center text-foreground group-hover:text-primary transition-colors">
                    Explore All Articles
                </h3>
                <p className="text-muted-foreground text-center text-sm max-w-[220px] leading-relaxed">
                    Browse every published essay, guide, and technical breakdown in the archive.
                </p>
            </div>
        </Link>
    )
}
