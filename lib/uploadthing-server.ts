export async function deleteUploadThingFiles(keys: string[]): Promise<void> {
    const uniqueKeys = Array.from(new Set(keys.filter(Boolean)))
    if (uniqueKeys.length === 0) return

    try {
        const { UTApi } = await import("uploadthing/server")
        const utapi = new UTApi()
        await utapi.deleteFiles(uniqueKeys)
    } catch (error) {
        console.error("UPLOADTHING_CLEANUP_ERROR:", error)
    }
}
