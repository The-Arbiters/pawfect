"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShoppingCart, Menu, X } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

const navLinks = [
  { label: "Services", href: "/services" },
  { label: "Marketplace", href: "/marketplace" },
  { label: "Education", href: "/education" },
  { label: "News & Events", href: "/news-events" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading, dashboardPath, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartCount] = useState(2);

  const handleSignOut = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/login");
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-line">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
        {/* Logo */}
        <Logo size="md" />

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-1 list-none m-0 p-0">
          <li>
            <Link
              href="/"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive("/") ? "text-oxford bg-soft-white" : "text-text hover:text-oxford hover:bg-soft-white"}`}
            >
              Home
            </Link>
          </li>
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive(link.href) ? "text-oxford bg-soft-white" : "text-text hover:text-oxford hover:bg-soft-white"}`}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Desktop right */}
        <div className="hidden md:flex items-center gap-3">
          {/* Cart */}
          <Link
            href="/marketplace"
            className="relative p-2 rounded-lg hover:bg-soft-white text-muted hover:text-oxford transition-colors"
            aria-label="Shopping cart"
          >
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-deep-sky text-oxford text-xs rounded-full w-4.5 h-4.5 flex items-center justify-center font-bold leading-none shadow-sm">
                {cartCount}
              </span>
            )}
          </Link>
          {!isLoading && isAuthenticated ? (
            <>
              <Link href={dashboardPath}>
                <Button variant="primary" size="sm">My Portal</Button>
              </Link>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="outline" size="sm">Log in</Button>
              </Link>
              <Link href="/signup">
                <Button variant="primary" size="sm">Sign up free</Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-soft-white text-oxford"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-line px-4 pb-5 pt-3 space-y-1">
          <Link
            href="/"
            className={`block px-4 py-2.5 rounded-xl text-sm font-medium ${isActive("/") ? "bg-soft-white text-oxford" : "text-text hover:bg-soft-white"}`}
            onClick={() => setMobileOpen(false)}
          >
            Home
          </Link>
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`block px-4 py-2.5 rounded-xl text-sm font-medium ${isActive(link.href) ? "bg-soft-white text-oxford" : "text-text hover:bg-soft-white"}`}
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="flex gap-3 pt-3">
            {!isLoading && isAuthenticated ? (
              <>
                <Link href={dashboardPath} className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" fullWidth>My Portal</Button>
                </Link>
                <Button variant="outline" size="sm" className="flex-1" onClick={handleSignOut}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" fullWidth>Log in</Button>
                </Link>
                <Link href="/signup" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" fullWidth>Sign up</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
