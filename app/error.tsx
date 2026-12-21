"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { AlertCircle, RefreshCw } from "lucide-react"

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error(error)
    }, [error])

    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-4">
            <div className="liquid-glass-reading rounded-[28px] sm:rounded-[32px] p-8 sm:p-10 max-w-md w-full text-center space-y-6">
                <div className="flex flex-col items-center gap-4">
                    <span className="inline-flex items-center rounded-full bg-destructive/10 text-destructive px-3 py-1 text-xs font-medium tracking-wide">
                        Error · Unexpected
                    </span>
                    <div className="h-14 w-14 liquid-glass text-destructive rounded-2xl flex items-center justify-center">
                        <AlertCircle className="h-6 w-6" strokeWidth={1.75} />
                    </div>
                </div>

                <div className="space-y-2">
                    <h2 className="font-heading text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-foreground">
                        Something went wrong
                    </h2>
                    <p className="text-muted-foreground text-sm leading-relaxed max-w-xs mx-auto">
                        An unexpected error occurred while loading this page.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1 justify-center">
                    <Button
                        onClick={() => reset()}
                        variant="default"
                        className="gap-2 rounded-full h-11 px-6 flex-1 sm:flex-initial"
                    >
                        <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                        Try again
                    </Button>
                    <Button variant="outline" asChild className="rounded-full h-11 px-6 flex-1 sm:flex-initial">
                        <Link href="/">Go back home</Link>
                    </Button>
                </div>
            </div>
        </div>
    )
}
