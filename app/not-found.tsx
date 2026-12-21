import Link from "next/link"
import { Button } from "@/components/ui/button"
import { FileQuestion } from "lucide-react"

export default function NotFound() {
    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-4">
            <div className="liquid-glass-reading rounded-[28px] sm:rounded-[32px] p-8 sm:p-10 max-w-md w-full text-center space-y-6">
                <div className="flex flex-col items-center gap-4">
                    <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium tracking-wide">
                        404 · Not Found
                    </span>
                    <div className="h-14 w-14 liquid-glass text-primary rounded-2xl flex items-center justify-center">
                        <FileQuestion className="h-6 w-6" strokeWidth={1.75} />
                    </div>
                </div>

                <div className="space-y-2">
                    <h2 className="font-heading text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-foreground">
                        Page Not Found
                    </h2>
                    <p className="text-muted-foreground text-sm leading-relaxed max-w-xs mx-auto">
                        The requested page could not be found or has been moved.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1 justify-center">
                    <Button variant="default" asChild className="rounded-full h-11 px-6 flex-1 sm:flex-initial">
                        <Link href="/">Return to Home</Link>
                    </Button>
                    <Button variant="outline" asChild className="rounded-full h-11 px-6 flex-1 sm:flex-initial">
                        <Link href="/blog">Explore Articles</Link>
                    </Button>
                </div>
            </div>
        </div>
    )
}
