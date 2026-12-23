"use client";

import { generateClient } from "aws-amplify/data";
import { uploadData, getUrl } from "aws-amplify/storage";
import type { Schema } from "@amplify/data/resource";
import { petPhotos } from "@/lib/data/common";

const client = generateClient<Schema>();

type PetModel = Schema["Pet"]["type"];

export type Species = "Dog" | "Cat" | "Other";
export type Gender = "Male" | "Female" | "Unknown";
export type PetStatus = "Active" | "Archived" | "Transferred" | "Deceased";

/** Pet shape the UI works with (friendly labels, resolved photo URL). */
export type Pet = {
  id: string;
  name: string;
  species: Species;
  breed: string;
  dob: string;
  gender: Gender;
  weightKg?: number;
  colour: string;
  marks: string;
  microchipId: string;
  allergies: string[];
  conditions: string[];
  notes: string;
  photoKey?: string;
  image: string;
  status: PetStatus;
};

/** What the Add / Edit form sends. */
export type PetInput = Omit<Pet, "id" | "image" | "status" | "photoKey">;

// ─── Label <-> backend enum mapping ──────────────────────────────────────────

const toEnum = <T extends string>(label: string) => label.toUpperCase() as T;
const toLabel = <T extends string>(value: string | null | undefined, fallback: T) =>
  value ? ((value.charAt(0) + value.slice(1).toLowerCase()) as T) : fallback;

function defaultPhoto(species: Species) {
  return species === "Cat" ? petPhotos.cat : petPhotos.dog;
}

async function fromModel(p: PetModel): Promise<Pet> {
  const species = toLabel<Species>(p.species, "Other");
  return {
    id: p.id,
    name: p.name,
    species,
    breed: p.breed,
    dob: p.dateOfBirth ?? "",
    gender: toLabel<Gender>(p.gender, "Unknown"),
    weightKg: p.weightKg ?? undefined,
    colour: p.colour ?? "",
    marks: p.distinguishingMarks ?? "",
    microchipId: p.microchipId ?? "",
    allergies: (p.allergies ?? []).filter((x): x is string => !!x),
    conditions: (p.conditions ?? []).filter((x): x is string => !!x),
    notes: p.notes ?? "",
    photoKey: p.photoKey ?? undefined,
    image: p.photoKey ? await petPhotoUrl(p.photoKey) : defaultPhoto(species),
    status: toLabel<PetStatus>(p.status, "Active"),
  };
}

function toModelFields(input: PetInput) {
  return {
    name: input.name.trim(),
    species: toEnum<"DOG" | "CAT" | "OTHER">(input.species),
    breed: input.breed.trim(),
    dateOfBirth: input.dob || null,
    gender: toEnum<"MALE" | "FEMALE" | "UNKNOWN">(input.gender),
    weightKg: input.weightKg ?? null,
    colour: input.colour.trim() || null,
    distinguishingMarks: input.marks.trim() || null,
    microchipId: input.microchipId.trim() || null,
    allergies: input.allergies,
    conditions: input.conditions,
    notes: input.notes.trim() || null,
  };
}

function throwIfErrors(errors?: { message: string }[]) {
  if (errors?.length) throw new Error(errors.map((e) => e.message).join("; "));
}

// ─── API ─────────────────────────────────────────────────────────────────────

/** All pets owned by the signed-in user (the owner rule filters on the server). */
export async function listMyPets(): Promise<Pet[]> {
  const items: PetModel[] = [];
  let nextToken: string | null | undefined;
  do {
    const res = await client.models.Pet.list({ nextToken, limit: 100 });
    throwIfErrors(res.errors);
    items.push(...res.data);
    nextToken = res.nextToken;
  } while (nextToken);
  return Promise.all(items.map(fromModel));
}

export async function createPet(input: PetInput, photo?: File | null): Promise<Pet> {
  const photoKey = photo ? await uploadPetPhoto(photo) : null;
  const res = await client.models.Pet.create({
    ...toModelFields(input),
    photoKey,
    status: "ACTIVE",
  });
  throwIfErrors(res.errors);
  if (!res.data) throw new Error("Pet was not saved");
  return fromModel(res.data);
}

export async function updatePet(id: string, input: PetInput, photo?: File | null): Promise<Pet> {
  const res = await client.models.Pet.update({
    id,
    ...toModelFields(input),
    ...(photo ? { photoKey: await uploadPetPhoto(photo) } : {}),
  });
  throwIfErrors(res.errors);
  if (!res.data) throw new Error("Pet was not updated");
  return fromModel(res.data);
}

/** Soft delete: keeps the record (and later its medical history). */
export async function archivePet(id: string): Promise<Pet> {
  const res = await client.models.Pet.update({ id, status: "ARCHIVED" });
  throwIfErrors(res.errors);
  if (!res.data) throw new Error("Pet was not archived");
  return fromModel(res.data);
}

export async function restorePet(id: string): Promise<Pet> {
  const res = await client.models.Pet.update({ id, status: "ACTIVE" });
  throwIfErrors(res.errors);
  if (!res.data) throw new Error("Pet was not restored");
  return fromModel(res.data);
}

// ─── Photos (S3) ─────────────────────────────────────────────────────────────

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function uploadPetPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Photo must be an image file");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("Photo must be 5 MB or smaller");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const result = await uploadData({
    path: ({ identityId }) => `pet-photos/${identityId}/${Date.now()}-${safeName}`,
    data: file,
    options: { contentType: file.type },
  }).result;
  return result.path;
}

/** Temporary signed URL (valid 1 hour) for a photo stored in S3. */
export async function petPhotoUrl(path: string): Promise<string> {
  const { url } = await getUrl({ path, options: { expiresIn: 3600 } });
  return url.toString();
}
