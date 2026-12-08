"use client"

import { useEffect, useState, type ReactNode } from "react"
import Image, { type ImageProps } from "next/image"
import { isRenderableImageSrc, shouldUnoptimizeImage } from "@/lib/utils"

interface FallbackImageProps extends Omit<ImageProps, "src"> {
    src: string | null | undefined
    fallback: ReactNode
}

export default function FallbackImage({
    src,
    fallback,
    alt,
    unoptimized,
    onError,
    ...rest
}: FallbackImageProps) {
    const [hasError, setHasError] = useState(false)

    useEffect(() => {
        setHasError(false)
    }, [src])

    if (!isRenderableImageSrc(src) || hasError) {
        return <>{fallback}</>
    }

    return (
        <Image
            {...rest}
            src={src}
            alt={alt}
            unoptimized={unoptimized ?? shouldUnoptimizeImage(src)}
            onError={(event) => {
                setHasError(true)
                onError?.(event)
            }}
        />
    )
}
