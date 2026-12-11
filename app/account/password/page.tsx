import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Choose a new password" };

type PageProps = { searchParams: Promise<{ from?: string | string[] }> };

export default function PasswordPage({ searchParams }: PageProps) {
  return (
    <AuthLayout footnote="Your reset link signed you in on this device." tourLink={false}>
      <Suspense fallback={<div className="surface h-80 w-full max-w-md animate-pulse" />}>
        <PasswordView searchParams={searchParams} />
      </Suspense>
    </AuthLayout>
  );
}

async function PasswordView({ searchParams }: PageProps) {
  await requireUser();
  const { from } = await searchParams;
  return <PasswordForm fromReset={from === "reset"} />;
}
