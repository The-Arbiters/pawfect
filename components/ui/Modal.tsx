"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalProps {
    open: boolean;
    onClose: () => void;
    title?: string;
    children: React.ReactNode;
    size?: "sm" | "md" | "lg" | "xl";
}

const sizeMap = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
};

export default function Modal({ open, onClose, title, children, size = "md" }: ModalProps) {
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (open) document.body.style.overflow = "hidden";
        else document.body.style.overflow = "";
        return () => { document.body.style.overflow = ""; };
    }, [open]);

    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", handler);
        return () => document.removeEventListener("keydown", handler);
    }, [onClose]);

    if (!open) return null;

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" />

            {/* Panel */}
            <div
                className={[
                    "relative bg-white rounded-2xl shadow-2xl w-full overflow-hidden animate-in fade-in-0 zoom-in-95 duration-200",
                    sizeMap[size],
                ].join(" ")}
                role="dialog"
                aria-modal
                aria-labelledby={title ? "modal-title" : undefined}
            >
                {/* Header */}
                {title && (
                    <div className="flex items-center justify-between px-6 py-4 border-b border-line">
                        <h3 id="modal-title" className="text-lg font-semibold text-oxford font-heading m-0">
                            {title}
                        </h3>
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-lg hover:bg-soft-white text-muted hover:text-oxford transition-colors"
                            aria-label="Close"
                        >
                            <X size={18} />
                        </button>
                    </div>
                )}

                {/* Close without title */}
                {!title && (
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-soft-white text-muted hover:text-oxford transition-colors z-10"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                )}

                {/* Body */}
                <div className="overflow-y-auto max-h-[80vh] p-6">{children}</div>
            </div>
        </div>
    );
}
