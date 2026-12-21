import { Metadata } from "next"
import { Mail, MapPin, Phone } from "lucide-react"
import { Card } from "@/components/ui/card"
import { ContactForm } from "@/components/ContactForm"

export const metadata: Metadata = {
    title: "Contact Us",
    description: "Get in touch with the Blogify team.",
}

export default function ContactPage() {
    return (
        <div className="max-w-4xl mx-auto py-8 sm:py-12">
            <div className="mb-12 space-y-2">
                <h1 className="font-heading text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-foreground">Contact Us</h1>
                <p className="text-base text-muted-foreground max-w-2xl">
                    Questions, feedback, or support inquiries. Fill out the form or reach out by email.
                </p>
            </div>

            <div className="grid md:grid-cols-2 gap-10 lg:gap-12">
                {/* Contact Information */}
                <div>
                    <h2 className="text-xl font-medium text-foreground mb-4">Get in Touch</h2>
                    <p className="text-sm text-muted-foreground mb-8 leading-relaxed">
                        Have a question about publishing or account access? Reach out directly using the details below.
                    </p>

                    <div className="space-y-5">
                        <div className="flex items-center gap-4 text-muted-foreground group">
                            <div className="liquid-glass p-3 rounded-2xl text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                <Mail className="w-5 h-5" strokeWidth={1.75} />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-foreground">Email</p>
                                <a href="mailto:support@blogify.com" className="text-sm hover:text-primary transition-colors">support@blogify.com</a>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 text-muted-foreground group">
                            <div className="liquid-glass p-3 rounded-2xl text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                <MapPin className="w-5 h-5" strokeWidth={1.75} />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-foreground">Office</p>
                                <p className="text-sm">123 Writing Street, Tech City, 10011</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 text-muted-foreground group">
                            <div className="liquid-glass p-3 rounded-2xl text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                <Phone className="w-5 h-5" strokeWidth={1.75} />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-foreground">Phone</p>
                                <p className="text-sm">+1 (555) 123-4567</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Contact Form */}
                <Card className="p-6 sm:p-8 rounded-[28px]">
                    <ContactForm />
                </Card>
            </div>
        </div>
    )
}
