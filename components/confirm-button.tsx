"use client";

import type { ReactNode } from "react";

/** A submit button that asks "Are you sure?" before its form submits. */
export function ConfirmButton({
  message,
  children,
  className,
}: {
  message: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className ?? "text-xs font-medium text-red-600 hover:underline"}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
