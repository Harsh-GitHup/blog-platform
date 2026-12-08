"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState, useEffect, useRef, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import type { PostWithRelations } from "@/components/PostCard"

export interface SearchCategory {
    id: string
    name: string
}

interface BlogSearchProps {
    categories: SearchCategory[]
    onResults?: (posts: PostWithRelations[]) => void
    onLoadingChange?: (loading: boolean) => void
}

export default function BlogSearch({
    categories,
    onResults,
    onLoadingChange,
}: BlogSearchProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const urlQuery = searchParams.get("q") || ""
    const urlCategory = searchParams.get("category") || "all"

    const [query, setQuery] = useState(urlQuery)
    const [activeQuery, setActiveQuery] = useState(urlQuery)
    const [categoryName, setCategoryName] = useState(urlCategory)
    const [, startTransition] = useTransition()
    const lastExternalQueryRef = useRef(urlQuery)
    const shouldFetchRef = useRef(false)

    // Keep local input and category synchronized when navigation resets searchParams externally (e.g. clicking Explore).
    useEffect(() => {
        if (urlQuery !== lastExternalQueryRef.current) {
            lastExternalQueryRef.current = urlQuery
            shouldFetchRef.current = Boolean(onResults)
            setQuery(urlQuery)
            setActiveQuery(urlQuery)
        }
        setCategoryName((prev) => {
            if (prev !== urlCategory) {
                shouldFetchRef.current = Boolean(onResults)
            }
            return urlCategory
        })
    }, [urlQuery, urlCategory, onResults])

    const buildSearchParams = useCallback(
        (nextQuery: string, nextCategory: string) => {
            const params = new URLSearchParams(searchParams.toString())
            if (nextQuery) {
                params.set("q", nextQuery)
            } else {
                params.delete("q")
            }
            if (nextCategory && nextCategory !== "all") {
                params.set("category", nextCategory)
            } else {
                params.delete("category")
            }
            return params.toString()
        },
        [searchParams]
    )

    const syncUrl = useCallback(
        (nextUrl: string) => {
            if (onResults) {
                if (typeof window !== "undefined") {
                    window.history.replaceState(null, "", nextUrl)
                }
                return
            }
            startTransition(() => {
                router.push(nextUrl)
            })
        },
        [onResults, router]
    )

    // Debounced query update
    useEffect(() => {
        if (query === urlQuery && query === activeQuery) return

        const timeoutId = setTimeout(() => {
            lastExternalQueryRef.current = query
            shouldFetchRef.current = Boolean(onResults)
            setActiveQuery(query)
            syncUrl(`/blog?${buildSearchParams(query, categoryName)}`)
        }, 500)
        return () => clearTimeout(timeoutId)
    }, [query, activeQuery, urlQuery, categoryName, onResults, syncUrl, buildSearchParams])

    // Fetch filtered posts with AbortController so stale responses never overwrite newer queries
    useEffect(() => {
        if (!onResults || !shouldFetchRef.current) return

        const ctrl = new AbortController()
        const params = new URLSearchParams()
        if (activeQuery) params.set("q", activeQuery)
        if (categoryName && categoryName !== "all") params.set("category", categoryName)

        onLoadingChange?.(true)
        fetch(`/api/posts?${params.toString()}`, { signal: ctrl.signal })
            .then((res) => {
                if (!res.ok) throw new Error("Failed to fetch articles")
                return res.json()
            })
            .then((data) => {
                onResults(Array.isArray(data.posts) ? data.posts : [])
            })
            .catch((error: unknown) => {
                if (error instanceof Error && error.name === "AbortError") return
                console.error("BLOG_SEARCH_ERROR:", error)
            })
            .finally(() => {
                if (!ctrl.signal.aborted) {
                    onLoadingChange?.(false)
                }
            })

        return () => ctrl.abort()
    }, [activeQuery, categoryName, onResults, onLoadingChange])

    const handleCategoryChange = (val: string) => {
        shouldFetchRef.current = Boolean(onResults)
        setCategoryName(val)
        lastExternalQueryRef.current = query
        setActiveQuery(query)
        syncUrl(`/blog?${buildSearchParams(query, val)}`)
    }

    return (
        <div className="w-full max-w-2xl mx-auto mb-10 space-y-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <Input
                    type="text"
                    aria-label="Search articles"
                    placeholder="Search articles"
                    className="pl-10 h-11 rounded-lg bg-card dark:bg-card"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
            </div>

            {categories.length > 0 && (
                <div className="flex flex-wrap gap-2 justify-center">
                    <button
                        type="button"
                        onClick={() => handleCategoryChange("all")}
                        className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            categoryName === "all"
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                        }`}
                    >
                        All
                    </button>
                    {categories.map((cat) => (
                        <button
                            type="button"
                            key={cat.id}
                            onClick={() => handleCategoryChange(cat.name)}
                            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                categoryName === cat.name
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                            }`}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
