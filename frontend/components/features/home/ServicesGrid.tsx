import Link from "next/link";
import { ArrowRight, Stethoscope, Sparkles, Home, Star } from "lucide-react";
import { services } from "@/lib/data/common";

const iconMap: Record<string, React.ReactNode> = {
  Stethoscope: <Stethoscope size={28} />,
  Sparkles: <Sparkles size={28} />,
  Home: <Home size={28} />,
  Star: <Star size={28} />,
};

const colorMap: Record<string, { bg: string; icon: string; ring: string }> = {
  blue: { bg: "bg-oxford/5 group-hover:bg-oxford/10", icon: "text-oxford", ring: "ring-oxford/20" },
  yellow: { bg: "bg-amber-50 group-hover:bg-amber-100", icon: "text-amber-600", ring: "ring-amber-200" },
  mint: { bg: "bg-emerald-50 group-hover:bg-emerald-100", icon: "text-emerald-600", ring: "ring-emerald-200" },
  coral: { bg: "bg-rose-50 group-hover:bg-rose-100", icon: "text-rose-500", ring: "ring-rose-200" },
};

export default function ServicesGrid() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-[#0077b6] font-bold text-sm uppercase tracking-wider mb-3">What We Offer</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-oxford font-heading m-0">
            All the care your pet deserves
          </h2>
          <p className="text-muted mt-4 leading-relaxed">
            From routine check-ups to professional grooming and behavioural training — everything your furry family member needs.
          </p>
        </div>

        {/* Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {services.map((service) => {
            const colors = colorMap[service.color] ?? colorMap.blue;
            return (
              <Link
                key={service.title}
                href={service.href}
                className="group relative bg-white border border-line rounded-2xl p-6 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                {/* Icon */}
                <div className={`w-14 h-14 rounded-2xl ${colors.bg} ring-1 ${colors.ring} flex items-center justify-center mb-5 transition-colors ${colors.icon}`}>
                  {iconMap[service.icon] ?? <Star size={28} />}
                </div>

                <h3 className="font-semibold text-oxford text-lg font-heading mb-2">{service.title}</h3>
                <p className="text-sm text-muted leading-relaxed flex-1">{service.text}</p>

                <div className="flex items-center gap-1 mt-4 text-[#0077b6] text-sm font-semibold group-hover:gap-2 transition-all">
                  Explore <ArrowRight size={14} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
