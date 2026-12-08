import { Skeleton } from "@/components/ui/skeleton"

export default function PostLoading() {
    return (
        <article className="max-w-3xl mx-auto py-8">
            <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-8">
                <div className="flex-1 space-y-3">
                    <Skeleton className="h-6 w-24 rounded-md" />
                    <Skeleton className="h-10 md:h-12 w-4/5" />
                    <Skeleton className="h-10 md:h-12 w-2/3" />
                </div>

                <div className="flex flex-col items-start md:items-end gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="space-y-1.5">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-3 w-12 ml-auto" />
                        </div>
                        <Skeleton className="h-11 w-11 rounded-full" />
                    </div>
                    <Skeleton className="h-3 w-36" />
                </div>
            </div>

            <Skeleton className="w-full aspect-video rounded-xl mb-10" />

            <div className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
            </div>
        </article>
    )
}
