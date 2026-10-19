import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import HeroSection from "@/components/features/home/HeroSection";
import ServicesGrid from "@/components/features/home/ServicesGrid";
import ProvidersSection from "@/components/features/home/ProvidersSection";
import CTASection from "@/components/features/home/CTASection";

export const metadata: Metadata = {
  title: "Pawfect – All-in-one Pet Care Platform",
  description: "Book trusted vets, groomers, sitters and trainers. Manage health records, shop the marketplace, and get AI-powered guidance.",
};

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <ServicesGrid />
        <ProvidersSection />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
