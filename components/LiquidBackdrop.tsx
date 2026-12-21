export function LiquidBackdrop() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 overflow-x-clip overflow-y-hidden"
        >
            <div
                className="absolute -top-36 -left-24 h-[34rem] w-[34rem] rounded-[42%_58%_63%_37%/45%_41%_59%_55%]"
                style={{ background: "radial-gradient(circle, var(--blob-a) 0%, transparent 70%)" }}
            />
            <div
                className="absolute top-[28%] -right-28 h-[30rem] w-[30rem] rounded-[58%_42%_38%_62%/52%_64%_36%_48%]"
                style={{ background: "radial-gradient(circle, var(--blob-b) 0%, transparent 70%)" }}
            />
            <div
                className="hidden md:block absolute -bottom-40 left-1/3 h-[32rem] w-[32rem] rounded-[48%_52%_67%_33%/39%_56%_44%_61%]"
                style={{ background: "radial-gradient(circle, var(--blob-c) 0%, transparent 70%)" }}
            />
        </div>
    )
}
