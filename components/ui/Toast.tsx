"use client";

import { useEffect, useState } from "react";
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastProps {
    message: string;
    type?: ToastType;
    duration?: number;
    onClose?: () => void;
}

const iconMap = {
    success: <CheckCircle size={18} className="text-success" />,
    error: <AlertCircle size={18} className="text-danger" />,
    info: <Info size={18} className="text-deep-sky" />,
    warning: <AlertTriangle size={18} className="text-warning" />,
};

const bgMap = {
    success: "border-l-4 border-success",
    error: "border-l-4 border-danger",
    info: "border-l-4 border-deep-sky",
    warning: "border-l-4 border-warning",
};

export default function Toast({ message, type = "info", duration = 4000, onClose }: ToastProps) {
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const t = setTimeout(() => {
            setVisible(false);
            onClose?.();
        }, duration);
        return () => clearTimeout(t);
    }, [duration, onClose]);

    if (!visible) return null;

    return (
        <div
            className={[
                "flex items-start gap-3 bg-white rounded-xl shadow-lg px-4 py-3 min-w-72 max-w-sm",
                bgMap[type],
            ].join(" ")}
        >
            <span className="mt-0.5 shrink-0">{iconMap[type]}</span>
            <p className="flex-1 text-sm text-text font-medium leading-snug">{message}</p>
            <button
                onClick={() => { setVisible(false); onClose?.(); }}
                className="mt-0.5 shrink-0 text-muted hover:text-text transition-colors"
                aria-label="Dismiss"
            >
                <X size={16} />
            </button>
        </div>
    );
}

// ─── Toast Container + Hook ───────────────────────────────────────────────────

interface ToastItem {
    id: string;
    message: string;
    type: ToastType;
}

import { createContext, useContext, useCallback } from "react";

const ToastContext = createContext<{
    addToast: (message: string, type?: ToastType) => void;
} | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const addToast = useCallback((message: string, type: ToastType = "info") => {
        const id = Math.random().toString(36).slice(2);
        setToasts((prev) => [...prev, { id, message, type }]);
    }, []);

    const removeToast = (id: string) =>
        setToasts((prev) => prev.filter((t) => t.id !== id));

    return (
        <ToastContext.Provider value={{ addToast }}>
            {children}
            <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
                {toasts.map((t) => (
                    <Toast key={t.id} message={t.message} type={t.type} onClose={() => removeToast(t.id)} />
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used within ToastProvider");
    return ctx;
}
