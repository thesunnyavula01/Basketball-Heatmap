import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Staff sign in · Shot Chart" };

const ERRORS: Record<string, string> = {
  not_staff: "Your account isn't on the staff list. Ask an admin to invite you.",
  link_invalid: "That link is invalid or has expired. Request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const errorKey = typeof params.error === "string" ? params.error : "";

  // Already signed in as staff → skip the form
  const user = await getCurrentUser();
  if (user?.profile) redirect(next);

  return (
    <AuthCard title="Staff sign in" subtitle="Coaches and stat-keepers only. Charts are public.">
      <LoginForm next={next} initialError={ERRORS[errorKey]} />
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="text-[var(--brand)] hover:underline">
          Forgot your password?
        </Link>
      </p>
    </AuthCard>
  );
}
