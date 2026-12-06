import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { getCurrentUser } from "@/lib/auth";
import { SetPasswordForm } from "./set-password-form";

export const metadata = { title: "Set your password · Shot Chart" };

export default async function SetPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/set-password");

  return (
    <AuthCard title="Choose a password" subtitle={`Signed in as ${user.email}`}>
      <SetPasswordForm />
    </AuthCard>
  );
}
