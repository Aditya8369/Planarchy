import Link from "next/link";
import { Suspense } from "react";
import { SharedPlanViewer } from "@/components/SharedPlanViewer";
import { isValidPlanId } from "@/lib/security/sanitize";
import { decodeShareToken, planStore } from "@/lib/storage/plan-store";

async function PlanLoader({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  const { id } = await params;
  const { share } = await searchParams;

  let plan = isValidPlanId(id) ? await planStore.getPlan(id) : null;
  if (!plan && share) {
    const decoded = decodeShareToken(share);
    if (decoded && decoded.id === id) {
      plan = decoded;
    }
  }

  if (!plan) {
    return (
      <main
        id="main-content"
        className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center"
      >
        <h1 className="font-display text-2xl font-bold text-[#141418]">
          Event Plan Not Found
        </h1>
        <p className="mt-2 text-sm text-[#4b5563]">
          This plan may have expired or been deleted. Generate a fresh verified plan in Planarchy Studio.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-xl bg-[#141418] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#27272e]"
        >
          Back to Planarchy Studio
        </Link>
      </main>
    );
  }

  return <SharedPlanViewer initialPlan={plan} />;
}

export default function SharedPlanPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-8 text-sm text-[#4b5563]">
          Loading shared event plan...
        </div>
      }
    >
      <PlanLoader params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
