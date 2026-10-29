"use client";

import Link from "next/link";
import { Home, ArrowLeft } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-soft-white flex flex-col items-center justify-center px-4 text-center">
            {/* Logo */}
            <div className="mb-8">
                <Logo size="lg" />
            </div>

            {/* 404 illustration */}
            <div className="relative mb-8">
                <div className="text-[120px] sm:text-[160px] font-black text-oxford/10 font-heading leading-none select-none">
                    404
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-8xl">🐾</div>
                </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-oxford font-heading mb-4">
                Page not found
            </h1>
            <p className="text-muted text-lg mb-8 max-w-md">
                Looks like this page wandered off! Let's get you back to safety.
            </p>

            <div className="flex flex-wrap gap-4 justify-center">
                <Link href="/">
                    <Button variant="primary" size="lg" leftIcon={<Home size={18} />}>
                        Go home
                    </Button>
                </Link>
                <Button
                    variant="outline"
                    size="lg"
                    leftIcon={<ArrowLeft size={18} />}
                    onClick={() => window.history.back()}
                >
                    Go back
                </Button>
            </div>
        </div>
    );
}
