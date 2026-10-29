"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";

export default function ErrorPage({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("App error:", error);
    }, [error]);

    return (
        <div className="min-h-screen bg-soft-white flex flex-col items-center justify-center px-4 text-center">
            <div className="mb-8">
                <Logo size="lg" />
            </div>

            <div className="text-7xl mb-6">😿</div>

            <h1 className="text-3xl sm:text-4xl font-bold text-oxford font-heading mb-4">
                Something went wrong
            </h1>
            <p className="text-muted text-lg mb-3 max-w-md">
                We hit an unexpected error. Our team has been notified and we're working to fix it.
            </p>
            {error.digest && (
                <p className="text-xs text-muted mb-8 font-mono bg-soft-white border border-line px-3 py-1.5 rounded-lg">
                    Error ID: {error.digest}
                </p>
            )}

            <div className="flex flex-wrap gap-4 justify-center">
                <Button
                    variant="primary"
                    size="lg"
                    leftIcon={<RefreshCw size={18} />}
                    onClick={reset}
                >
                    Try again
                </Button>
                <Link href="/">
                    <Button variant="outline" size="lg" leftIcon={<Home size={18} />}>
                        Go home
                    </Button>
                </Link>
            </div>
        </div>
    );
}
