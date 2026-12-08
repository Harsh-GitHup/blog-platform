import { PostStatus } from "@prisma/client"
import { formatShortDate } from "@/lib/utils"

interface PostStatusBadgeProps {
    status: PostStatus | string
    scheduledPublishAt?: Date | string | null
}

const STATUS_STYLES: Record<string, string> = {
    PUBLISHED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
    SCHEDULED: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400",
    DRAFT: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
}

export function PostStatusBadge({ status, scheduledPublishAt }: PostStatusBadgeProps) {
    const style = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT

    return (
        <div className="inline-flex flex-col gap-0.5">
            <span
                className={`inline-flex w-fit items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}
            >
                {status}
            </span>
            {status === PostStatus.SCHEDULED && scheduledPublishAt && (
                <span className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                    {formatShortDate(scheduledPublishAt)}
                </span>
            )}
        </div>
    )
}
