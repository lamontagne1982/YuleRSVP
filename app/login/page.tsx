import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1a3a2a] px-4 py-12">
      <Suspense
        fallback={
          <p className="text-center text-[#f4efe4]">Loading sign-in…</p>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
