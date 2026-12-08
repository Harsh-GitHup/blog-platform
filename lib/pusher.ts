import PusherServer from "pusher"
import PusherClient from "pusher-js"

function isConfiguredEnv(value: string | undefined): value is string {
    return Boolean(value && value.trim() !== "" && !value.trim().startsWith("your_"))
}

const pusherAppId = process.env.PUSHER_APP_ID
const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY
const pusherSecret = process.env.PUSHER_SECRET
const pusherCluster = isConfiguredEnv(process.env.NEXT_PUBLIC_PUSHER_CLUSTER)
    ? process.env.NEXT_PUBLIC_PUSHER_CLUSTER.trim()
    : "us2"

// Server-side Pusher instance
export const pusherServer: PusherServer | null = (
    isConfiguredEnv(pusherAppId) &&
    isConfiguredEnv(pusherKey) &&
    isConfiguredEnv(pusherSecret)
)
    ? new PusherServer({
        appId: pusherAppId.trim(),
        key: pusherKey.trim(),
        secret: pusherSecret.trim(),
        cluster: pusherCluster,
        useTLS: true,
    })
    : null

// Client-side Pusher instance
export const pusherClient: PusherClient | null = (
    typeof window !== "undefined" &&
    isConfiguredEnv(pusherKey)
)
    ? new PusherClient(pusherKey.trim(), {
        cluster: pusherCluster,
    })
    : null
