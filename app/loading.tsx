import { Loader2 } from "lucide-react"

export default function Loading() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[70vh] w-full">
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="inline-flex items-center gap-2 font-heading text-2xl font-medium tracking-tight text-foreground">
                    <span className="w-2 h-2 rounded-[2px] bg-primary" aria-hidden="true" />
                    Blogify
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    <span>Loading content</span>
                </div>
            </div>
        </div>
    )
}
