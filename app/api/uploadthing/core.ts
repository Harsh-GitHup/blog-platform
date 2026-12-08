import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const f = createUploadthing();

export const ourFileRouter = {
    imageUploader: f({
        "image/png": { maxFileSize: "4MB", maxFileCount: 1 },
        "image/jpeg": { maxFileSize: "4MB", maxFileCount: 1 },
        "image/webp": { maxFileSize: "4MB", maxFileCount: 1 },
        "image/gif": { maxFileSize: "4MB", maxFileCount: 1 },
    })
        .middleware(async () => {
            const session = await getServerSession(authOptions);
            if (!session?.user?.id) {
                throw new UploadThingError({ code: "FORBIDDEN", message: "Unauthorized" });
            }
            return { userId: session.user.id };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            console.log("file url", file.ufsUrl);
            console.log("Uploaded by user ID:", metadata.userId);
            return { url: file.ufsUrl, ufsUrl: file.ufsUrl };
        }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
