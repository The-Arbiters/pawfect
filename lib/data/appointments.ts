import type { Appointment } from "../types";
import { petPhotos } from "./common";

export type ProviderService = {
  name: string;
  description: string;
  duration: string;
  price: number;
};

export type ServiceProvider = {
  id: number;
  name: string;
  category: "Veterinary Surgeon" | "Pet Groomer" | "Pet Sitter" | "Pet Trainer";
  district: string;
  town: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  description: string;
  about: string;
  image: string;
  contact: string;
  qualification?: string;
  experience: string;
  hours: string;
  services: ProviderService[];
};

export type AppointmentStatus =
  | "Confirmed"
  | "Pending"
  | "Completed"
  | "Cancelled"
  | "Rejected"
  | "Reschedule Requested";

export type AppointmentRecord = {
  id: number;
  reference: string;
  petId: number;
  providerId: number;
  service: string;
  date: string;
  time: string;
  location: string;
  status: AppointmentStatus;
  notes: string;
  reason: string;
  created: string;
  reviewed?: boolean;
};

export const serviceProviders: ServiceProvider[] = [
  {
    id: 1,
    name: "Dr. Raneth Perera",
    category: "Veterinary Surgeon",
    district: "Colombo",
    town: "Colombo 07",
    rating: 4.9,
    reviewCount: 128,
    verified: true,
    description: "Compassionate small-animal medicine, preventative care and surgical consultations.",
    about: "Dr. Perera provides calm, evidence-informed care for dogs and cats with a focus on prevention and owner education.",
    image: petPhotos.hero,
    contact: "+94 11 245 6789 · care@pawfectvet.lk",
    experience: "12 years in companion-animal practice",
    hours: "Mon–Sat · 8:30 AM–6:00 PM",
    services: [
      {
        name: "Veterinary Consultation",
        description: "General examination and treatment guidance.",
        duration: "30 min",
        price: 4500,
      },
      {
        name: "Vaccination Appointment",
        description: "Vaccination review and administration where appropriate.",
        duration: "25 min",
        price: 3500,
      },
    ],
  },
  {
    id: 2,
    name: "Nethu Grooming",
    category: "Pet Groomer",
    district: "Colombo",
    town: "Nugegoda",
    rating: 4.8,
    reviewCount: 94,
    verified: true,
    description: "Gentle, low-stress grooming for dogs and cats in a bright neighborhood studio.",
    about: "Nethu Grooming uses patient handling and pet-safe products, with sessions adapted to coat, age and temperament.",
    image: petPhotos.puppy,
    contact: "+94 77 334 2098 · hello@nethugrooming.lk",
    experience: "7 years of professional grooming experience",
    hours: "Tue–Sun · 9:00 AM–5:30 PM",
    services: [
      {
        name: "Pet Grooming",
        description: "Bath, blow dry, coat trim, nail care and ear clean.",
        duration: "90 min",
        price: 6500,
      },
      {
        name: "Bath & Brush",
        description: "Gentle wash, dry and thorough coat brushing.",
        duration: "60 min",
        price: 4200,
      },
    ],
  },
  {
    id: 3,
    name: "Yasindu Bandara",
    category: "Pet Sitter",
    district: "Colombo",
    town: "Rajagiriya",
    rating: 4.9,
    reviewCount: 67,
    verified: true,
    description: "Reliable home visits and attentive day care for pets who prefer familiar routines.",
    about: "Yasindu offers structured visits with feeding, medication reminders, enrichment and photo updates.",
    image: petPhotos.dog,
    contact: "+94 71 882 1140 · yasindu@pawfect.lk",
    experience: "5 years caring for dogs, cats and senior pets",
    hours: "Daily · 7:00 AM–8:00 PM",
    services: [
      {
        name: "Pet Sitting",
        description: "A two-hour home visit with feeding, play and updates.",
        duration: "120 min",
        price: 5000,
      },
      {
        name: "Pet Sitting – Full Day",
        description: "Daytime companionship and routine care.",
        duration: "8 hours",
        price: 12000,
      },
    ],
  },
  {
    id: 4,
    name: "Kasun Dog Training",
    category: "Pet Trainer",
    district: "Gampaha",
    town: "Wattala",
    rating: 4.7,
    reviewCount: 83,
    verified: true,
    description: "Positive, reward-based puppy foundations and practical behavior coaching.",
    about: "Kasun provides one-to-one coaching for everyday manners, recall, leash skills and confidence building.",
    image: petPhotos.cat,
    contact: "+94 76 441 7002 · train@kasundogs.lk",
    experience: "8 years specializing in family dog behavior",
    hours: "Mon–Sat · 7:00 AM–6:00 PM",
    services: [
      {
        name: "Pet Training Session",
        description: "One-to-one positive training and behavior coaching.",
        duration: "60 min",
        price: 5500,
      },
      {
        name: "Puppy Foundations",
        description: "Social skills, handling, recall and home routines.",
        duration: "60 min",
        price: 5000,
      },
    ],
  },
];

export const initialAppointments: AppointmentRecord[] = [
  {
    id: 1,
    reference: "PAW-250520-1842",
    petId: 1,
    providerId: 1,
    service: "Veterinary Consultation",
    date: "2025-06-18",
    time: "10:30 AM",
    location: "Colombo 07, Colombo",
    status: "Confirmed",
    reason: "Annual wellness check",
    notes: "Please review Milo's recent skin irritation.",
    created: "May 20, 2025",
  },
  {
    id: 2,
    reference: "PAW-250519-1731",
    petId: 2,
    providerId: 2,
    service: "Pet Grooming",
    date: "2025-06-22",
    time: "2:00 PM",
    location: "Nugegoda, Colombo",
    status: "Pending",
    reason: "Full grooming session",
    notes: "Coco can be nervous around dryers.",
    created: "May 19, 2025",
  },
  {
    id: 3,
    reference: "PAW-250410-1290",
    petId: 3,
    providerId: 1,
    service: "Vaccination Appointment",
    date: "2025-04-12",
    time: "9:00 AM",
    location: "Colombo 07, Colombo",
    status: "Completed",
    reason: "Annual vaccination booster",
    notes: "",
    created: "April 10, 2025",
  },
];

export const appointments: Appointment[] = [
  {
    id: "apt1",
    petId: "pet1",
    petName: "Buddy",
    providerId: "p1",
    providerName: "Dr. Raneth Perera",
    providerType: "Veterinarian",
    date: "2026-11-05",
    time: "10:00 AM",
    status: "scheduled",
    notes: "Annual vaccination + general check-up",
    fee: 2500,
  },
  {
    id: "apt2",
    petId: "pet2",
    petName: "Luna",
    providerId: "p2",
    providerName: "Nethu Grooming",
    providerType: "Groomer",
    date: "2026-10-30",
    time: "02:00 PM",
    status: "scheduled",
    notes: "Full grooming session",
    fee: 1800,
  },
  {
    id: "apt3",
    petId: "pet1",
    petName: "Buddy",
    providerId: "p3",
    providerName: "Yasindu Bandara",
    providerType: "Trainer",
    date: "2026-10-20",
    time: "09:00 AM",
    status: "completed",
    notes: "Behavioral training - session 3",
    fee: 3500,
  },
];
