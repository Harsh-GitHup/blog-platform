import { useId } from "react"
import { cn } from "@/lib/utils"

interface BrandLogoProps {
    className?: string
}

export function BrandLogo({ className }: BrandLogoProps) {
    const clipId = useId()

    return (
        <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
            <svg
                width="28"
                height="28"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="h-7 w-7 shrink-0"
            >
                <defs>
                    <clipPath id={clipId}>
                        <rect x="1" y="1" width="30" height="30" rx="8" />
                    </clipPath>
                </defs>
                <g clipPath={`url(#${clipId})`}>
                    <rect x="1" y="1" width="30" height="30" className="fill-foreground" />
                    <path d="M 22 1 H 31 V 10 L 22 1 Z" className="fill-primary" />
                    <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M 9.5 7.5 H 16.8 C 19.6 7.5 21.6 9.2 21.6 11.6 C 21.6 13.3 20.5 14.7 18.8 15.35 C 21.0 16.0 22.5 17.7 22.5 20.0 C 22.5 22.6 20.2 24.5 17.2 24.5 H 9.5 V 7.5 Z M 12.8 10.1 V 14.3 H 16.3 C 17.6 14.3 18.4 13.45 18.4 12.2 C 18.4 10.95 17.6 10.1 16.3 10.1 H 12.8 Z M 12.8 16.7 V 21.9 H 16.9 C 18.4 21.9 19.3 20.9 19.3 19.3 C 19.3 17.7 18.4 16.7 16.9 16.7 H 12.8 Z"
                        className="fill-background"
                    />
                </g>
            </svg>
            <span className="font-heading text-[21px] font-semibold tracking-[-0.025em] leading-none text-foreground">
                Blogify
            </span>
        </span>
    )
}
