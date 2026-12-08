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
            <div className="bg-card border border-border rounded-xl p-8 max-w-md w-full text-center space-y-6">
                <div className="flex justify-center">
                    <div className="h-12 w-12 bg-destructive/15 text-destructive rounded-lg flex items-center justify-center">
                        <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                </div>

                <div className="space-y-2">
                    <h2 className="font-heading text-2xl font-medium text-foreground">Something went wrong</h2>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                        An unexpected error occurred while loading this page.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Button
                        onClick={() => reset()}
                        variant="default"
                        className="gap-2"
                    >
                        <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                        Try again
                    </Button>
                    <Button variant="outline" asChild className="w-full sm:w-auto">
                        <Link href="/">Go back home</Link>
                    </Button>
                </div>
            </div>
        </div>
    )
}
