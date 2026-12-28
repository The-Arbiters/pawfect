"use client";

import { fetchAuthSession } from "aws-amplify/auth";
import { getEducationApiUrl } from "@/lib/api/education";

/**
 * Calls the shared API (`pawfect-api`) and returns its JSON.
 * Sends the ID token when someone is signed in; public routes ignore it.
 * Throws an Error whose message can be shown to the user.
 */
export async function apiFetch<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const baseUrl = getEducationApiUrl();
  if (!baseUrl) {
    throw new Error("The Pawfect API is not deployed yet. Run `npx ampx sandbox`.");
  }

  const session = await fetchAuthSession().catch(() => null);
  const token = session?.tokens?.idToken?.toString();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}
