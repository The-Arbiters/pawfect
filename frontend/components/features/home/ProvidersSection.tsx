import Link from "next/link";
import Image from "next/image";
import { Star, ArrowRight, MapPin } from "lucide-react";
import { providers } from "@/lib/data/common";
import Button from "@/components/ui/Button";

export default function ProvidersSection() {
  return (
    <section className="py-20 bg-soft-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-[#0077b6] font-bold text-sm uppercase tracking-wider mb-3">Top Providers</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-oxford font-heading m-0">
              Meet our trusted professionals
            </h2>
          </div>
          <Link href="/services">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight size={16} />}>
              View all
            </Button>
          </Link>
        </div>

        {/* Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {providers.map((provider) => (
            <div
              key={provider.id}
              className="bg-white rounded-2xl overflow-hidden border border-line hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group"
            >
              {/* Image */}
              <div className="relative h-52 overflow-hidden">
                <Image
                  src={provider.image}
                  alt={provider.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-oxford/50 via-transparent to-transparent" />
                {/* Rating */}
                <div className="absolute top-3 right-3 flex items-center gap-1 bg-white/95 backdrop-blur rounded-full px-2.5 py-1 shadow text-sm font-bold text-oxford">
                  <Star size={13} fill="#F59E0B" className="text-warning" />
                  {provider.rating}
                </div>
              </div>

              {/* Content */}
              <div className="p-5">
                <h3 className="font-bold text-oxford text-lg font-heading mb-0.5">{provider.name}</h3>
                <p className="text-[#0077b6] text-sm font-semibold">{provider.type}</p>
                <p className="text-muted text-sm mt-1 flex items-center gap-1">
                  <MapPin size={12} />
                  {provider.detail}
                </p>

                <div className="flex gap-3 mt-4">
                  <Link href={`/services?provider=${provider.id}`} className="flex-1">
                    <Button variant="outline" size="sm" fullWidth>View profile</Button>
                  </Link>
                  <Link href={`/portal/appointments?provider=${provider.id}`} className="flex-1">
                    <Button variant="primary" size="sm" fullWidth>Book now</Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
