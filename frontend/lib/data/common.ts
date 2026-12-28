import type { Role, Page } from "../types";
export type { Role, Page };

// ─── Photos ───────────────────────────────────────────────────────────────────

export const petPhotos = {
  dog: "https://images.unsplash.com/photo-1598875706250-21faaf804361?auto=format&fit=crop&w=500&q=85",
  puppy:
    "https://images.unsplash.com/photo-1588626863948-1d7978596f17?auto=format&fit=crop&w=500&q=85",
  hero: "https://images.unsplash.com/photo-1557495235-340eb888a9fb?auto=format&fit=crop&w=1200&q=88",
  cat: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=500&q=85",
  vet: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=500&q=85",
  groomer:
    "https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=500&q=85",
};

// ─── Navigation ───────────────────────────────────────────────────────────────

export const navLinks: { label: Page; href: string }[] = [
  { label: "Home", href: "/" },
  { label: "Services", href: "/services" },
  { label: "Marketplace", href: "/marketplace" },
  { label: "Education", href: "/education" },
  { label: "News & Events", href: "/news-events" },
];

// ─── Portal map ───────────────────────────────────────────────────────────────

export const portalMap: Record<Role, { label: string; href: string; icon: string }[]> = {
  "Pet parent": [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "My Pets", href: "/portal/my-pets", icon: "PawPrint" },
    { label: "Appointments", href: "/portal/appointments", icon: "Calendar" },
    { label: "Medical Records", href: "/portal/medical-records", icon: "FileText" },
    { label: "AI Symptom Checker", href: "/portal/ai-symptom-checker", icon: "Stethoscope" },
    { label: "AI Training Coach", href: "/portal/ai-training-coach", icon: "Bot" },
    { label: "Orders & Payments", href: "/portal/orders-payments", icon: "ShoppingBag" },
    { label: "Become a Provider", href: "/portal/apply", icon: "BadgeCheck" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Veterinarian: [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Appointments", href: "/portal/vet/appointments", icon: "Calendar" },
    { label: "Availability", href: "/portal/vet/availability", icon: "Clock" },
    { label: "Patient Records", href: "/portal/vet/patient-records", icon: "FileText" },
    { label: "Prescriptions", href: "/portal/vet/prescriptions", icon: "Pill" },
    { label: "Clinic & Services", href: "/portal/vet/clinic-services", icon: "Building2" },
    { label: "Reviews", href: "/portal/vet/reviews", icon: "Star" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Groomer: [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Appointments", href: "/portal/groomer/appointments", icon: "Calendar" },
    { label: "Professional Profile", href: "/portal/groomer/professional-profile", icon: "UserCircle" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Sitter: [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Bookings", href: "/portal/sitter/bookings", icon: "Calendar" },
    { label: "Availability", href: "/portal/sitter/availability", icon: "Clock" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Trainer: [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Bookings", href: "/portal/trainer/bookings", icon: "Calendar" },
    { label: "Programs", href: "/portal/trainer/programs", icon: "BookOpen" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Merchant: [
    { label: "Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Products", href: "/portal/merchant/products", icon: "Package" },
    { label: "Inventory", href: "/portal/merchant/inventory", icon: "Layers" },
    { label: "Orders", href: "/portal/merchant/orders", icon: "ShoppingBag" },
    { label: "Transactions", href: "/portal/merchant/transactions", icon: "CreditCard" },
    { label: "Product Approvals", href: "/portal/merchant/product-approvals", icon: "CheckCircle" },
    { label: "Profile & Settings", href: "/portal/profile-settings", icon: "Settings" },
  ],
  Administrator: [
    { label: "Platform Overview", href: "/portal", icon: "LayoutDashboard" },
    { label: "Provider Approvals", href: "/portal/admin/provider-approvals", icon: "UserCheck" },
    { label: "Merchant Approvals", href: "/portal/admin/merchant-approvals", icon: "Store" },
    { label: "Product Approvals", href: "/portal/admin/product-approvals", icon: "Package" },
    { label: "Users", href: "/portal/admin/users", icon: "Users" },
    { label: "Education Content", href: "/portal/admin/education-content", icon: "BookOpen" },
    { label: "News & Events", href: "/portal/admin/news-events", icon: "Newspaper" },
    { label: "Lost & Found", href: "/portal/admin/lost-found", icon: "Search" },
    { label: "Reviews", href: "/portal/admin/reviews", icon: "Star" },
  ],
};

// ─── Services ─────────────────────────────────────────────────────────────────

export const services = [
  {
    icon: "Stethoscope",
    color: "blue",
    bg: "bg-blue-50",
    iconColor: "text-oxford",
    title: "Veterinary Care",
    text: "Trusted doctors, same-day appointments and digital health records.",
    href: "/services?type=vet",
  },
  {
    icon: "Sparkles",
    color: "yellow",
    bg: "bg-amber-50",
    iconColor: "text-amber-600",
    title: "Grooming",
    text: "Baths, trims and spa treatments from verified local groomers.",
    href: "/services?type=groomer",
  },
  {
    icon: "Home",
    color: "mint",
    bg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    title: "Pet Sitting",
    text: "Loving, dependable care while you're away or at work.",
    href: "/services?type=sitter",
  },
  {
    icon: "Star",
    color: "coral",
    bg: "bg-rose-50",
    iconColor: "text-rose-500",
    title: "Training",
    text: "Positive, breed-aware programs for happier pets and people.",
    href: "/services?type=trainer",
  },
];

// ─── Providers ────────────────────────────────────────────────────────────────

export const providers = [
  {
    id: "p1",
    name: "Dr. Raneth Perera",
    type: "Veterinary Surgeon",
    detail: "Small animals · 12 yrs",
    rating: "4.9",
    color: "blue",
    image: petPhotos.hero,
  },
  {
    id: "p2",
    name: "Nethu Grooming",
    type: "Pet Grooming",
    detail: "Fear-free certified",
    rating: "4.8",
    color: "yellow",
    image: petPhotos.puppy,
  },
  {
    id: "p3",
    name: "Yasindu Bandara",
    type: "Pet Trainer",
    detail: "Behavior specialist",
    rating: "5.0",
    color: "mint",
    image: petPhotos.dog,
  },
];

// ─── Features for home page ───────────────────────────────────────────────────

export const features = [
  {
    icon: "Shield",
    title: "Verified Providers",
    text: "Every vet, groomer, sitter and trainer is background-checked and reviewed.",
  },
  {
    icon: "Clock",
    title: "Instant Booking",
    text: "Book appointments in seconds, 24/7, with real-time availability.",
  },
  {
    icon: "FileText",
    title: "Digital Health Records",
    text: "All your pet's records, vaccinations and prescriptions in one place.",
  },
  {
    icon: "Bot",
    title: "AI-Powered Tools",
    text: "Symptom checker and training coach powered by advanced AI.",
  },
];
