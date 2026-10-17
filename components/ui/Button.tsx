"use client";

import React from "react";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "xs" | "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
    fullWidth?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
    primary:
        "bg-oxford text-white hover:bg-ink active:scale-[.98] shadow-sm hover:shadow",
    secondary:
        "bg-deep-sky text-oxford font-bold hover:bg-[#38cbfb] active:scale-[.98] shadow-sm hover:shadow",
    outline:
        "border-2 border-oxford text-oxford bg-transparent hover:bg-oxford hover:text-white active:scale-[.98]",
    ghost: "bg-transparent text-oxford hover:bg-oxford/10 active:scale-[.98]",
    danger:
        "bg-danger text-white hover:bg-red-600 active:scale-[.98] shadow-sm",
};

const sizeClasses: Record<Size, string> = {
    xs: "px-2.5 py-1 text-xs rounded-md",
    sm: "px-3.5 py-1.5 text-sm rounded-lg",
    md: "px-5 py-2.5 text-sm rounded-xl",
    lg: "px-7 py-3.5 text-base rounded-xl",
};

export default function Button({
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    children,
    disabled,
    className = "",
    ...props
}: ButtonProps) {
    return (
        <button
            disabled={disabled || loading}
            className={[
                "inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-sky focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none",
                variantClasses[variant],
                sizeClasses[size],
                fullWidth ? "w-full" : "",
                className,
            ]
                .filter(Boolean)
                .join(" ")}
            {...props}
        >
            {loading ? (
                <svg
                    className="animate-spin h-4 w-4 shrink-0"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                >
                    <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                    />
                    <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                </svg>
            ) : (
                leftIcon && <span className="shrink-0">{leftIcon}</span>
            )}
            {children}
            {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
        </button>
    );
}
