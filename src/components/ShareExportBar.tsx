"use client";

import { useState } from "react";
import { Check, Copy, Download, FileText, Printer, Share2 } from "lucide-react";
import {
  exportBudgetAndChecklistCsv,
  exportPlanAsJson,
  exportPlanAsMarkdown,
} from "@/lib/export/exporters";
import { type SavedEventPlan } from "@/lib/schemas/event-plan";
import { encodeShareToken } from "@/lib/storage/share-token";

export interface ShareExportBarProps {
  plan: SavedEventPlan;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ShareExportBar({ plan }: ShareExportBarProps) {
  const [copied, setCopied] = useState(false);

  const safeSlug = plan.mastermindPlan.eventTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "event-plan";

  const handleCopyShareLink = async () => {
    try {
      const token = encodeShareToken(plan);
      const url = `${window.location.origin}/plans/${plan.id}?share=${encodeURIComponent(token)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy of clean ID route if clipboard restricted
      const fallbackUrl = `${window.location.origin}/plans/${plan.id}`;
      window.prompt("Copy shareable plan URL:", fallbackUrl);
    }
  };

  return (
    <div
      className="no-print flex flex-wrap items-center gap-2"
      role="toolbar"
      aria-label="Share and export plan"
    >
      <button
        type="button"
        onClick={handleCopyShareLink}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#3730a3] bg-[#eef2ff] px-3.5 py-2 text-xs font-semibold text-[#3730a3] transition hover:bg-[#e0e7ff]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {copied ? "Share Link Copied!" : "Copy Share Link"}
      </button>

      <button
        type="button"
        onClick={() =>
          triggerDownload(
            `${safeSlug}.md`,
            exportPlanAsMarkdown(plan),
            "text/markdown;charset=utf-8"
          )
        }
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e1d8] bg-white px-3 py-2 text-xs font-semibold text-[#141418] transition hover:bg-[#faf9f6]"
      >
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        Markdown
      </button>

      <button
        type="button"
        onClick={() =>
          triggerDownload(
            `${safeSlug}.csv`,
            exportBudgetAndChecklistCsv(plan),
            "text/csv;charset=utf-8"
          )
        }
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e1d8] bg-white px-3 py-2 text-xs font-semibold text-[#141418] transition hover:bg-[#faf9f6]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        CSV
      </button>

      <button
        type="button"
        onClick={() =>
          triggerDownload(
            `${safeSlug}.json`,
            exportPlanAsJson(plan),
            "application/json;charset=utf-8"
          )
        }
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e1d8] bg-white px-3 py-2 text-xs font-semibold text-[#141418] transition hover:bg-[#faf9f6]"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        JSON
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e1d8] bg-white px-3 py-2 text-xs font-semibold text-[#141418] transition hover:bg-[#faf9f6]"
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        Print / PDF
      </button>
    </div>
  );
}
