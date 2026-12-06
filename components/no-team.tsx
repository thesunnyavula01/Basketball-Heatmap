import Link from "next/link";

export function NoTeam() {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
      <p className="font-medium">Set up your team first.</p>
      <Link href="/admin/team" className="mt-2 inline-block text-sm text-[var(--brand)] hover:underline">
        Go to team settings →
      </Link>
    </div>
  );
}
