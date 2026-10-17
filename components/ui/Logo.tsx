import Link from "next/link";

interface LogoProps {
    size?: "sm" | "md" | "lg";
    href?: string;
    white?: boolean;
}

const sizeMap = {
    sm: { text: "text-lg", paw: 18 },
    md: { text: "text-2xl", paw: 24 },
    lg: { text: "text-4xl", paw: 36 },
};

function PawIcon({ size, white }: { size: number; white?: boolean }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            {/* Main pad */}
            <ellipse cx="32" cy="42" rx="16" ry="13" fill={white ? "#fff" : "#002147"} />
            {/* Top left toe */}
            <ellipse cx="14" cy="28" rx="6" ry="8" fill={white ? "#fff" : "#00BFFE"} />
            {/* Top right toe */}
            <ellipse cx="50" cy="28" rx="6" ry="8" fill={white ? "#fff" : "#00BFFE"} />
            {/* Center left toe */}
            <ellipse cx="22" cy="22" rx="6" ry="7.5" fill={white ? "#fff" : "#002147"} />
            {/* Center right toe */}
            <ellipse cx="42" cy="22" rx="6" ry="7.5" fill={white ? "#fff" : "#002147"} />
        </svg>
    );
}

export default function Logo({ size = "md", href = "/", white = false }: LogoProps) {
    const { text, paw } = sizeMap[size];
    const content = (
        <span className={`inline-flex items-center gap-2 font-heading font-bold ${text} ${white ? "text-white" : "text-oxford"}`}>
            <PawIcon size={paw} white={white} />
            Paw<span className={white ? "text-light-sky" : "text-deep-sky"}>fect</span>
        </span>
    );
    return href ? (
        <Link href={href} className="flex items-center no-underline">
            {content}
        </Link>
    ) : (
        <span className="flex items-center">{content}</span>
    );
}
