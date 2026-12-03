import type { Pet } from "../types";
import { petPhotos } from "./common";

export type PetStatus = "Active" | "Transferred" | "Deceased";

export type PetRecord = {
  id: number;
  name: string;
  species: "Dog" | "Cat" | "Other";
  breed: string;
  dob: string;
  gender: string;
  marks: string;
  notes: string;
  image: string;
  status: PetStatus;
  transferPending?: boolean;
};

export type Prescription = {
  id: number;
  petId: number;
  clinic: string;
  prescriptionDate: string;
  uploadDate: string;
  notes: string;
  image: string;
};

export const prescriptionDocument =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='700' height='900' viewBox='0 0 700 900'%3E%3Crect width='700' height='900' fill='%23fffdf8'/%3E%3Crect x='45' y='45' width='610' height='810' rx='18' fill='none' stroke='%23002147' stroke-width='6'/%3E%3Ccircle cx='112' cy='120' r='38' fill='%23e8f0ff'/%3E%3Cpath d='M112 93v54M85 120h54' stroke='%23002147' stroke-width='10'/%3E%3Ctext x='175' y='116' font-family='Arial' font-weight='bold' font-size='30' fill='%23002147'%3EPawfect Veterinary Clinic%3C/text%3E%3Ctext x='175' y='148' font-family='Arial' font-size='16' fill='%2351627f'%3EColombo, Sri Lanka · +94 11 234 5678%3C/text%3E%3Cline x1='75' y1='190' x2='625' y2='190' stroke='%23d8e1f0' stroke-width='3'/%3E%3Ctext x='80' y='245' font-family='Arial' font-size='20' fill='%2351627f'%3EPATIENT: MILO%3C/text%3E%3Ctext x='80' y='282' font-family='Arial' font-size='20' fill='%2351627f'%3EDATE: 12 MAY 2025%3C/text%3E%3Ctext x='80' y='370' font-family='Georgia' font-size='70' fill='%2300BFFE'%3ERx%3C/text%3E%3Cpath d='M170 365c85-35 118 42 210 5s145 22 210-12M170 445c120-35 200 35 380-4M170 525c80-24 185 30 350-8M170 605c105-28 220 24 390-6' fill='none' stroke='%236f7d94' stroke-width='5' stroke-linecap='round'/%3E%3Ctext x='390' y='760' font-family='Georgia' font-style='italic' font-size='23' fill='%23002147'%3EDr. Raneth Perera%3C/text%3E%3Cline x1='380' y1='780' x2='590' y2='780' stroke='%23002147' stroke-width='2'/%3E%3C/svg%3E";

export const initialPets: PetRecord[] = [
  {
    id: 1,
    name: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    dob: "2021-03-14",
    gender: "Male",
    marks: "Honey-gold coat with a small white patch on his chest",
    notes: "Sensitive stomach. Avoid chicken-based treats.",
    image: petPhotos.dog,
    status: "Active",
  },
  {
    id: 2,
    name: "Coco",
    species: "Dog",
    breed: "Pomeranian",
    dob: "2023-07-08",
    gender: "Female",
    marks: "Warm brown coat and blue collar",
    notes: "Can be nervous around loud noises.",
    image: petPhotos.puppy,
    status: "Active",
  },
  {
    id: 3,
    name: "Bean",
    species: "Cat",
    breed: "Domestic Shorthair",
    dob: "2019-11-22",
    gender: "Male",
    marks: "Brown tabby with white paws",
    notes: "Indoor cat. Annual dental review recommended.",
    image: petPhotos.cat,
    status: "Active",
  },
  {
    id: 4,
    name: "Luna",
    species: "Dog",
    breed: "Labrador Retriever",
    dob: "2016-02-10",
    gender: "Female",
    marks: "Black coat with silver around the muzzle",
    notes: "Historical records retained with owner permission.",
    image: petPhotos.hero,
    status: "Transferred",
  },
];

export const initialPrescriptions: Prescription[] = [
  {
    id: 1,
    petId: 1,
    clinic: "Pawfect Veterinary Clinic",
    prescriptionDate: "2025-05-12",
    uploadDate: "May 12, 2025",
    notes: "Skin allergy treatment. Give with food for seven days.",
    image: prescriptionDocument,
  },
  {
    id: 2,
    petId: 1,
    clinic: "Colombo Pet Care Centre",
    prescriptionDate: "2025-01-24",
    uploadDate: "January 24, 2025",
    notes: "Routine ear treatment and follow-up guidance.",
    image: prescriptionDocument,
  },
  {
    id: 3,
    petId: 2,
    clinic: "City Paws Animal Hospital",
    prescriptionDate: "2025-04-03",
    uploadDate: "April 3, 2025",
    notes: "Vaccination record and post-visit care.",
    image: prescriptionDocument,
  },
];

export const pets: Pet[] = [
  {
    id: "pet1",
    name: "Milo",
    species: "Dog",
    breed: "Golden Retriever",
    age: 3,
    gender: "Male",
    weight: 28.5,
    colour: "Golden",
    microchipId: "MC-001234567",
    photo: petPhotos.dog,
    allergies: ["Chicken", "Corn"],
    conditions: ["Hip dysplasia"],
    ownerId: "user1",
  },
  {
    id: "pet2",
    name: "Coco",
    species: "Dog",
    breed: "Pomeranian",
    age: 2,
    gender: "Female",
    weight: 4.2,
    colour: "Cream & brown",
    microchipId: "MC-007654321",
    photo: petPhotos.puppy,
    allergies: [],
    conditions: [],
    ownerId: "user1",
  },
  {
    id: "pet3",
    name: "Bean",
    species: "Cat",
    breed: "Domestic Shorthair",
    age: 5,
    gender: "Male",
    weight: 5.1,
    colour: "Tabby",
    microchipId: "MC-009876543",
    photo: petPhotos.cat,
    allergies: [],
    conditions: ["Gingivitis"],
    ownerId: "user1",
  },
];
