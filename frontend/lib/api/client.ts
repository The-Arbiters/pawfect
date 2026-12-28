"use client";

import { fetchAuthSession } from "aws-amplify/auth";
import outputs from "../../../amplify_outputs.json";

/**
 * Reads `custom.apiUrl` from the generated root amplify_outputs.json without
 * trailing slashes, or returns undefined if the shared API is not deployed yet.
 */
export function getApiUrl(): string | undefined {
  const { custom } = outputs as unknown as { custom?: { apiUrl?: unknown } };
  const url = typeof custom?.apiUrl === "string" ? custom.apiUrl.trim() : "";
  return url ? url.replace(/\/+$/, "") : undefined;
}

/**
 * Calls the shared API (`pawfect-api`) and returns its JSON.
 * Sends the ID token when someone is signed in; public routes ignore it.
 * Throws an Error whose message can be shown to the user.
 */
export async function apiFetch<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const baseUrl = getApiUrl();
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
