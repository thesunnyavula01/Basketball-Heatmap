import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Shot Chart" };

const ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const errorKey = typeof params.error === "string" ? params.error : "";

  // Already signed in → skip the form
  const user = await getCurrentUser();
  if (user) redirect(next);

  const joining = next.startsWith("/join/");
  return (
    <AuthCard title="Sign in" subtitle={joining ? "Sign in to join the team." : "Coaches and stat-keepers sign in here. Shared charts need no account."}>
      <LoginForm next={next} initialError={ERRORS[errorKey]} />
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="text-[var(--brand)] hover:underline">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-zinc-500">
        New here?{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-medium text-[var(--brand)] hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
