import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Button from "@/components/ui/Button";
import { features } from "@/lib/data/common";
import Icon from "@/components/ui/Icon";

export default function CTASection() {
  return (
    <>
      {/* Features strip */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-14">
            <p className="text-[#0077b6] font-bold text-sm uppercase tracking-wider mb-3">Why Pawfect</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-oxford font-heading m-0">
              Built for pets and their people
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((f) => (
              <div key={f.title} className="text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-oxford/5 flex items-center justify-center mx-auto">
                  <Icon name={f.icon} size={24} className="text-oxford" />
                </div>
                <h3 className="font-semibold text-oxford font-heading">{f.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-20 bg-gradient-to-r from-oxford to-[#002d5a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-6 max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold text-white font-heading m-0">
              Ready to give your pet the best care?
            </h2>
            <p className="text-lg text-white/75">
              Join thousands of Sri Lankan pet owners on Pawfect. Free to sign up — no credit card required.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link href="/signup">
                <Button size="lg" variant="secondary" rightIcon={<ArrowRight size={18} />}>
                  Create free account
                </Button>
              </Link>
              <Link href="/services">
                <Button
                  size="lg"
                  variant="ghost"
                  className="text-white border-2 border-white/30 hover:bg-white/10 hover:text-white"
                >
                  Browse services
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
