import Link from "next/link"
import { Button } from "@/components/ui/button"
import { FileQuestion } from "lucide-react"

export default function NotFound() {
    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-4">
            <div className="bg-card border border-border rounded-xl p-8 max-w-md w-full text-center space-y-6">
                <div className="flex justify-center">
                    <div className="h-12 w-12 bg-primary/15 text-primary rounded-lg flex items-center justify-center">
                        <FileQuestion className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                </div>

                <div className="space-y-2">
                    <h2 className="font-heading text-2xl font-medium text-foreground">Page Not Found</h2>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                        The requested page could not be found or has been moved.
                    </p>
                </div>

                <Button variant="default" asChild className="w-full">
                    <Link href="/">Return to Home</Link>
                </Button>
            </div>
        </div>
    )
}
