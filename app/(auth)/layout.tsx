import Logo from "@/components/ui/Logo";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-soft-white flex flex-col justify-between">
      <header className="p-6 max-w-7xl mx-auto w-full flex items-center justify-between">
        <Logo size="md" />
        <Link href="/" className="text-sm font-semibold text-oxford/70 hover:text-oxford">
          ← Back to Pawfect
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-4">
        {children}
      </main>
      <footer className="p-6 text-center text-xs text-muted">
        © 2025 Pawfect Platform · Secure Cognito-backed RBAC Authentication
      </footer>
    </div>
  );
}
