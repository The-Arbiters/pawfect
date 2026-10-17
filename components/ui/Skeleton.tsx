interface SkeletonProps {
    className?: string;
    variant?: "rect" | "circle" | "text";
    lines?: number;
}

export default function Skeleton({ className = "", variant = "rect", lines = 1 }: SkeletonProps) {
    const base = "animate-pulse bg-gradient-to-r from-line via-soft-white to-line bg-[length:200%_100%]";

    if (variant === "circle") {
        return <span className={`block rounded-full ${base} ${className}`} />;
    }

    if (variant === "text") {
        return (
            <div className="space-y-2">
                {Array.from({ length: lines }).map((_, i) => (
                    <span
                        key={i}
                        className={`block rounded ${base} h-4 ${i === lines - 1 && lines > 1 ? "w-3/4" : "w-full"}`}
                    />
                ))}
            </div>
        );
    }

    return <span className={`block rounded-xl ${base} ${className}`} />;
}

// ─── Card skeleton preset ─────────────────────────────────────────────────────

export function CardSkeleton() {
    return (
        <div className="bg-white rounded-2xl p-5 space-y-4 border border-line">
            <div className="flex items-center gap-3">
                <Skeleton variant="circle" className="w-12 h-12" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                </div>
            </div>
            <Skeleton variant="text" lines={3} />
            <Skeleton className="h-10 w-32" />
        </div>
    );
}
