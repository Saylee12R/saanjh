"use client";

import React, { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Ticket,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DynamicHeritageMap } from "@/components/map/DynamicHeritageMap";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { apiClient, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  GeoRouteResponseDto,
  HeritageItemDto,
  NearbyHeritageItemDto,
} from "@/types/api";

function renderEntryFeeText(item: HeritageItemDto): string {
  if (item.entryFeeStatus === "UNAVAILABLE") {
    return "Entry fee data unavailable — verify locally before visiting.";
  }
  const tag = item.entryFeeStatus === "ESTIMATED" ? "Estimated: " : "";
  const parts: string[] = [];
  if (item.entryFeeIndian !== null) {
    parts.push(
      item.entryFeeIndian === 0
        ? "Free (Indian)"
        : `₹${item.entryFeeIndian} (Indian)`
    );
  }
  if (item.entryFeeForeign !== null) {
    parts.push(
      item.entryFeeForeign === 0
        ? "Free (Foreign)"
        : `₹${item.entryFeeForeign} (Foreign)`
    );
  }
  return parts.length > 0 ? `${tag}${parts.join(" • ")}` : "Fee unavailable";
}

export default function HeritageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();

  const [item, setItem] = useState<HeritageItemDto | null>(null);
  const [nearby, setNearby] = useState<NearbyHeritageItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);

  const [activeRouteTarget, setActiveRouteTarget] =
    useState<NearbyHeritageItemDto | null>(null);
  const [routeResult, setRouteResult] = useState<GeoRouteResponseDto | null>(
    null
  );
  const [routeLoading, setRouteLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      apiClient.get<HeritageItemDto>(`/heritage/${slug}`, undefined, {
        cache: "no-store",
      }),
      apiClient
        .get<NearbyHeritageItemDto[]>(
          `/heritage/${slug}/nearby`,
          { radiusKm: 300, limit: 6 },
          { cache: "no-store" }
        )
        .catch(() => ({ data: [] as NearbyHeritageItemDto[] })),
    ])
      .then(([detailRes, nearbyRes]) => {
        if (!active) return;
        setItem(detailRes.data ?? null);
        setNearby(nearbyRes.data ?? []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Heritage destination not found."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!user || !item) return;
    let active = true;
    apiClient
      .get<Array<{ heritageItemId: string }>>("/bookmarks", undefined, {
        cache: "no-store",
      })
      .then((res) => {
        if (active && res.data) {
          setIsBookmarked(res.data.some((b) => b.heritageItemId === item.id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, item]);

  const handleToggleBookmark = async () => {
    if (!item) return;
    if (!user) {
      router.push(`/login?redirect=/heritage/${item.slug}`);
      return;
    }

    setActionError(null);
    try {
      if (isBookmarked) {
        await apiClient.delete(`/bookmarks/${item.id}`);
        setIsBookmarked(false);
      } else {
        await apiClient.post(`/bookmarks/${item.id}`);
        setIsBookmarked(true);
      }
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update bookmark right now."
      );
    }
  };

  const handleRouteToNearby = async (target: NearbyHeritageItemDto) => {
    if (
      !item ||
      item.latitude === null ||
      item.longitude === null ||
      target.latitude === null ||
      target.longitude === null
    ) {
      return;
    }

    setActionError(null);
    setActiveRouteTarget(target);
    setRouteLoading(true);
    try {
      const res = await apiClient.post<GeoRouteResponseDto>("/geo/route", {
        waypoints: [
          { lat: item.latitude, lng: item.longitude, label: item.title },
          { lat: target.latitude, lng: target.longitude, label: target.title },
        ],
        profile: "driving-car",
      });
      setRouteResult(res.data ?? null);
    } catch (err) {
      setRouteResult(null);
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to calculate route to nearby attraction."
      );
    } finally {
      setRouteLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20 px-6 text-center text-sm text-brand-secondary">
          Loading heritage story...
        </main>
      </>
    );
  }

  if (error || !item) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20 px-6 flex items-center justify-center">
          <Card className="max-w-md p-8 text-center space-y-4">
            <h1 className="font-serif text-2xl font-semibold text-brand-text">
              Destination Unavailable
            </h1>
            <p className="text-sm text-brand-secondary">{error}</p>
            <Link href="/explore">
              <Button variant="primary" size="sm">
                Back to Explorer
              </Button>
            </Link>
          </Card>
        </main>
      </>
    );
  }

  const mapItems: HeritageItemDto[] = [item, ...nearby];
  const hasCoordinates = item.latitude !== null && item.longitude !== null;
  const googleMapsUrl = hasCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.title} ${item.state}`)}`;

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
        <div className="max-w-6xl mx-auto px-6 md:px-12 space-y-10">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 text-sm text-brand-secondary hover:text-brand-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Heritage Explorer
          </Link>

          {/* Hero Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-brand-border/70 bg-[#EFE9DF]">
                {item.imageUrls[0] ? (
                  <Image
                    src={item.imageUrls[0]}
                    alt={item.title}
                    fill
                    unoptimized
                    priority
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-brand-secondary text-sm">
                    No image available
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="primary">{item.category}</Badge>
                  {item.isUnesco && (
                    <Badge tone="accent">UNESCO World Heritage</Badge>
                  )}
                  {item.historicalEra && (
                    <Badge>{item.historicalEra}</Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1 className="font-serif text-4xl md:text-5xl font-semibold text-brand-text">
                      {item.title}
                    </h1>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm text-brand-secondary">
                      <MapPin className="h-4 w-4 text-brand-accent" />
                      {[item.city, item.region, item.state].filter(Boolean).join(", ")}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant={isBookmarked ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => void handleToggleBookmark()}
                  >
                    <Bookmark className="h-4 w-4 mr-1.5" />
                    {isBookmarked ? "Bookmarked" : "Bookmark"}
                  </Button>
                </div>

                <p className="text-base md:text-lg leading-8 text-brand-secondary font-light">
                  {item.description}
                </p>

                {actionError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    {actionError}
                  </div>
                )}

                {item.highlights.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <h2 className="font-serif text-xl font-medium text-brand-text">
                      Key Highlights
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {item.highlights.map((h) => (
                        <Badge key={h} tone="neutral">
                          {h}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar: Visitor Logistics + Map */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="p-6 space-y-4">
                <h2 className="font-serif text-2xl font-medium text-brand-text">
                  Visitor Information
                </h2>

                <div className="space-y-3 text-sm text-brand-secondary">
                  <div className="flex items-start gap-3">
                    <Ticket className="h-4 w-4 text-brand-accent mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-brand-text">
                        Entry Tickets ({item.entryFeeStatus})
                      </p>
                      <p>{renderEntryFeeText(item)}</p>
                      {item.entryFeeNotes && (
                        <p className="text-xs text-brand-secondary/80 mt-0.5">
                          {item.entryFeeNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-brand-accent mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-brand-text">
                        Timings &amp; Visit Duration
                      </p>
                      <p>
                        {item.timings || "Timings vary"} • Suggested{" "}
                        {item.avgVisitMins} mins
                      </p>
                    </div>
                  </div>

                  {item.bestSeason && (
                    <div className="flex items-start gap-3">
                      <Calendar className="h-4 w-4 text-brand-accent mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium text-brand-text">
                          Best Time to Visit
                        </p>
                        <p>{item.bestSeason}</p>
                      </div>
                    </div>
                  )}
                </div>

                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-primary/90 transition-colors"
                >
                  <Navigation className="h-4 w-4" />
                  Navigate via Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Card>

              <DynamicHeritageMap
                items={mapItems}
                selectedSlug={item.slug}
                route={routeResult}
                routeStopSlugs={
                  activeRouteTarget ? [item.slug, activeRouteTarget.slug] : []
                }
                heightClassName="h-[320px]"
              />

              {routeResult && activeRouteTarget && (
                <Card className="p-4 text-xs space-y-1 bg-[#FDFBF7]">
                  <p className="font-medium text-brand-text">
                    Route to {activeRouteTarget.title}:{" "}
                    {routeResult.totalDistanceKm} km (~
                    {routeResult.totalDurationMins} mins)
                  </p>
                  {routeResult.notice && (
                    <p className="text-brand-secondary">{routeResult.notice}</p>
                  )}
                </Card>
              )}

              {/* Nearby Sites */}
              <Card className="p-6 space-y-4">
                <h2 className="font-serif text-xl font-medium text-brand-text">
                  Nearby Heritage Attractions
                </h2>

                {nearby.length === 0 ? (
                  <p className="text-xs text-brand-secondary font-light">
                    No other mapped heritage sites found within 300 km.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {nearby.map((n) => (
                      <div
                        key={n.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-brand-border/60 bg-[#FAF7F2] p-3"
                      >
                        <div>
                          <Link
                            href={`/heritage/${n.slug}`}
                            className="text-sm font-medium text-brand-text hover:text-brand-primary"
                          >
                            {n.title}
                          </Link>
                          <p className="text-xs text-brand-secondary">
                            {n.region} • {n.distanceKm} km away
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={routeLoading}
                          onClick={() => void handleRouteToNearby(n)}
                          className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-white px-3 py-1 text-xs font-medium text-brand-primary hover:border-brand-primary cursor-pointer"
                        >
                          <RouteIcon className="h-3.5 w-3.5" />
                          Route
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
