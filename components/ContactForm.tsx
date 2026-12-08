"use client"

import { useState } from "react"
import { CheckCircle2, Mail } from "lucide-react"
import toast from "react-hot-toast"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export function ContactForm() {
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [message, setMessage] = useState("")
    const [errors, setErrors] = useState<{ name?: string; email?: string; message?: string }>({})
    const [submittedPayload, setSubmittedPayload] = useState<{
        name: string
        email: string
        message: string
    } | null>(null)

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        const nextErrors: { name?: string; email?: string; message?: string } = {}
        const trimmedName = name.trim()
        const trimmedEmail = email.trim()
        const trimmedMessage = message.trim()

        if (trimmedName.length < 2) {
            nextErrors.name = "Please enter your name (at least 2 characters)."
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            nextErrors.email = "Please enter a valid email address."
        }
        if (trimmedMessage.length < 10) {
            nextErrors.message = "Please enter a message of at least 10 characters."
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors)
            toast.error("Please fix the highlighted fields.")
            return
        }

        setErrors({})
        setSubmittedPayload({
            name: trimmedName,
            email: trimmedEmail,
            message: trimmedMessage,
        })
        toast.success("Message prepared for email delivery.")
    }

    if (submittedPayload) {
        const subject = encodeURIComponent(`Blogify Contact from ${submittedPayload.name}`)
        const body = encodeURIComponent(
            `From: ${submittedPayload.name} (${submittedPayload.email})\n\n${submittedPayload.message}`
        )
        const mailtoHref = `mailto:support@blogify.com?subject=${subject}&body=${body}`

        return (
            <div className="space-y-5 text-center py-4">
                <div className="mx-auto w-11 h-11 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                    <h3 className="text-lg font-medium text-foreground">Message ready to send</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Open your email client below to send your message directly to support@blogify.com.
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button asChild className="flex-1 gap-2">
                        <a href={mailtoHref}>
                            <Mail className="w-4 h-4" />
                            Open Email Client
                        </a>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => {
                            setSubmittedPayload(null)
                            setName("")
                            setEmail("")
                            setMessage("")
                        }}
                    >
                        Send Another
                    </Button>
                </div>
            </div>
        )
    }

    return (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div>
                <Label htmlFor="name">Name</Label>
                <Input
                    type="text"
                    id="name"
                    autoComplete="name"
                    placeholder="Your Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    required
                />
                {errors.name && <p className="text-xs text-destructive mt-1.5">{errors.name}</p>}
            </div>

            <div>
                <Label htmlFor="email">Email</Label>
                <Input
                    type="email"
                    id="email"
                    autoComplete="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    required
                />
                {errors.email && <p className="text-xs text-destructive mt-1.5">{errors.email}</p>}
            </div>

            <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                    id="message"
                    rows={5}
                    placeholder="How can we help you?"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    aria-invalid={Boolean(errors.message)}
                    required
                />
                {errors.message && <p className="text-xs text-destructive mt-1.5">{errors.message}</p>}
            </div>

            <Button type="submit" className="w-full">
                Send Message
            </Button>
        </form>
    )
}
