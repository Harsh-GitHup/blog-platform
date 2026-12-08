// lib/utils.ts
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export function formatShortDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function parseFuturePublishTimestamp(
  value: Date | string,
  now = new Date()
): { valid: true; date: Date } | { valid: false; error: string } {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return { valid: false, error: "Invalid scheduled publish timestamp" }
  }
  if (date.getTime() <= now.getTime()) {
    return { valid: false, error: "Scheduled publish time must be in the future" }
  }
  return { valid: true, date }
}

/**
 * Formats a Date into local `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">` without UTC shift.
 */
export function toDateTimeLocalValue(value: Date | string | null | undefined): string {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function calculateReadingTime(content: string) {
  const wordsPerMinute = 200
  const words = content.trim().split(/\s+/).length
  const time = Math.ceil(words / wordsPerMinute)
  return time
}

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i

export function isValidObjectId(id: unknown): id is string {
  return typeof id === "string" && OBJECT_ID_REGEX.test(id)
}

export const UT_URL_KEY_REGEX = /(?:utfs\.io|\.ufs\.sh)\/f\/([a-zA-Z0-9._-]+)/
export const UT_URL_KEY_GLOBAL_REGEX = /(?:utfs\.io|\.ufs\.sh)\/f\/([a-zA-Z0-9._-]+)/g

export function extractUploadThingKey(url: string | null | undefined): string | null {
  if (!url) return null
  const match = url.match(UT_URL_KEY_REGEX)
  return match ? match[1] : null
}

export function extractUploadThingKeysFromHtml(html: string | null | undefined): string[] {
  if (!html) return []
  const keys = new Set<string>()
  for (const match of html.matchAll(UT_URL_KEY_GLOBAL_REGEX)) {
    keys.add(match[1])
  }
  return Array.from(keys)
}

const CONFIGURED_IMAGE_HOSTS = new Set([
  "utfs.io",
  "lh3.googleusercontent.com",
  "avatars.githubusercontent.com",
  "images.unsplash.com",
  "i.pravatar.cc",
])

export function isRenderableImageSrc(src: unknown): src is string {
  if (typeof src !== "string") return false
  const trimmed = src.trim()
  if (!trimmed) return false
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

export function shouldUnoptimizeImage(src: string): boolean {
  if (process.env.NODE_ENV === "development") return true
  if (src.startsWith("/")) return false
  try {
    const { hostname } = new URL(src)
    if (CONFIGURED_IMAGE_HOSTS.has(hostname)) return false
    if (hostname.endsWith(".ufs.sh")) return false
    return true
  } catch {
    return true
  }
}