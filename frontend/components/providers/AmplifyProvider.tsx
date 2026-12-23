"use client";

import { Amplify } from "aws-amplify";
import { Authenticator } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";
import outputs from "@/amplify_outputs.json";
import { ToastProvider } from "@/lib/context/ToastContext";

// Runs once in the browser, before any component talks to the backend.
Amplify.configure(outputs);

/**
 * Connects the portal to Amplify and requires sign-in.
 * TEMPORARY: <Authenticator> is a stand-in login screen until the team's
 * real login (app/(auth)/login) is wired to Cognito. Swap it out then.
 */
export default function AmplifyProvider({ children }: { children: React.ReactNode }) {
  return (
    <Authenticator loginMechanisms={["email"]} signUpAttributes={["email"]}>
      <ToastProvider>{children}</ToastProvider>
    </Authenticator>
  );
}
