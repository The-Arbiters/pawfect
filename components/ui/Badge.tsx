interface BadgeProps {
    children: React.ReactNode;
    variant?: "solid" | "outline";
    color?: "oxford" | "sky" | "success" | "warning" | "danger" | "neutral";
}

const solidMap = {
    oxford: "bg-oxford text-white",
    sky: "bg-deep-sky text-oxford font-bold",
    success: "bg-success text-white",
    warning: "bg-warning text-white",
    danger: "bg-danger text-white",
    neutral: "bg-muted text-white",
};

const outlineMap = {
    oxford: "border border-oxford text-oxford",
    sky: "border border-sky-300 text-sky-800 bg-sky-50 font-semibold",
    success: "border border-emerald-300 text-emerald-800 bg-emerald-50",
    warning: "border border-amber-300 text-amber-800 bg-amber-50",
    danger: "border border-rose-300 text-rose-800 bg-rose-50",
    neutral: "border border-line text-muted bg-soft-white",
};

export default function Badge({ children, variant = "solid", color = "oxford" }: BadgeProps) {
    return (
        <span
            className={[
                "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold",
                variant === "solid" ? solidMap[color] : outlineMap[color],
            ].join(" ")}
        >
            {children}
        </span>
    );
}
