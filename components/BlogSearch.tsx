"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState, useEffect, useRef, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"

interface SearchCategory {
    id: string
    name: string
}

export default function BlogSearch({ categories }: { categories: SearchCategory[] }) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const urlQuery = searchParams.get("q") || ""
    const urlCategory = searchParams.get("category") || "all"

    const [query, setQuery] = useState(urlQuery)
    const [categoryName, setCategoryName] = useState(urlCategory)
    const [, startTransition] = useTransition()
    const lastExternalQueryRef = useRef(urlQuery)

    // Keep local input and category synchronized when navigation resets searchParams externally (e.g. clicking Explore).
    useEffect(() => {
        if (urlQuery !== lastExternalQueryRef.current) {
            lastExternalQueryRef.current = urlQuery
            setQuery(urlQuery)
        }
        setCategoryName(urlCategory)
    }, [urlQuery, urlCategory])

    const createQueryString = useCallback(
        (name: string, value: string) => {
            const params = new URLSearchParams(searchParams.toString())
            if (value) {
                params.set(name, value)
            } else {
                params.delete(name)
            }
            return params.toString()
        },
        [searchParams]
    )

    // Debounced search (only push when input differs from current URL query)
    useEffect(() => {
        if (query === urlQuery) return

        const timeoutId = setTimeout(() => {
            lastExternalQueryRef.current = query
            startTransition(() => {
                router.push(`/blog?${createQueryString("q", query)}`)
            })
        }, 500)
        return () => clearTimeout(timeoutId)
    }, [query, urlQuery, router, createQueryString])

    const handleCategoryChange = (val: string) => {
        setCategoryName(val)
        startTransition(() => {
            router.push(`/blog?${createQueryString("category", val !== 'all' ? val : '')}`)
        })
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
