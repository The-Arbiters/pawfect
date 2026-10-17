interface PillProps {
    children: React.ReactNode;
    color?: "blue" | "sky" | "green" | "yellow" | "red" | "gray" | "purple";
    size?: "sm" | "md";
    dot?: boolean;
}

const colorMap = {
    blue: "bg-oxford/10 text-oxford",
    sky: "bg-sky-50 text-sky-800 border border-sky-200/60 font-semibold",
    green: "bg-success/10 text-success",
    yellow: "bg-warning/10 text-warning",
    red: "bg-danger/10 text-danger",
    gray: "bg-muted/10 text-muted",
    purple: "bg-purple-100 text-purple-700",
};

const dotColorMap = {
    blue: "bg-oxford",
    sky: "bg-deep-sky",
    green: "bg-success",
    yellow: "bg-warning",
    red: "bg-danger",
    gray: "bg-muted",
    purple: "bg-purple-500",
};

export default function Pill({ children, color = "blue", size = "md", dot = false }: PillProps) {
    return (
        <span
            className={[
                "inline-flex items-center gap-1.5 rounded-full font-medium",
                colorMap[color],
                size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
            ].join(" ")}
        >
            {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColorMap[color]}`} />}
            {children}
        </span>
    );
}
