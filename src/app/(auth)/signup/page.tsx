import type { Metadata } from "next";
import { Suspense } from "react";
import { isGoogleEnabled } from "@/lib/google";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense>
      <AuthForm mode="signup" googleEnabled={isGoogleEnabled()} searchParams={searchParams} />
    </Suspense>
  );
}
