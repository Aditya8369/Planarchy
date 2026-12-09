"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center"
    >
      <h1 className="font-display text-2xl font-bold text-[#141418]">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-[#4b5563]">
        {error.message || "An unexpected error occurred while rendering Planarchy."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-[#141418] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#27272e]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-xl border border-[#e4e1d8] bg-white px-5 py-2.5 text-sm font-semibold text-[#141418] hover:bg-[#faf9f6]"
        >
          Back to Studio
        </Link>
      </div>
    </main>
  );
}
