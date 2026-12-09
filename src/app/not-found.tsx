import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center"
    >
      <h1 className="font-display text-2xl font-bold text-[#141418]">
        Page Not Found
      </h1>
      <p className="mt-2 text-sm text-[#4b5563]">
        The requested route or event plan does not exist.
      </p>
      <Link
        href="/"
        className="mt-5 rounded-xl bg-[#141418] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#27272e]"
      >
        Return to Planarchy Studio
      </Link>
    </main>
  );
}
