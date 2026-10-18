// ─── Core domain types ────────────────────────────────────────────────────────

export type Role =
  | "Pet parent"
  | "Veterinarian"
  | "Groomer"
  | "Sitter"
  | "Trainer"
  | "Merchant"
  | "Administrator";

export type Page =
  | "Home"
  | "Services"
  | "Marketplace"
  | "Education"
  | "News & Events"
  | "Login"
  | "Signup"
  | "Portal"
  | "Sitemap";

export type PetSpecies = "Dog" | "Cat" | "Bird" | "Rabbit" | "Fish" | "Other";
export type PetGender = "Male" | "Female";
export type AppointmentStatus = "scheduled" | "completed" | "cancelled" | "pending";
export type OrderStatus = "processing" | "shipped" | "delivered" | "cancelled";
export type ApprovalStatus = "pending" | "approved" | "rejected";

// ─── Pet ──────────────────────────────────────────────────────────────────────

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  age: number; // years
  gender: PetGender;
  weight: number; // kg
  colour: string;
  microchipId?: string;
  photo?: string;
  allergies: string[];
  conditions: string[];
  ownerId: string;
}

// ─── Appointment ──────────────────────────────────────────────────────────────

export interface Appointment {
  id: string;
  petId: string;
  petName: string;
  providerId: string;
  providerName: string;
  providerType: string;
  date: string; // ISO date string
  time: string;
  status: AppointmentStatus;
  notes?: string;
  fee: number;
}

// ─── Medical ──────────────────────────────────────────────────────────────────

export interface MedicalRecord {
  id: string;
  petId: string;
  petName: string;
  date: string;
  diagnosis: string;
  treatment: string;
  vetName: string;
  clinicName: string;
  followUpDate?: string;
  documents: string[];
}

export interface Vaccination {
  id: string;
  petId: string;
  vaccineName: string;
  date: string;
  nextDue: string;
  vetName: string;
  batchNumber?: string;
}

export interface Prescription {
  id: string;
  petId: string;
  petName: string;
  medication: string;
  dosage: string;
  frequency: string;
  startDate: string;
  endDate: string;
  vetName: string;
  refillsRemaining: number;
  notes?: string;
}

// ─── Products ─────────────────────────────────────────────────────────────────

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: string;
  brand: string;
  image: string;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  stockCount: number;
  merchantId: string;
  tags: string[];
  status: ApprovalStatus;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Order {
  id: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  date: string;
  deliveryAddress: string;
  trackingNumber?: string;
}

// ─── Provider / Service ───────────────────────────────────────────────────────

export interface Provider {
  id: string;
  name: string;
  role: Role;
  specialty: string;
  location: string;
  rating: number;
  reviewCount: number;
  image: string;
  available: boolean;
  fee: number;
  about: string;
  qualifications: string[];
  status: ApprovalStatus;
}

export interface Review {
  id: string;
  authorName: string;
  authorAvatar?: string;
  rating: number;
  comment: string;
  date: string;
  providerId?: string;
  productId?: string;
}

// ─── Education / News ─────────────────────────────────────────────────────────

export interface Article {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  author: string;
  category: string;
  image: string;
  date: string;
  readTime: number; // minutes
  tags: string[];
  status: ApprovalStatus;
}

export interface NewsEvent {
  id: string;
  title: string;
  description: string;
  type: "news" | "event";
  date: string;
  location?: string;
  image: string;
  organiser?: string;
  tags: string[];
}

// ─── User ─────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string;
  phone?: string;
  address?: string;
  joinedDate: string;
  verified: boolean;
  status: "active" | "suspended" | "pending";
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export interface PlatformMetric {
  label: string;
  value: string | number;
  change: string;
  positive: boolean;
  icon: string;
}

export interface LostFoundReport {
  id: string;
  type: "lost" | "found";
  petName?: string;
  species: PetSpecies;
  description: string;
  location: string;
  contactName: string;
  contactEmail: string;
  image?: string;
  date: string;
  resolved: boolean;
}
