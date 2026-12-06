import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Create an account · Shot Chart" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);

  const user = await getCurrentUser();
  if (user) redirect(next);

  const joining = next.startsWith("/join/");
  return (
    <AuthCard
      title="Create an account"
      subtitle={joining ? "Make an account, then you'll join the team." : "Free. Make an account, then create your team."}
    >
      <SignupForm next={next} />
      <p className="mt-4 text-center text-sm text-zinc-500">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-[var(--brand)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
