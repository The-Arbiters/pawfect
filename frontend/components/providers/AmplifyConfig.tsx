"use client";

import { Amplify } from "aws-amplify";
import outputs from "@/amplify_outputs.json";

// Runs once in the browser, before any page talks to Cognito, AppSync or S3.
Amplify.configure(outputs);

/** Mounted in the root layout so every page (login, signup, portal) is configured. */
export default function AmplifyConfig() {
  return null;
}
