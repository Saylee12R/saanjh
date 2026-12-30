"use client";

import React from "react";
import { AlertTriangle, Info, IndianRupee } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import type { BudgetEstimateDto } from "@/types/api";

interface BudgetBreakdownCardProps {
  budget: BudgetEstimateDto | null;
  travelersCount: number;
  budgetCapInr: number | null;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export const BudgetBreakdownCard: React.FC<BudgetBreakdownCardProps> = ({
  budget,
  travelersCount,
  budgetCapInr,
}) => {
  if (!budget) {
    return (
      <Card className="p-6 text-sm text-brand-secondary">
        Budget breakdown will appear once your itinerary is saved.
      </Card>
    );
  }

  const isOver =
    budget.isOverBudget ??
    Boolean(budgetCapInr && budget.totalInr > budgetCapInr);
  const utilization =
    budget.utilizationPct ??
    (budgetCapInr
      ? Math.round((budget.totalInr / budgetCapInr) * 1000) / 10
      : null);

  const rows = [
    { label: "Intercity Transport", value: budget.transportInr },
    { label: "Accommodation", value: budget.accommodationInr },
    { label: "Food & Dining", value: budget.foodInr },
    {
      label: `Entry Tickets (${budget.ticketsCostStatus})`,
      value: budget.ticketsInr,
    },
    { label: "Local Transit", value: budget.localTransitInr },
    { label: "Misc & Buffer (10%)", value: budget.miscInr },
  ];

  const assumptions = Array.isArray(budget.assumptions)
    ? budget.assumptions
    : [];

  return (
    <Card className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-[0.25em] font-semibold text-brand-primary">
            Smart Budget Planner
          </span>
          <h2 className="font-serif text-2xl font-medium text-brand-text mt-1 flex items-center gap-1">
            <IndianRupee className="h-5 w-5 text-brand-primary" />
            {budget.totalInr.toLocaleString("en-IN")}
          </h2>
          <p className="text-xs text-brand-secondary mt-0.5">
            {formatInr(budget.perPersonInr)} per person • {travelersCount}{" "}
            traveler(s)
          </p>
        </div>
        <Badge tone="warning">Estimated Only</Badge>
      </div>

      {/* Budget Cap Progress */}
      {budgetCapInr && utilization !== null && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-brand-secondary">
              Budget Cap: {formatInr(budgetCapInr)}
            </span>
            <span
              className={`font-semibold ${
                isOver ? "text-red-700" : "text-emerald-700"
              }`}
            >
              {utilization}% utilized
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EFE9DF] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                isOver ? "bg-red-600" : "bg-brand-primary"
              }`}
              style={{ width: `${Math.min(100, utilization)}%` }}
            />
          </div>
        </div>
      )}

      {/* Over Budget Alert & Alternatives */}
      {isOver && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
            Estimated cost exceeds your budget cap
          </div>
          {budget.alternatives && budget.alternatives.length > 0 && (
            <ul className="space-y-1 pl-6 list-disc">
              {budget.alternatives.map((alt) => (
                <li key={alt.label}>
                  {alt.label}: {formatInr(alt.projectedTotalInr)} (saves{" "}
                  {formatInr(alt.savingsInr)})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Category Breakdown */}
      <div className="divide-y divide-brand-border/50 text-sm">
        {rows.map((row) => (
          <div
            key={row.label}
            className="py-2.5 flex items-center justify-between"
          >
            <span className="text-brand-secondary">{row.label}</span>
            <span className="font-medium text-brand-text">
              {formatInr(row.value)}
            </span>
          </div>
        ))}
      </div>

      {/* Unknown Ticket Fees Warning */}
      {budget.unknownTicketSitesCount > 0 && (
        <div className="rounded-2xl border border-brand-border bg-[#FAF7F2] px-4 py-3 text-xs text-brand-secondary flex items-start gap-2">
          <Info className="h-4 w-4 text-brand-accent shrink-0 mt-0.5" />
          <span>
            {budget.unknownTicketSitesCount} site(s) have unavailable ticket
            pricing and are excluded from the ticket total rather than assumed
            free.
          </span>
        </div>
      )}

      {/* Assumptions & Disclaimer */}
      {assumptions.length > 0 && (
        <div className="pt-2 border-t border-brand-border/50 space-y-1.5">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-brand-secondary">
            Assumptions &amp; Disclaimers
          </p>
          <ul className="space-y-1 text-xs text-brand-secondary font-light list-disc pl-4">
            {assumptions.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
};
