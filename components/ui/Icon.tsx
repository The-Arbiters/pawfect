"use client";

import * as LucideIcons from "lucide-react";
import type { LucideProps } from "lucide-react";

interface IconProps extends LucideProps {
    name: string;
}

export default function Icon({ name, size = 20, ...props }: IconProps) {
    const icons = LucideIcons as unknown as Record<string, React.ComponentType<LucideProps>>;
    const LucideIcon = icons[name];
    if (!LucideIcon) {
        return <span className="inline-block w-5 h-5 rounded bg-line" />;
    }
    return <LucideIcon size={size} {...props} />;
}
