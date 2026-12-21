"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

export default function ExploreAllCard() {
    return (
        <Link
            href="/blog"
            className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[26px]"
        >
            <div className="h-full flex flex-col justify-center items-center liquid-glass rounded-[26px] p-8 transition-transform duration-300 ease-out hover:-translate-y-1 group">
                <div className="p-3.5 bg-primary/10 text-primary rounded-2xl mb-5 border border-primary/15 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ArrowRight
                        className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                    />
                </div>
                <h3 className="font-heading text-xl font-medium mb-2 text-center text-foreground group-hover:text-primary transition-colors">
                    Explore All Articles
                </h3>
                <p className="text-muted-foreground text-center text-sm max-w-[220px] leading-relaxed">
                    Browse every published essay, guide, and technical breakdown in the archive.
                </p>
            </div>
        </Link>
    )
}
