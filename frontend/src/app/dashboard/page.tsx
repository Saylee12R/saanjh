"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  Compass,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { FieldLabel, Input, Select } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  BookmarkDto,
  BudgetTier,
  HeritageItemDto,
  TripDto,
} from "@/types/api";

function formatEntryFeeLabel(item: HeritageItemDto): string {
  if (item.entryFeeStatus === "UNAVAILABLE") {
    return "Fee info unavailable";
  }
  const prefix = item.entryFeeStatus === "ESTIMATED" ? "Est. " : "";
  if (item.entryFeeIndian === 0) {
    return `${prefix}Free entry (Indian)`;
  }
  if (item.entryFeeIndian !== null) {
    return `${prefix}₹${item.entryFeeIndian} (Indian)`;
  }
  if (item.entryFeeForeign !== null) {
    return `${prefix}₹${item.entryFeeForeign} (Foreign)`;
  }
  return "Fee info unavailable";
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, updateProfile } = useAuth();

  const [bookmarks, setBookmarks] = useState<BookmarkDto[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);

  const [trips, setTrips] = useState<TripDto[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripError, setTripError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [tripTitle, setTripTitle] = useState("");
  const [originCity, setOriginCity] = useState("");
  const [destinationRegion, setDestinationRegion] = useState("Jaipur");
  const [daysCount, setDaysCount] = useState("3");
  const [travelersCount, setTravelersCount] = useState("2");
  const [budgetCapInr, setBudgetCapInr] = useState("15000");
  const [tripTier, setTripTier] = useState<BudgetTier>("MID");
  const [creatingTrip, setCreatingTrip] = useState(false);
  const [createTripError, setCreateTripError] = useState<string | null>(null);

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [tierDraft, setTierDraft] = useState<BudgetTier | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const name = nameDraft ?? user?.name ?? "";
  const preferredBudgetTier = tierDraft ?? user?.preferredBudgetTier ?? "MID";

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?redirect=/dashboard");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    apiClient
      .get<BookmarkDto[]>("/bookmarks", undefined, { cache: "no-store" })
      .then((res) => {
        if (active) {
          setBookmarks(res.data ?? []);
          setBookmarkError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setBookmarkError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load bookmarked destinations."
          );
        }
      })
      .finally(() => {
        if (active) setBookmarksLoading(false);
      });

    apiClient
      .get<TripDto[]>("/trips", undefined, { cache: "no-store" })
      .then((res) => {
        if (active) {
          setTrips(res.data ?? []);
          setTripError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setTripError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load saved trips."
          );
        }
      })
      .finally(() => {
        if (active) setTripsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      await updateProfile({ name: name.trim(), preferredBudgetTier });
      setProfileNotice("Preferences saved.");
    } catch (err) {
      setProfileNotice(
        err instanceof ApiClientError ? err.message : "Failed to update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveBookmark = async (heritageId: string) => {
    try {
      await apiClient.delete(`/bookmarks/${heritageId}`);
      setBookmarks((prev) =>
        prev.filter((b) => b.heritageItemId !== heritageId)
      );
    } catch (err) {
      setBookmarkError(
        err instanceof ApiClientError ? err.message : "Failed to remove bookmark."
      );
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateTripError(null);
    setCreatingTrip(true);

    try {
      const res = await apiClient.post<TripDto>("/trips", {
        title: tripTitle.trim(),
        originCity: originCity.trim() || null,
        destinationRegion: destinationRegion.trim(),
        daysCount: Number(daysCount) || 1,
        travelersCount: Number(travelersCount) || 1,
        budgetCapInr: budgetCapInr.trim() ? Number(budgetCapInr) : null,
        budgetTier: tripTier,
      });

      if (res.data) {
        setCreateOpen(false);
        router.push(`/trips/${res.data.id}`);
      }
    } catch (err) {
      setCreateTripError(
        err instanceof ApiClientError
          ? err.errors?.[0]?.message || err.message
          : "Could not create trip."
      );
    } finally {
      setCreatingTrip(false);
    }
  };

  const handleDeleteTrip = async (id: string, title: string) => {
    if (!window.confirm(`Delete trip "${title}"?`)) return;
    try {
      await apiClient.delete(`/trips/${id}`);
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setTripError(
        err instanceof ApiClientError ? err.message : "Failed to delete trip."
      );
    }
  };

  if (authLoading || !user) {
    return (
      <>
        <Navbar />
        <main className="flex-1 flex items-center justify-center pt-28 pb-16 bg-[#FAF7F2]">
          <p className="text-sm text-brand-secondary">Loading dashboard...</p>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
        <div className="max-w-6xl mx-auto px-6 md:px-12 space-y-10">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-border/60 pb-6">
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-brand-primary">
                Traveler Hub
              </span>
              <h1 className="font-serif text-4xl font-semibold text-brand-text">
                Namaste, {user.name}
              </h1>
              <p className="text-sm text-brand-secondary font-light">
                Manage your travel preferences, bookmarked sites, and multi-day itineraries.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="primary">{user.role}</Badge>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTripTier(user.preferredBudgetTier);
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New Trip
              </Button>
              {user.role === "ADMIN" && (
                <Link href="/admin/heritage">
                  <Button variant="secondary" size="sm">
                    <ShieldCheck className="h-4 w-4 mr-1.5" />
                    Manage Heritage Catalog
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Profile Preferences */}
            <Card className="lg:col-span-4 p-6 md:p-7 h-fit space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-brand-primary/10 flex items-center justify-center">
                  <UserIcon className="h-5 w-5 text-brand-primary" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-medium text-brand-text">
                    Profile &amp; Style
                  </h2>
                  <p className="text-xs text-brand-secondary">{user.email}</p>
                </div>
              </div>

              <form onSubmit={handleProfileSave} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="profile-name">Display Name</FieldLabel>
                  <Input
                    id="profile-name"
                    value={name}
                    minLength={2}
                    required
                    onChange={(e) => setNameDraft(e.target.value)}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="profile-tier">
                    Default Budget Tier
                  </FieldLabel>
                  <Select
                    id="profile-tier"
                    value={preferredBudgetTier}
                    onChange={(e) =>
                      setTierDraft(e.target.value as BudgetTier)
                    }
                  >
                    <option value="BUDGET">Budget</option>
                    <option value="MID">Mid-Range</option>
                    <option value="COMFORT">Comfort</option>
                  </Select>
                </div>

                {profileNotice && (
                  <p className="text-xs text-brand-primary font-medium">
                    {profileNotice}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingProfile}
                  className="w-full"
                >
                  {savingProfile ? "Saving..." : "Save Preferences"}
                </Button>
              </form>
            </Card>

            {/* Trips & Bookmarks */}
            <div className="lg:col-span-8 space-y-8">
              {/* Saved Trips */}
              <Card className="p-6 md:p-7 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="h-5 w-5 text-brand-primary" />
                    <h2 className="font-serif text-2xl font-medium text-brand-text">
                      Saved Trips &amp; Itineraries
                    </h2>
                  </div>
                  <Badge>{trips.length} trip(s)</Badge>
                </div>

                {tripError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                    {tripError}
                  </p>
                )}

                {tripsLoading ? (
                  <p className="text-sm text-brand-secondary py-4">
                    Loading your trips...
                  </p>
                ) : trips.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-brand-border bg-[#FAF7F2]/60 p-8 text-center space-y-3">
                    <p className="font-medium text-brand-text">
                      No trips planned yet
                    </p>
                    <p className="text-sm text-brand-secondary font-light">
                      Build a multi-day heritage itinerary with route distances and estimated costs.
                    </p>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setCreateOpen(true)}
                    >
                      <Plus className="h-4 w-4 mr-1.5" />
                      Plan Your First Trip
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {trips.map((trip) => (
                      <div
                        key={trip.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-brand-border/60 bg-[#FDFBF7] p-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/trips/${trip.id}`}
                              className="font-serif text-lg font-medium text-brand-text hover:text-brand-primary"
                            >
                              {trip.title}
                            </Link>
                            <Badge tone="primary">{trip.budgetTier}</Badge>
                            {trip.budgetEstimate && (
                              <Badge tone="warning">
                                Est. ₹{trip.budgetEstimate.totalInr.toLocaleString("en-IN")}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-brand-secondary">
                            {trip.destinationRegion} • {trip.daysCount} day(s) •{" "}
                            {trip.travelersCount} traveler(s)
                          </p>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-center">
                          <Link href={`/trips/${trip.id}`}>
                            <Button variant="secondary" size="sm">
                              Open Builder
                              <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                            </Button>
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDeleteTrip(trip.id, trip.title)
                            }
                            className="p-2 rounded-full text-red-700 hover:bg-red-50 border border-red-200 cursor-pointer"
                            aria-label={`Delete ${trip.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Bookmarks */}
              <Card className="p-6 md:p-7 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bookmark className="h-5 w-5 text-brand-primary" />
                    <h2 className="font-serif text-2xl font-medium text-brand-text">
                      Bookmarked Destinations
                    </h2>
                  </div>
                  <Badge>{bookmarks.length} saved</Badge>
                </div>

                {bookmarkError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                    {bookmarkError}
                  </p>
                )}

                {bookmarksLoading ? (
                  <p className="text-sm text-brand-secondary py-6">
                    Loading your saved destinations...
                  </p>
                ) : bookmarks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-brand-border bg-[#FAF7F2]/60 p-8 text-center space-y-2">
                    <Compass className="h-8 w-8 text-brand-accent mx-auto" />
                    <p className="font-medium text-brand-text">
                      No bookmarked heritage sites yet
                    </p>
                    <p className="text-sm text-brand-secondary font-light">
                      Save forts, temples, and monuments from the{" "}
                      <Link
                        href="/explore"
                        className="text-brand-primary hover:underline font-medium"
                      >
                        Heritage Explorer
                      </Link>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bookmarks.map((bookmark) => {
                      const item = bookmark.heritageItem;
                      if (!item) return null;

                      return (
                        <div
                          key={bookmark.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-brand-border/60 bg-[#FDFBF7] p-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/heritage/${item.slug}`}
                                className="font-serif text-lg font-medium text-brand-text hover:text-brand-primary"
                              >
                                {item.title}
                              </Link>
                              <Badge tone="primary">{item.category}</Badge>
                              {item.isUnesco && (
                                <Badge tone="accent">UNESCO</Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-brand-secondary">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-brand-accent" />
                                {item.region}, {item.state}
                              </span>
                              <span>•</span>
                              <span>{formatEntryFeeLabel(item)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              void handleRemoveBookmark(bookmark.heritageItemId)
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900 px-3 py-1.5 rounded-full border border-red-200 hover:bg-red-50 transition-colors self-start sm:self-center cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>

        {/* Create Trip Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <Card className="w-full max-w-lg p-6 md:p-8 relative">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-full hover:bg-brand-bg text-brand-secondary cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>

              <h2 className="font-serif text-2xl font-semibold text-brand-text mb-5">
                Create Multi-Day Trip
              </h2>

              {createTripError && (
                <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {createTripError}
                </div>
              )}

              <form onSubmit={handleCreateTrip} className="space-y-4">
                <div>
                  <FieldLabel>Trip Title</FieldLabel>
                  <Input
                    required
                    minLength={2}
                    placeholder="Royal Forts of Jaipur"
                    value={tripTitle}
                    onChange={(e) => setTripTitle(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel>Destination Region / State</FieldLabel>
                    <Input
                      required
                      placeholder="Jaipur"
                      value={destinationRegion}
                      onChange={(e) => setDestinationRegion(e.target.value)}
                    />
                  </div>
                  <div>
                    <FieldLabel>Origin City (optional)</FieldLabel>
                    <Input
                      placeholder="Delhi"
                      value={originCity}
                      onChange={(e) => setOriginCity(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <FieldLabel>Days</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      required
                      value={daysCount}
                      onChange={(e) => setDaysCount(e.target.value)}
                    />
                  </div>
                  <div>
                    <FieldLabel>Travelers</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={travelersCount}
                      onChange={(e) => setTravelersCount(e.target.value)}
                    />
                  </div>
                  <div>
                    <FieldLabel>Budget Cap (₹)</FieldLabel>
                    <Input
                      type="number"
                      min={100}
                      placeholder="15000"
                      value={budgetCapInr}
                      onChange={(e) => setBudgetCapInr(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel>Budget Tier</FieldLabel>
                  <Select
                    value={tripTier}
                    onChange={(e) => setTripTier(e.target.value as BudgetTier)}
                  >
                    <option value="BUDGET">Budget</option>
                    <option value="MID">Mid-Range</option>
                    <option value="COMFORT">Comfort</option>
                  </Select>
                </div>

                <div className="flex justify-end gap-3 pt-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={creatingTrip}
                  >
                    {creatingTrip ? "Creating..." : "Create & Open Builder"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
