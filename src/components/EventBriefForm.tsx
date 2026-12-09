"use client";

import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import {
  CURRENCIES,
  CURRENCY_META,
  type CurrencyCode,
  type EventBriefInput,
  EventBriefInputSchema,
} from "@/lib/schemas/event-plan";

interface PresetTemplate {
  label: string;
  eventType: string;
  budget: number;
  currency: CurrencyCode;
  guestCount: number;
  startTime: string;
  endTime: string;
  venueOrFormat: string;
  notes: string;
}

const PRESETS: PresetTemplate[] = [
  {
    label: "College Fest",
    eventType: "College Cultural & Tech Fest",
    budget: 250000,
    currency: "INR",
    guestCount: 450,
    startTime: "09:30",
    endTime: "20:30",
    venueOrFormat: "Main Campus Quad & Auditorium",
    notes: "Needs two main programming blocks, food stalls, and soundcheck buffer.",
  },
  {
    label: "Tech Workshop",
    eventType: "Hands-On AI Engineering Workshop",
    budget: 1800,
    currency: "USD",
    guestCount: 60,
    startTime: "10:00",
    endTime: "16:30",
    venueOrFormat: "Innovation Seminar Hall",
    notes: "High-speed Wi-Fi, power strips at every table, and vegetarian lunch.",
  },
  {
    label: "Birthday Party",
    eventType: "Milestone Birthday Party",
    budget: 1200,
    currency: "USD",
    guestCount: 45,
    startTime: "17:30",
    endTime: "22:00",
    venueOrFormat: "Garden Banquet Lounge",
    notes: "Custom cake cutting, music playlist, and allergy-labeled buffet.",
  },
  {
    label: "Hackathon",
    eventType: "Campus 12-Hour Mini Hackathon",
    budget: 3500,
    currency: "USD",
    guestCount: 140,
    startTime: "08:30",
    endTime: "21:00",
    venueOrFormat: "Engineering Commons",
    notes: "Mentor office hours, QR check-in, meals, and judging expo.",
  },
];

function getDefaultEventDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 21);
  return dt.toISOString().slice(0, 10);
}

export interface EventBriefFormProps {
  isRunning: boolean;
  serverGeminiConfigured: boolean;
  onSubmit: (brief: EventBriefInput, byokKey?: string) => void;
}

export function EventBriefForm({
  isRunning,
  serverGeminiConfigured,
  onSubmit,
}: EventBriefFormProps) {
  const [eventType, setEventType] = useState("Hands-On AI Engineering Workshop");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(getDefaultEventDate);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("16:30");
  const [budget, setBudget] = useState("1800");
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [guestCount, setGuestCount] = useState("60");
  const [venueOrFormat, setVenueOrFormat] = useState("Innovation Seminar Hall");
  const [notes, setNotes] = useState(
    "High-speed Wi-Fi, power strips at every table, and vegetarian lunch."
  );
  const [executionMode, setExecutionMode] =
    useState<EventBriefInput["executionMode"]>("auto");
  const [byokKey, setByokKey] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const applyPreset = (preset: PresetTemplate) => {
    setEventType(preset.eventType);
    setBudget(String(preset.budget));
    setCurrency(preset.currency);
    setGuestCount(String(preset.guestCount));
    setStartTime(preset.startTime);
    setEndTime(preset.endTime);
    setVenueOrFormat(preset.venueOrFormat);
    setNotes(preset.notes);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const candidate = {
      eventType,
      eventTitle,
      eventDate,
      startTime,
      endTime,
      budget: Number(budget),
      currency,
      guestCount: Number(guestCount),
      venueOrFormat,
      notes,
      executionMode,
    };

    const parsed = EventBriefInputSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmit(parsed.data, byokKey.trim() || undefined);
  };

  return (
    <section
      aria-labelledby="brief-heading"
      className="rounded-2xl border border-[#e4e1d8] bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d8] pb-4">
        <div>
          <h2
            id="brief-heading"
            className="font-display text-lg font-bold tracking-tight text-[#141418]"
          >
            Event Brief
          </h2>
          <p className="text-sm text-[#4b5563]">
            Enter the four core parameters or start from a template.
          </p>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Quick event presets"
        >
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              disabled={isRunning}
              className="rounded-full border border-[#e4e1d8] bg-[#faf9f6] px-3 py-1 text-xs font-medium text-[#141418] transition hover:border-[#3730a3] hover:bg-[#eef2ff] hover:text-[#3730a3] disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Event Type */}
          <div>
            <label
              htmlFor="event-type"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#141418]"
            >
              <Sparkles className="h-4 w-4 text-[#3730a3]" aria-hidden="true" />
              Event Type
            </label>
            <input
              id="event-type"
              name="eventType"
              type="text"
              required
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              disabled={isRunning}
              aria-invalid={Boolean(errors.eventType)}
              aria-describedby={errors.eventType ? "event-type-error" : undefined}
              placeholder="e.g., College Fest, Workshop"
              className="w-full rounded-xl border border-[#d6d3c9] bg-white px-3.5 py-2.5 text-sm text-[#141418] placeholder:text-[#6b7280] focus:border-[#3730a3] disabled:bg-[#f3f1eb]"
            />
            {errors.eventType && (
              <p id="event-type-error" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.eventType}
              </p>
            )}
          </div>

          {/* Event Date */}
          <div>
            <label
              htmlFor="event-date"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#141418]"
            >
              <Calendar className="h-4 w-4 text-[#0f766e]" aria-hidden="true" />
              Event Date
            </label>
            <input
              id="event-date"
              name="eventDate"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              disabled={isRunning}
              aria-invalid={Boolean(errors.eventDate)}
              aria-describedby={errors.eventDate ? "event-date-error" : undefined}
              className="font-mono-num w-full rounded-xl border border-[#d6d3c9] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:border-[#3730a3] disabled:bg-[#f3f1eb]"
            />
            {errors.eventDate && (
              <p id="event-date-error" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.eventDate}
              </p>
            )}
          </div>

          {/* Budget + Currency */}
          <div>
            <label
              htmlFor="event-budget"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#141418]"
            >
              <Wallet className="h-4 w-4 text-[#0f766e]" aria-hidden="true" />
              Total Budget
            </label>
            <div className="flex rounded-xl border border-[#d6d3c9] bg-white focus-within:border-[#3730a3]">
              <label htmlFor="event-currency" className="sr-only">
                Currency
              </label>
              <select
                id="event-currency"
                name="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                disabled={isRunning}
                className="rounded-l-xl border-r border-[#d6d3c9] bg-[#faf9f6] px-2.5 py-2.5 text-xs font-semibold text-[#141418] focus:outline-none"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
              <input
                id="event-budget"
                name="budget"
                type="number"
                min={10}
                step="any"
                required
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                disabled={isRunning}
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={errors.budget ? "event-budget-error" : undefined}
                className="font-mono-num w-full rounded-r-xl px-3 py-2.5 text-sm text-[#141418] focus:outline-none disabled:bg-[#f3f1eb]"
              />
            </div>
            {errors.budget && (
              <p id="event-budget-error" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.budget}
              </p>
            )}
          </div>

          {/* Number of Guests */}
          <div>
            <label
              htmlFor="guest-count"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#141418]"
            >
              <Users className="h-4 w-4 text-[#b91c1c]" aria-hidden="true" />
              Number of Guests
            </label>
            <input
              id="guest-count"
              name="guestCount"
              type="number"
              min={2}
              max={50000}
              required
              value={guestCount}
              onChange={(e) => setGuestCount(e.target.value)}
              disabled={isRunning}
              aria-invalid={Boolean(errors.guestCount)}
              aria-describedby={errors.guestCount ? "guest-count-error" : undefined}
              className="font-mono-num w-full rounded-xl border border-[#d6d3c9] bg-white px-3.5 py-2.5 text-sm text-[#141418] focus:border-[#3730a3] disabled:bg-[#f3f1eb]"
            />
            {errors.guestCount && (
              <p id="guest-count-error" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.guestCount}
              </p>
            )}
          </div>
        </div>

        {/* Toggle Advanced Details */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            aria-controls="advanced-brief-options"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3730a3] hover:underline"
          >
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            {showAdvanced ? "Hide" : "Show"} Time Window, Venue, Notes & AI Engine Options
          </button>

          <button
            type="submit"
            disabled={isRunning}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141418] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#27272e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isRunning ? "Agent Trio Collaborating..." : "Launch Agent Trio"}
          </button>
        </div>

        {showAdvanced && (
          <div
            id="advanced-brief-options"
            className="mt-3 grid grid-cols-1 gap-4 rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label
                htmlFor="event-title"
                className="mb-1 block text-xs font-semibold text-[#141418]"
              >
                Custom Event Title (optional)
              </label>
              <input
                id="event-title"
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                disabled={isRunning}
                placeholder="Auto-generated if blank"
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="start-time"
                  className="mb-1 block text-xs font-semibold text-[#141418]"
                >
                  Start Time
                </label>
                <input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  disabled={isRunning}
                  className="font-mono-num w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
                />
              </div>
              <div>
                <label
                  htmlFor="end-time"
                  className="mb-1 block text-xs font-semibold text-[#141418]"
                >
                  End Time
                </label>
                <input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  disabled={isRunning}
                  aria-invalid={Boolean(errors.endTime)}
                  aria-describedby={errors.endTime ? "end-time-error" : undefined}
                  className="font-mono-num w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
                />
                {errors.endTime && (
                  <p id="end-time-error" className="mt-1 text-xs font-medium text-[#b91c1c]">
                    {errors.endTime}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="venue-format"
                className="mb-1 block text-xs font-semibold text-[#141418]"
              >
                Venue or Format
              </label>
              <input
                id="venue-format"
                type="text"
                value={venueOrFormat}
                onChange={(e) => setVenueOrFormat(e.target.value)}
                disabled={isRunning}
                placeholder="e.g., Campus Auditorium"
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="event-notes"
                className="mb-1 block text-xs font-semibold text-[#141418]"
              >
                Special Requirements / Constraints
              </label>
              <input
                id="event-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isRunning}
                placeholder="Dietary rules, accessibility needs, AV requirements..."
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
              />
            </div>

            <div>
              <label
                htmlFor="execution-mode"
                className="mb-1 block text-xs font-semibold text-[#141418]"
              >
                Execution Mode
              </label>
              <select
                id="execution-mode"
                value={executionMode}
                onChange={(e) =>
                  setExecutionMode(e.target.value as EventBriefInput["executionMode"])
                }
                disabled={isRunning}
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
              >
                <option value="auto">
                  Auto ({serverGeminiConfigured ? "Server Gemini Ready" : "Smart Demo Fallback"})
                </option>
                <option value="gemini">Live Google Gemini API</option>
                <option value="demo">Deterministic Trio Simulation (Demo)</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="byok-key"
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#141418]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#4b5563]" aria-hidden="true" />
                Optional Bring-Your-Own Gemini API Key (session memory only, never saved)
              </label>
              <input
                id="byok-key"
                type="password"
                autoComplete="off"
                value={byokKey}
                onChange={(e) => setByokKey(e.target.value)}
                disabled={isRunning}
                placeholder={
                  serverGeminiConfigured
                    ? "Leave blank to use server-configured GEMINI_API_KEY"
                    : "Optional: paste AIza... key for live Gemini inference"
                }
                className="font-mono-num w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141418]"
              />
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
