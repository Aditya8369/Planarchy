import { Suspense } from "react";
import { PlanarchyWorkspace } from "@/components/PlanarchyWorkspace";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-8 text-sm text-[#4b5563]">
          Loading Planarchy Studio...
        </div>
      }
    >
      <PlanarchyWorkspace />
    </Suspense>
  );
}
