import { Metadata } from "next"

export const metadata: Metadata = {
    title: "About Us",
    description: "Learn more about our blog platform and mission.",
}

export default function AboutPage() {
    return (
        <div className="max-w-3xl mx-auto py-8 sm:py-12">
            <article className="liquid-glass-reading rounded-[28px] sm:rounded-[32px] p-6 sm:p-10 md:p-12">
                <header className="mb-8 pb-6 border-b border-border/40">
                    <h1 className="font-heading text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-foreground">
                        About Us
                    </h1>
                </header>

                <div className="prose prose-lg dark:prose-invert max-w-none">
                <p className="text-lg text-muted-foreground mb-10 leading-relaxed">
                    A focused publishing platform built for developers and designers sharing essays, guides, and technical breakdowns.
                </p>

                <div className="space-y-10">
                    <section>
                        <h2 className="text-2xl font-medium text-foreground mb-3">Our Mission</h2>
                        <p className="text-muted-foreground leading-relaxed">
                            Provide a calm, readable space where technical writers and readers can focus on ideas without clutter.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-medium text-foreground mb-3">What We Offer</h2>
                        <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                            <li>Distraction-free writing and reading typography.</li>
                            <li>Draft, scheduled publishing, and saved reading lists.</li>
                            <li>Structured comments and topic filtering across posts.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-medium text-foreground mb-3">Join Us</h2>
                        <p className="text-muted-foreground leading-relaxed">
                            Create an account to publish articles, manage drafts, and curate posts in your personal reading list.
                        </p>
                    </section>
                </div>
                    </div>
            </article>
        </div>
    )
}
