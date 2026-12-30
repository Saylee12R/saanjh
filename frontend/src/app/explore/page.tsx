"use client";

import React, { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  Compass,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DynamicHeritageMap } from "@/components/map/DynamicHeritageMap";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  GeoRouteResponseDto,
  HeritageCategory,
  HeritageFilterMetadataDto,
  HeritageItemDto,
  PaginationMeta,
} from "@/types/api";

function formatFeeBadge(item: HeritageItemDto): string {
  if (item.entryFeeStatus === "UNAVAILABLE") return "Fee unavailable";
  const prefix = item.entryFeeStatus === "ESTIMATED" ? "Est. " : "";
  if (item.entryFeeIndian === 0) return `${prefix}Free entry`;
  if (item.entryFeeIndian !== null) return `${prefix}₹${item.entryFeeIndian}`;
  if (item.entryFeeForeign !== null) return `${prefix}₹${item.entryFeeForeign} (Foreign)`;
  return "Fee unavailable";
}

function buildGoogleMapsUrl(stops: HeritageItemDto[]): string {
  if (stops.length === 0) return "https://www.google.com/maps";
  if (stops.length === 1) {
    const s = stops[0];
    return `https://www.google.com/maps/search/?api=1&query=${s.latitude},${s.longitude}`;
  }
  const origin = stops[0];
  const destination = stops[stops.length - 1];
  const waypoints = stops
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

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const initialSearch = searchParams.get("search") ?? "";
  const initialCategory = searchParams.get("category") ?? "";
  const initialState = searchParams.get("state") ?? "";
  const initialUnesco = searchParams.get("isUnesco") === "true";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [unescoOnly, setUnescoOnly] = useState(initialUnesco);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"split" | "grid" | "map">("split");

  const [items, setItems] = useState<HeritageItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [filters, setFilters] = useState<HeritageFilterMetadataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [routeStops, setRouteStops] = useState<HeritageItemDto[]>([]);
  const [routeResult, setRouteResult] = useState<GeoRouteResponseDto | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get<HeritageFilterMetadataDto>("/heritage/filters", undefined, {
        cache: "no-store",
      })
      .then((res) => {
        if (active && res.data) setFilters(res.data);
      })
      .catch(() => {
        // Non-blocking filter metadata load
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    apiClient
      .get<Array<{ heritageItemId: string }>>("/bookmarks", undefined, {
        cache: "no-store",
      })
      .then((res) => {
        if (active && res.data) {
          setBookmarkedIds(new Set(res.data.map((b) => b.heritageItemId)));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;

    apiClient
      .get<HeritageItemDto[]>(
        "/heritage",
        {
          page,
          limit: 12,
          ...(searchQuery && { search: searchQuery }),
          ...(category && { category: category as HeritageCategory }),
          ...(stateFilter && { state: stateFilter }),
          ...(unescoOnly && { isUnesco: true }),
        },
        { cache: "no-store" }
      )
      .then((res) => {
        if (active) {
          setItems(res.data ?? []);
          setMeta(res.meta ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Unable to load heritage destinations."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, searchQuery, category, stateFilter, unescoOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleToggleBookmark = async (heritageId: string) => {
    if (!user) {
      router.push("/login?redirect=/explore");
      return;
    }
    const isSaved = bookmarkedIds.has(heritageId);
    try {
      if (isSaved) {
        await apiClient.delete(`/bookmarks/${heritageId}`);
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(heritageId);
          return next;
        });
      } else {
        await apiClient.post(`/bookmarks/${heritageId}`);
        setBookmarkedIds((prev) => new Set(prev).add(heritageId));
      }
    } catch {
      // Keep UI state unchanged on failure
    }
  };

  const handleAddStopToRoute = (item: HeritageItemDto) => {
    if (item.latitude === null || item.longitude === null) return;
    setRouteStops((prev) => {
      if (prev.some((s) => s.id === item.id)) return prev;
      return [...prev, item];
    });
    setRouteResult(null);
    setRouteError(null);
  };

  const handleRemoveStop = (id: string) => {
    setRouteStops((prev) => prev.filter((s) => s.id !== id));
    setRouteResult(null);
  };

  const handleCalculateRoute = async () => {
    if (routeStops.length < 2) return;
    setRouteLoading(true);
    setRouteError(null);
    try {
      const res = await apiClient.post<GeoRouteResponseDto>("/geo/route", {
        waypoints: routeStops.map((s) => ({
          lat: s.latitude!,
          lng: s.longitude!,
          label: s.title,
        })),
        profile: "driving-car",
      });
      setRouteResult(res.data ?? null);
    } catch (err) {
      setRouteError(
        err instanceof ApiClientError
          ? err.message
          : "Could not calculate route."
      );
    } finally {
      setRouteLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-brand-border/60 pb-6">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-brand-primary">
              Heritage Explorer &amp; Map
            </span>
            <h1 className="font-serif text-4xl md:text-5xl font-semibold text-brand-text">
              Explore India&apos;s Living Heritage
            </h1>
            <p className="text-sm md:text-base text-brand-secondary font-light">
              Filter monuments, forts, temples, and cultural traditions across states, inspect locations on the map, and preview multi-stop travel routes.
            </p>
          </div>

          {/* View Mode Toggle */}
          <div className="inline-flex rounded-full border border-brand-border bg-white p-1 self-start">
            {(
              [
                { id: "split", label: "Split View" },
                { id: "grid", label: "Grid" },
                { id: "map", label: "Map" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === mode.id
                    ? "bg-brand-primary text-white"
                    : "text-brand-secondary hover:text-brand-text"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters & Search */}
        <Card className="p-4 md:p-5">
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
          >
            <div className="md:col-span-5 relative">
              <Search className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search monuments, cities, dynasties, or tags..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => {
                  setLoading(true);
                  setPage(1);
                  setCategory(e.target.value);
                }}
              >
                <option value="">All Categories</option>
                {(filters?.categories ?? []).map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.category} ({c.count})
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter by state"
                value={stateFilter}
                onChange={(e) => {
                  setLoading(true);
                  setPage(1);
                  setStateFilter(e.target.value);
                }}
              >
                <option value="">All States</option>
                {(filters?.states ?? []).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-2 flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={unescoOnly}
                  onChange={(e) => {
                    setLoading(true);
                    setPage(1);
                    setUnescoOnly(e.target.checked);
                  }}
                  className="rounded border-brand-border text-brand-primary"
                />
                UNESCO
              </label>

              <Button type="submit" variant="primary" size="sm">
                Search
              </Button>
            </div>
          </form>
        </Card>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Main Content Grid / Map */}
        <div
          className={`grid gap-8 ${
            viewMode === "split" ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
          }`}
        >
          {/* Destinations List */}
          {viewMode !== "map" && (
            <div className={viewMode === "split" ? "lg:col-span-7 space-y-6" : "space-y-6"}>
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[1, 2, 3, 4].map((n) => (
                    <Card key={n} className="h-72 animate-pulse bg-white/60">
                      <div />
                    </Card>
                  ))}
                </div>
              ) : items.length === 0 ? (
                <Card className="p-10 text-center space-y-3">
                  <Compass className="h-8 w-8 text-brand-accent mx-auto" />
                  <p className="font-serif text-xl text-brand-text">
                    No matching heritage sites found
                  </p>
                  <p className="text-sm text-brand-secondary font-light">
                    Try clearing one of your filters or searching another region.
                  </p>
                </Card>
              ) : (
                <div
                  className={`grid gap-6 ${
                    viewMode === "grid"
                      ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                      : "grid-cols-1 sm:grid-cols-2"
                  }`}
                >
                  {items.map((item) => {
                    const isSaved = bookmarkedIds.has(item.id);
                    const hasCoords =
                      item.latitude !== null && item.longitude !== null;
                    const inRoute = routeStops.some((s) => s.id === item.id);

                    return (
                      <Card
                        key={item.id}
                        className="overflow-hidden flex flex-col bg-[#FDFBF7] hover:shadow-[0_20px_50px_rgba(0,0,0,0.08)] transition-shadow"
                      >
                        <div className="relative h-44 bg-[#EFE9DF] overflow-hidden">
                          {item.imageUrls[0] ? (
                            <Image
                              src={item.imageUrls[0]}
                              alt={item.title}
                              fill
                              unoptimized
                              sizes="(max-width: 768px) 100vw, 33vw"
                              className="object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-brand-secondary text-xs">
                              No image
                            </div>
                          )}
                          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                            <Badge tone="primary">{item.category}</Badge>
                            {item.isUnesco && (
                              <Badge tone="accent">UNESCO</Badge>
                            )}
                          </div>
                        </div>

                        <div className="p-5 flex-1 flex flex-col space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/heritage/${item.slug}`}
                              className="font-serif text-xl font-medium text-brand-text hover:text-brand-primary transition-colors"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              aria-label={isSaved ? "Remove bookmark" : "Bookmark site"}
                              onClick={() => void handleToggleBookmark(item.id)}
                              className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                                isSaved
                                  ? "bg-brand-primary text-white border-brand-primary"
                                  : "bg-white text-brand-secondary border-brand-border hover:border-brand-primary"
                              }`}
                            >
                              <Bookmark className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-brand-secondary">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-brand-accent" />
                              {item.region}, {item.state}
                            </span>
                            <span>•</span>
                            <span>{formatFeeBadge(item)}</span>
                          </div>

                          <p className="text-sm text-brand-secondary font-light line-clamp-2 flex-1">
                            {item.summary || item.description}
                          </p>

                          <div className="pt-3 border-t border-brand-border/50 flex items-center justify-between gap-2">
                            <Link
                              href={`/heritage/${item.slug}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand-primary hover:underline"
                            >
                              Explore Details
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>

                            {hasCoords && (
                              <button
                                type="button"
                                onClick={() => handleAddStopToRoute(item)}
                                disabled={inRoute}
                                className="inline-flex items-center gap-1 text-xs font-medium text-brand-text hover:text-brand-primary disabled:opacity-50 cursor-pointer"
                              >
                                <RouteIcon className="h-3.5 w-3.5" />
                                {inRoute ? "In Route" : "+ Route"}
                              </button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!meta.hasPrev}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => Math.max(1, p - 1));
                    }}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-brand-secondary">
                    Page {meta.page} of {meta.totalPages} ({meta.total} sites)
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!meta.hasNext}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => p + 1);
                    }}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Map & Multi-Stop Route Preview */}
          {viewMode !== "grid" && (
            <div
              className={`${
                viewMode === "split" ? "lg:col-span-5" : ""
              } space-y-5 lg:sticky lg:top-24 h-fit`}
            >
              <DynamicHeritageMap
                items={items}
                route={routeResult}
                routeStopSlugs={routeStops.map((s) => s.slug)}
                heightClassName={viewMode === "map" ? "h-[580px]" : "h-[440px]"}
              />

              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-brand-primary" />
                    <h2 className="font-serif text-lg font-medium text-brand-text">
                      Multi-Stop Route Preview
                    </h2>
                  </div>
                  <Badge>{routeStops.length} stops</Badge>
                </div>

                {routeStops.length === 0 ? (
                  <p className="text-xs text-brand-secondary font-light">
                    Click &ldquo;+ Route&rdquo; on two or more mapped destinations to calculate road distances, travel duration, and preview the route on the map.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {routeStops.map((stop, idx) => (
                      <div
                        key={stop.id}
                        className="flex items-center justify-between rounded-xl border border-brand-border/60 bg-[#FAF7F2] px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-brand-text">
                          {idx + 1}. {stop.title} ({stop.region})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveStop(stop.id)}
                          className="text-red-700 hover:text-red-900 cursor-pointer"
                          aria-label={`Remove ${stop.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={routeStops.length < 2 || routeLoading}
                        onClick={() => void handleCalculateRoute()}
                      >
                        {routeLoading ? "Calculating..." : "Calculate Route"}
                      </Button>
                      <a
                        href={buildGoogleMapsUrl(routeStops)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-brand-border px-3 py-1.5 text-xs font-medium text-brand-text hover:border-brand-primary"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Open in Google Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                )}

                {routeError && (
                  <p className="text-xs text-red-700">{routeError}</p>
                )}

                {routeResult && (
                  <div className="rounded-2xl border border-brand-border/60 bg-[#FDFBF7] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-medium text-brand-text">
                      <span>
                        Total: {routeResult.totalDistanceKm} km •{" "}
                        {Math.floor(routeResult.totalDurationMins / 60)}h{" "}
                        {routeResult.totalDurationMins % 60}m
                      </span>
                      <Badge tone={routeResult.isApproximate ? "warning" : "success"}>
                        {routeResult.isApproximate ? "Estimated" : "Road Route"}
                      </Badge>
                    </div>
                    {routeResult.notice && (
                      <p className="text-[11px] text-brand-secondary">
                        {routeResult.notice}
                      </p>
                    )}
                    <ul className="space-y-1 pt-1 text-brand-secondary">
                      {routeResult.legs.map((leg) => (
                        <li key={`${leg.fromIndex}-${leg.toIndex}`}>
                          {routeStops[leg.fromIndex]?.title} →{" "}
                          {routeStops[leg.toIndex]?.title}: {leg.distanceKm} km (~
                          {leg.durationMins} mins)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ExplorePage() {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20 px-6 text-center text-sm text-brand-secondary">
            Loading heritage explorer...
          </main>
        }
      >
        <ExploreContent />
      </Suspense>
      <Footer />
    </>
  );
}
