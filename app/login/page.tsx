import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<div className="surface h-[30rem] w-full max-w-md animate-pulse" />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
