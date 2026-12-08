import sanitizeHtml from "sanitize-html"

const POST_CONTENT_SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: {
        a: [
            "href",
            { name: "target", values: ["_blank", "_self"] },
            "rel",
        ],
        img: ["src", "alt", "title", "width", "height", "loading"],
        code: ["class"],
        pre: ["class"],
    },
    allowedClasses: {
        code: [/^language-[a-z0-9-]+$/i],
        pre: [/^language-[a-z0-9-]+$/i],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
        img: ["http", "https"],
        a: ["http", "https", "mailto"],
    },
    allowedSchemesAppliedToAttributes: ["href", "src", "cite"],
    allowProtocolRelative: false,
    transformTags: {
        a: (tagName, attribs) => ({
            tagName,
            attribs: {
                ...attribs,
                rel: "noopener noreferrer",
            },
        }),
    },
}

/**
 * Sanitizes rich-text post HTML before persistence so unsafe tags, event handlers,
 * and dangerous URI schemes cannot execute when rendered.
 */
export function sanitizePostContent(content: string): string {
    return sanitizeHtml(content, POST_CONTENT_SANITIZE_OPTIONS)
}
