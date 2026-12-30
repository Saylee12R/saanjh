"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  ExternalLink,
  Navigation,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BudgetBreakdownCard } from "@/components/budget/BudgetBreakdownCard";
import { DynamicHeritageMap } from "@/components/map/DynamicHeritageMap";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { FieldLabel, Input, Select } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  BudgetEstimateDto,
  BudgetTier,
  GeoRouteResponseDto,
  HeritageItemDto,
  TripDto,
} from "@/types/api";

interface EditableStop {
  localId: string;
  heritageItemId: string | null;
  customTitle: string | null;
  latitude: number | null;
  longitude: number | null;
  plannedDurationMins: number;
  travelFromPrevMins: number | null;
  distanceFromPrevKm: number | null;
  notes: string;
  heritageItem?: HeritageItemDto | null;
}

interface EditableDay {
  dayNumber: number;
  title: string;
  stops: EditableStop[];
}

function toEditableDays(trip: TripDto): EditableDay[] {
  if (!trip.days || trip.days.length === 0) {
    return Array.from({ length: trip.daysCount }, (_, i) => ({
      dayNumber: i + 1,
      title: `Day ${i + 1}`,
      stops: [],
    }));
  }

  return trip.days.map((d) => ({
    dayNumber: d.dayNumber,
    title: d.title || `Day ${d.dayNumber}`,
    stops: d.stops.map((s) => ({
      localId: s.id,
      heritageItemId: s.heritageItemId,
      customTitle: s.customTitle,
      latitude: s.latitude ?? s.heritageItem?.latitude ?? null,
      longitude: s.longitude ?? s.heritageItem?.longitude ?? null,
      plannedDurationMins: s.plannedDurationMins,
      travelFromPrevMins: s.travelFromPrevMins,
      distanceFromPrevKm: s.distanceFromPrevKm,
      notes: s.notes ?? "",
      heritageItem: s.heritageItem ?? null,
    })),
  }));
}

function buildDayGoogleMapsUrl(stops: EditableStop[]): string {
  const mapped = stops.filter(
    (s) => s.latitude !== null && s.longitude !== null
  );
  if (mapped.length === 0) return "https://www.google.com/maps";
  if (mapped.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${mapped[0].latitude},${mapped[0].longitude}`;
  }
  const origin = mapped[0];
  const destination = mapped[mapped.length - 1];
  const waypoints = mapped
    .slice(1, -1)
    .map((s) => `${s.latitude},${s.longitude}`)
    .join("|");
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.latitude},${origin.longitude}`,
    destination: `${destination.latitude},${destination.longitude}`,
    travelmode: "driving",
  });
  if (waypoints) params.set("waypoints", waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [trip, setTrip] = useState<TripDto | null>(null);
  const [days, setDays] = useState<EditableDay[]>([]);
  const [activeDayNum, setActiveDayNum] = useState(1);
  const [budget, setBudget] = useState<BudgetEstimateDto | null>(null);
  const [catalog, setCatalog] = useState<HeritageItemDto[]>([]);
  const [dayRouteState, setDayRouteState] = useState<{
    dayNumber: number;
    route: GeoRouteResponseDto | null;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [savingDays, setSavingDays] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [customStopTitle, setCustomStopTitle] = useState("");

  const [travelersInput, setTravelersInput] = useState("1");
  const [budgetCapInput, setBudgetCapInput] = useState("");
  const [budgetTierInput, setBudgetTierInput] = useState<BudgetTier>("MID");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?redirect=/trips/${id}`);
    }
  }, [authLoading, user, router, id]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      apiClient.get<TripDto>(`/trips/${id}`, undefined, { cache: "no-store" }),
      apiClient.get<BudgetEstimateDto>(`/trips/${id}/budget`, undefined, {
        cache: "no-store",
      }),
      apiClient.get<HeritageItemDto[]>(
        "/heritage",
        { limit: 50 },
        { cache: "no-store" }
      ),
    ])
      .then(([tripRes, budgetRes, catalogRes]) => {
        if (!active) return;
        const loadedTrip = tripRes.data ?? null;
        setTrip(loadedTrip);
        if (loadedTrip) {
          setDays(toEditableDays(loadedTrip));
          setTravelersInput(String(loadedTrip.travelersCount));
          setBudgetCapInput(
            loadedTrip.budgetCapInr ? String(loadedTrip.budgetCapInr) : ""
          );
          setBudgetTierInput(loadedTrip.budgetTier);
        }
        setBudget(budgetRes.data ?? loadedTrip?.budgetEstimate ?? null);
        setCatalog(catalogRes.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load trip details."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, id]);

  const activeDay = useMemo(
    () => days.find((d) => d.dayNumber === activeDayNum) ?? days[0] ?? null,
    [days, activeDayNum]
  );

  // Preview map route for active day's mapped stops
  useEffect(() => {
    if (!activeDay) return;
    const mapped = activeDay.stops.filter(
      (s) => s.latitude !== null && s.longitude !== null
    );
    if (mapped.length < 2) {
      return;
    }

    let active = true;
    const targetDayNumber = activeDay.dayNumber;
    apiClient
      .post<GeoRouteResponseDto>("/geo/route", {
        waypoints: mapped.map((s) => ({
          lat: s.latitude!,
          lng: s.longitude!,
          label: s.heritageItem?.title || s.customTitle || "Stop",
        })),
        profile: "driving-car",
      })
      .then((res) => {
        if (active) {
          setDayRouteState({
            dayNumber: targetDayNumber,
            route: res.data ?? null,
          });
        }
      })
      .catch(() => {
        if (active) {
          setDayRouteState({ dayNumber: targetDayNumber, route: null });
        }
      });

    return () => {
      active = false;
    };
  }, [activeDay]);

  const activeMapItems: HeritageItemDto[] = useMemo(() => {
    if (!activeDay) return [];
    return activeDay.stops
      .filter((s) => s.latitude !== null && s.longitude !== null)
      .map((s, idx) => {
        if (s.heritageItem) return s.heritageItem;
        return {
          id: s.localId,
          title: s.customTitle || `Stop ${idx + 1}`,
          slug: `custom-${idx}`,
          summary: null,
          description: "",
          category: "MONUMENT",
          city: null,
          region: trip?.destinationRegion ?? "",
          state: "",
          latitude: s.latitude,
          longitude: s.longitude,
          historicalEra: null,
          timings: null,
          avgVisitMins: s.plannedDurationMins,
          bestSeason: null,
          entryFeeStatus: "UNAVAILABLE",
          entryFeeIndian: null,
          entryFeeForeign: null,
          entryFeeNotes: null,
          highlights: [],
          tags: [],
          imageUrls: [],
          isUnesco: false,
          viewCount: 0,
          createdAt: "",
          updatedAt: "",
        };
      });
  }, [activeDay, trip]);

  const handleAddHeritageStop = () => {
    if (!selectedCatalogId || !activeDay) return;
    const site = catalog.find((c) => c.id === selectedCatalogId);
    if (!site) return;

    setDays((prev) =>
      prev.map((d) =>
        d.dayNumber === activeDay.dayNumber
          ? {
              ...d,
              stops: [
                ...d.stops,
                {
                  localId: `new-${Date.now()}-${Math.random()}`,
                  heritageItemId: site.id,
                  customTitle: null,
                  latitude: site.latitude,
                  longitude: site.longitude,
                  plannedDurationMins: site.avgVisitMins || 90,
                  travelFromPrevMins: null,
                  distanceFromPrevKm: null,
                  notes: "",
                  heritageItem: site,
                },
              ],
            }
          : d
      )
    );
    setSelectedCatalogId("");
    setNotice(null);
  };

  const handleAddCustomStop = () => {
    if (!customStopTitle.trim() || !activeDay) return;
    setDays((prev) =>
      prev.map((d) =>
        d.dayNumber === activeDay.dayNumber
          ? {
              ...d,
              stops: [
                ...d.stops,
                {
                  localId: `custom-${Date.now()}`,
                  heritageItemId: null,
                  customTitle: customStopTitle.trim(),
                  latitude: null,
                  longitude: null,
                  plannedDurationMins: 60,
                  travelFromPrevMins: null,
                  distanceFromPrevKm: null,
                  notes: "",
                  heritageItem: null,
                },
              ],
            }
          : d
      )
    );
    setCustomStopTitle("");
    setNotice(null);
  };

  const handleMoveStop = (index: number, direction: -1 | 1) => {
    if (!activeDay) return;
    const target = index + direction;
    if (target < 0 || target >= activeDay.stops.length) return;

    setDays((prev) =>
      prev.map((d) => {
        if (d.dayNumber !== activeDay.dayNumber) return d;
        const copy = [...d.stops];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...d, stops: copy };
      })
    );
  };

  const handleRemoveStop = (localId: string) => {
    if (!activeDay) return;
    setDays((prev) =>
      prev.map((d) =>
        d.dayNumber === activeDay.dayNumber
          ? { ...d, stops: d.stops.filter((s) => s.localId !== localId) }
          : d
      )
    );
  };

  const handleAddDay = () => {
    const nextNum = days.length + 1;
    setDays((prev) => [
      ...prev,
      { dayNumber: nextNum, title: `Day ${nextNum}`, stops: [] },
    ]);
    setActiveDayNum(nextNum);
  };

  const handleSaveItinerary = async () => {
    if (!trip) return;
    setSavingDays(true);
    setError(null);
    setNotice(null);

    try {
      const res = await apiClient.put<TripDto>(`/trips/${trip.id}/days`, {
        days: days.map((d, idx) => ({
          dayNumber: idx + 1,
          title: d.title || `Day ${idx + 1}`,
          stops: d.stops.map((s) => ({
            heritageItemId: s.heritageItemId,
            customTitle: s.customTitle,
            latitude: s.latitude,
            longitude: s.longitude,
            plannedDurationMins: s.plannedDurationMins,
            notes: s.notes.trim() || null,
          })),
        })),
      });

      if (res.data) {
        setTrip(res.data);
        setDays(toEditableDays(res.data));
        const budgetRes = await apiClient.get<BudgetEstimateDto>(
          `/trips/${trip.id}/budget`,
          undefined,
          { cache: "no-store" }
        );
        setBudget(budgetRes.data ?? res.data.budgetEstimate ?? null);
        setNotice("Itinerary saved, route times & budget recalculated.");
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save itinerary."
      );
    } finally {
      setSavingDays(false);
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    setSavingMeta(true);
    setError(null);
    setNotice(null);

    try {
      const res = await apiClient.patch<TripDto>(`/trips/${trip.id}`, {
        travelersCount: Number(travelersInput) || 1,
        budgetCapInr: budgetCapInput.trim() ? Number(budgetCapInput) : null,
        budgetTier: budgetTierInput,
      });

      if (res.data) {
        setTrip(res.data);
        const budgetRes = await apiClient.get<BudgetEstimateDto>(
          `/trips/${trip.id}/budget`,
          undefined,
          { cache: "no-store" }
        );
        setBudget(budgetRes.data ?? res.data.budgetEstimate ?? null);
        setNotice("Trip budget settings updated.");
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to update settings."
      );
    } finally {
      setSavingMeta(false);
    }
  };

  if (authLoading || loading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20 text-center text-sm text-brand-secondary">
          Loading trip workspace...
        </main>
      </>
    );
  }

  if (error && !trip) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20 flex items-center justify-center px-6">
          <Card className="max-w-md p-8 text-center space-y-4">
            <h1 className="font-serif text-2xl font-semibold text-brand-text">
              Trip Unavailable
            </h1>
            <p className="text-sm text-brand-secondary">{error}</p>
            <Link href="/dashboard">
              <Button variant="primary" size="sm">
                Back to Dashboard
              </Button>
            </Link>
          </Card>
        </main>
      </>
    );
  }

  if (!trip) return null;

  const activeDayMappedCount = activeDay
    ? activeDay.stops.filter((s) => s.latitude !== null && s.longitude !== null)
        .length
    : 0;

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-6 md:px-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-border/60 pb-6">
            <div className="space-y-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs text-brand-secondary hover:text-brand-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Dashboard
              </Link>
              <h1 className="font-serif text-4xl font-semibold text-brand-text">
                {trip.title}
              </h1>
              <p className="text-sm text-brand-secondary">
                {trip.originCity ? `${trip.originCity} → ` : ""}
                {trip.destinationRegion} • {days.length} day(s)
              </p>
            </div>

            <Button
              variant="primary"
              size="md"
              disabled={savingDays}
              onClick={() => void handleSaveItinerary()}
            >
              <Save className="h-4 w-4 mr-2" />
              {savingDays ? "Saving & Recalculating..." : "Save Itinerary"}
            </Button>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {notice}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left: Day-wise Itinerary Builder */}
            <div className="lg:col-span-7 space-y-6">
              {/* Day Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {days.map((d) => (
                  <button
                    key={d.dayNumber}
                    type="button"
                    onClick={() => setActiveDayNum(d.dayNumber)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      activeDay?.dayNumber === d.dayNumber
                        ? "bg-brand-primary text-white"
                        : "bg-white border border-brand-border text-brand-secondary hover:text-brand-text"
                    }`}
                  >
                    Day {d.dayNumber} ({d.stops.length})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-brand-primary/50 px-3 py-1.5 text-xs font-medium text-brand-primary hover:bg-brand-primary/5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Day
                </button>
              </div>

              {activeDay && (
                <Card className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <FieldLabel>Day {activeDay.dayNumber} Title</FieldLabel>
                      <Input
                        value={activeDay.title}
                        onChange={(e) => {
                          const title = e.target.value;
                          setDays((prev) =>
                            prev.map((d) =>
                              d.dayNumber === activeDay.dayNumber
                                ? { ...d, title }
                                : d
                            )
                          );
                        }}
                      />
                    </div>
                    {activeDayMappedCount > 0 && (
                      <a
                        href={buildDayGoogleMapsUrl(activeDay.stops)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-brand-border px-4 py-2 text-xs font-medium text-brand-text hover:border-brand-primary self-start sm:self-end"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Navigate Day
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {/* Stops List */}
                  {activeDay.stops.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-brand-border bg-[#FAF7F2]/60 p-6 text-center text-sm text-brand-secondary">
                      No stops added to Day {activeDay.dayNumber} yet. Add a heritage site or custom stop below.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeDay.stops.map((stop, idx) => (
                        <div
                          key={stop.localId}
                          className="rounded-2xl border border-brand-border/60 bg-[#FDFBF7] p-4 space-y-2"
                        >
                          {idx > 0 && stop.distanceFromPrevKm !== null && (
                            <p className="text-[11px] font-medium text-brand-primary">
                              ↓ ~{stop.distanceFromPrevKm} km ({stop.travelFromPrevMins} mins travel from previous stop)
                            </p>
                          )}

                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <Badge tone="primary">#{idx + 1}</Badge>
                                <span className="font-medium text-brand-text">
                                  {stop.heritageItem?.title || stop.customTitle}
                                </span>
                              </div>
                              {stop.heritageItem && (
                                <p className="text-xs text-brand-secondary mt-1">
                                  {stop.heritageItem.region},{" "}
                                  {stop.heritageItem.state}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleMoveStop(idx, -1)}
                                disabled={idx === 0}
                                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"
                                aria-label="Move stop up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveStop(idx, 1)}
                                disabled={idx === activeDay.stops.length - 1}
                                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"
                                aria-label="Move stop down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveStop(stop.localId)}
                                className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                                aria-label="Remove stop"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                            <div className="flex items-center gap-2 text-xs text-brand-secondary">
                              <Clock className="h-3.5 w-3.5 text-brand-accent shrink-0" />
                              <Input
                                type="number"
                                min={5}
                                max={720}
                                aria-label="Visit duration in minutes"
                                value={stop.plannedDurationMins}
                                onChange={(e) => {
                                  const mins = Number(e.target.value) || 60;
                                  setDays((prev) =>
                                    prev.map((d) =>
                                      d.dayNumber === activeDay.dayNumber
                                        ? {
                                            ...d,
                                            stops: d.stops.map((item) =>
                                              item.localId === stop.localId
                                                ? {
                                                    ...item,
                                                    plannedDurationMins: mins,
                                                  }
                                                : item
                                            ),
                                          }
                                        : d
                                    )
                                  );
                                }}
                                className="py-1 text-xs"
                              />
                              <span>mins</span>
                            </div>

                            <div className="sm:col-span-2">
                              <Input
                                placeholder="Notes (e.g., sunrise visit, audio guide)"
                                value={stop.notes}
                                onChange={(e) => {
                                  const notes = e.target.value;
                                  setDays((prev) =>
                                    prev.map((d) =>
                                      d.dayNumber === activeDay.dayNumber
                                        ? {
                                            ...d,
                                            stops: d.stops.map((item) =>
                                              item.localId === stop.localId
                                                ? { ...item, notes }
                                                : item
                                            ),
                                          }
                                        : d
                                    )
                                  );
                                }}
                                className="py-1 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Stop Controls */}
                  <div className="pt-4 border-t border-brand-border/50 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <FieldLabel>Add Heritage Destination</FieldLabel>
                      <div className="flex gap-2">
                        <Select
                          value={selectedCatalogId}
                          onChange={(e) => setSelectedCatalogId(e.target.value)}
                        >
                          <option value="">Select destination...</option>
                          {catalog.map((site) => (
                            <option key={site.id} value={site.id}>
                              {site.title} ({site.state})
                            </option>
                          ))}
                        </Select>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleAddHeritageStop}
                        >
                          Add
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <FieldLabel>Add Custom Stop (Meal / Transit)</FieldLabel>
                      <div className="flex gap-2">
                        <Input
                          placeholder="e.g., Local Thali Lunch"
                          value={customStopTitle}
                          onChange={(e) => setCustomStopTitle(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleAddCustomStop}
                        >
                          Add
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Day Route Map */}
              <DynamicHeritageMap
                items={activeMapItems}
                route={
                  activeDayMappedCount >= 2 &&
                  dayRouteState?.dayNumber === activeDay?.dayNumber
                    ? dayRouteState?.route ?? null
                    : null
                }
                routeStopSlugs={activeMapItems.map((m) => m.slug)}
                heightClassName="h-[340px]"
              />
            </div>

            {/* Right: Budget Settings & Smart Breakdown */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="p-6">
                <form onSubmit={handleUpdateSettings} className="space-y-4">
                  <h2 className="font-serif text-xl font-medium text-brand-text">
                    Trip Parameters
                  </h2>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <FieldLabel>Travelers</FieldLabel>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        value={travelersInput}
                        onChange={(e) => setTravelersInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <FieldLabel>Budget Cap (₹)</FieldLabel>
                      <Input
                        type="number"
                        min={100}
                        placeholder="Optional"
                        value={budgetCapInput}
                        onChange={(e) => setBudgetCapInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <FieldLabel>Tier</FieldLabel>
                      <Select
                        value={budgetTierInput}
                        onChange={(e) =>
                          setBudgetTierInput(e.target.value as BudgetTier)
                        }
                      >
                        <option value="BUDGET">Budget</option>
                        <option value="MID">Mid</option>
                        <option value="COMFORT">Comfort</option>
                      </Select>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={savingMeta}
                    className="w-full"
                  >
                    {savingMeta ? "Updating..." : "Recalculate Budget"}
                  </Button>
                </form>
              </Card>

              <BudgetBreakdownCard
                budget={budget}
                travelersCount={trip.travelersCount}
                budgetCapInr={trip.budgetCapInr}
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
