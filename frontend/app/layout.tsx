import type { Metadata } from "next";
import { Poppins, Inter } from "next/font/google";
import AmplifyProvider from "@/components/providers/AmplifyProvider";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/lib/context/ToastContext";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pawfect.lk"),
  title: {
    default: "Pawfect – All-in-one Pet Care Platform",
    template: "%s | Pawfect",
  },
  description:
    "Pawfect connects pet owners with trusted vets, groomers, sitters, trainers, and a curated marketplace — all in one beautiful platform.",
  keywords: ["pet care", "veterinary", "grooming", "pet sitting", "dog training", "pet marketplace"],
  authors: [{ name: "Pawfect Team" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://pawfect.lk",
    siteName: "Pawfect",
    title: "Pawfect – All-in-one Pet Care Platform",
    description: "Trusted vets, groomers, sitters, trainers & pet marketplace.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Pawfect" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pawfect – All-in-one Pet Care Platform",
    description: "Trusted vets, groomers, sitters, trainers & pet marketplace.",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-soft-white text-text">
        <AmplifyProvider>
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </AmplifyProvider>
      </body>
    </html>
  );
}
