import { prescriptionDocument } from "./pets";
import type { Vaccination, Prescription } from "../types";

export type MedicalCategory =
  | "Vaccination"
  | "Vet visit"
  | "Medication"
  | "Document"
  | "Lab test";

export type RecordProvenance =
  | "Owner-entered"
  | "Document-supported"
  | "Veterinarian-verified";

export type MedicalRecord = {
  id: number;
  petId: number;
  category: MedicalCategory;
  title: string;
  date: string;
  clinic: string;
  veterinarian?: string;
  summary: string;
  details: string;
  provenance: RecordProvenance;
  privacy: "Private" | "Shared with care team";
  status?: "Current" | "Completed" | "Upcoming" | "Overdue";
  nextDue?: string;
  endDate?: string;
  batch?: string;
  instructions?: string;
  attachment?: string;
  linkedAppointment?: string;
  linkedTo?: string;
};

export const initialMedicalRecords: MedicalRecord[] = [
  {
    id: 101,
    petId: 1,
    category: "Vet visit",
    title: "Wellness examination",
    date: "2025-05-12",
    clinic: "Pawfect Veterinary Clinic",
    veterinarian: "Dr. Raneth Perera",
    summary: "Skin irritation reviewed during a routine wellness examination.",
    details:
      "Mild seasonal dermatitis documented. No other abnormal findings recorded.",
    provenance: "Document-supported",
    privacy: "Shared with care team",
    status: "Completed",
    instructions:
      "Use prescribed treatment with food and return if irritation worsens.",
    attachment: prescriptionDocument,
  },
  {
    id: 102,
    petId: 1,
    category: "Medication",
    title: "Cetirizine 10 mg",
    date: "2025-05-12",
    endDate: "2025-05-19",
    clinic: "Pawfect Veterinary Clinic",
    veterinarian: "Dr. Raneth Perera",
    summary: "Short course prescribed for documented skin allergy symptoms.",
    details:
      "Medication name and instructions transcribed from the uploaded prescription.",
    instructions: "Give one tablet once daily with food for seven days.",
    provenance: "Document-supported",
    privacy: "Shared with care team",
    status: "Completed",
    attachment: prescriptionDocument,
    linkedTo: "Wellness examination",
  },
  {
    id: 103,
    petId: 1,
    category: "Vaccination",
    title: "Rabies vaccination",
    date: "2024-08-20",
    nextDue: "2025-08-20",
    clinic: "Colombo Pet Care Centre",
    veterinarian: "Dr. Shalini Fernando",
    summary:
      "Administration and next due date recorded from the clinic certificate.",
    details: "Rabies vaccination certificate retained in the medical vault.",
    provenance: "Document-supported",
    privacy: "Shared with care team",
    status: "Upcoming",
    batch: "RV-24-0819",
    attachment: prescriptionDocument,
  },
  {
    id: 104,
    petId: 1,
    category: "Lab test",
    title: "Skin cytology",
    date: "2025-05-12",
    clinic: "Pawfect Veterinary Clinic",
    veterinarian: "Dr. Raneth Perera",
    summary:
      "Report recorded mild inflammatory changes; no organisms were reported.",
    details: "Result wording is retained from the attached laboratory report.",
    provenance: "Document-supported",
    privacy: "Shared with care team",
    status: "Completed",
    attachment: prescriptionDocument,
    linkedTo: "Wellness examination",
  },
  {
    id: 105,
    petId: 1,
    category: "Document",
    title: "Allergy treatment prescription",
    date: "2025-05-12",
    clinic: "Pawfect Veterinary Clinic",
    summary:
      "Photograph of the prescription issued after Milo's wellness examination.",
    details:
      "Uploaded by the owner. The original document is shown without interpretation.",
    provenance: "Document-supported",
    privacy: "Private",
    status: "Current",
    attachment: prescriptionDocument,
    linkedTo: "Wellness examination · Cetirizine 10 mg",
  },
  {
    id: 201,
    petId: 2,
    category: "Vaccination",
    title: "Core vaccination booster",
    date: "2025-04-03",
    nextDue: "2026-04-03",
    clinic: "City Paws Animal Hospital",
    veterinarian: "Dr. Amaya Silva",
    summary:
      "Booster and next due date recorded from the uploaded clinic certificate.",
    details: "No adverse reaction was recorded on the supplied certificate.",
    provenance: "Document-supported",
    privacy: "Shared with care team",
    status: "Completed",
    attachment: prescriptionDocument,
  },
  {
    id: 301,
    petId: 3,
    category: "Vet visit",
    title: "Annual vaccination consultation",
    date: "2025-04-12",
    clinic: "Pawfect Veterinary Clinic",
    veterinarian: "Dr. Raneth Perera",
    summary:
      "Completed appointment linked after a consultation record was added.",
    details:
      "General examination findings were recorded as suitable for vaccination.",
    provenance: "Veterinarian-verified",
    privacy: "Shared with care team",
    status: "Completed",
    instructions:
      "Monitor for any unexpected reaction and contact the clinic if concerned.",
    linkedAppointment: "PAW-250410-1290",
  },
  {
    id: 302,
    petId: 3,
    category: "Vaccination",
    title: "Annual vaccination booster",
    date: "2025-04-12",
    clinic: "Pawfect Veterinary Clinic",
    veterinarian: "Dr. Raneth Perera",
    summary: "Vaccination administration documented by the veterinary clinic.",
    details: "No next due date was supplied in the record.",
    provenance: "Veterinarian-verified",
    privacy: "Shared with care team",
    status: "Completed",
    linkedAppointment: "PAW-250410-1290",
    linkedTo: "Annual vaccination consultation",
  },
];

export const medicalRecords = initialMedicalRecords;

export const vaccinations: Vaccination[] = [
  {
    id: "vac1",
    petId: "pet1",
    vaccineName: "Rabies",
    date: "2025-11-05",
    nextDue: "2026-11-05",
    vetName: "Dr. Raneth Perera",
    batchNumber: "RB-2025-441",
  },
  {
    id: "vac2",
    petId: "pet1",
    vaccineName: "DHPP (5-in-1)",
    date: "2025-11-05",
    nextDue: "2026-11-05",
    vetName: "Dr. Raneth Perera",
    batchNumber: "DH-2025-882",
  },
  {
    id: "vac3",
    petId: "pet2",
    vaccineName: "FVRCP",
    date: "2026-01-15",
    nextDue: "2027-01-15",
    vetName: "Dr. Lochana Silva",
  },
  {
    id: "vac4",
    petId: "pet2",
    vaccineName: "Rabies",
    date: "2026-01-15",
    nextDue: "2027-01-15",
    vetName: "Dr. Lochana Silva",
  },
];

export const prescriptions: Prescription[] = [
  {
    id: "presc1",
    petId: "pet1",
    petName: "Buddy",
    medication: "Carprofen 25mg",
    dosage: "1 tablet",
    frequency: "Twice daily with food",
    startDate: "2026-10-15",
    endDate: "2026-11-15",
    vetName: "Dr. Raneth Perera",
    refillsRemaining: 1,
    notes: "Monitor for GI upset. Do not give on empty stomach.",
  },
  {
    id: "presc2",
    petId: "pet2",
    petName: "Luna",
    medication: "Amoxicillin 50mg",
    dosage: "1 capsule",
    frequency: "Twice daily",
    startDate: "2026-09-10",
    endDate: "2026-09-17",
    vetName: "Dr. Lochana Silva",
    refillsRemaining: 0,
  },
];
