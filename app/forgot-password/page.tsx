import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="surface h-80 w-full max-w-md animate-pulse" />}>
        <ForgotForm />
      </Suspense>
    </AuthLayout>
  );
}
