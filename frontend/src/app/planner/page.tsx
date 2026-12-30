"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  Calendar,
  MapPin,
  MessageSquarePlus,
  Save,
  Send,
  Sparkles,
  User as UserIcon,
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
  AiChatResponseDto,
  AiConversationDetailDto,
  AiConversationSummaryDto,
  AiStructuredPlanDto,
  BudgetTier,
  GeoRouteResponseDto,
  HeritageItemDto,
  TripDto,
} from "@/types/api";

interface ChatBubble {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  plan?: AiStructuredPlanDto | null;
}

const STARTER_PROMPTS = [
  "I have ₹8,000 and 3 days. Plan a heritage trip around Jaipur.",
  "Plan a 2-day UNESCO cave & fort itinerary from Mumbai to Aurangabad for 2 travelers.",
  "Compare Hampi and Konark Sun Temple for a winter cultural trip.",
];

export default function PlannerPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [conversations, setConversations] = useState<
    AiConversationSummaryDto[]
  >([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [activePlan, setActivePlan] = useState<AiStructuredPlanDto | null>(
    null
  );
  const [planRoute, setPlanRoute] = useState<GeoRouteResponseDto | null>(null);

  const [promptInput, setPromptInput] = useState("");
  const [originCity, setOriginCity] = useState("");
  const [daysCount, setDaysCount] = useState("");
  const [travelersCount, setTravelersCount] = useState("1");
  const [budgetCapInr, setBudgetCapInr] = useState("");
  const [budgetTier, setBudgetTier] = useState<BudgetTier | "">("");

  const [sending, setSending] = useState(false);
  const [savingTrip, setSavingTrip] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const msgCounterRef = useRef(0);

  useEffect(() => {
    if (!user) return;
    let active = true;

    apiClient
      .get<AiConversationSummaryDto[]>("/ai/conversations", undefined, {
        cache: "no-store",
      })
      .then((res) => {
        if (active) setConversations(res.data ?? []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user]);

  const groundedMapItems: HeritageItemDto[] = useMemo(() => {
    if (!activePlan?.heritageSites) return [];
    return Object.values(activePlan.heritageSites)
      .filter((s) => s.latitude !== null && s.longitude !== null)
      .map((s) => ({
        id: s.id,
        title: s.title,
        slug: s.slug,
        summary: null,
        description: "",
        category: s.category,
        city: null,
        region: s.region,
        state: s.state,
        latitude: s.latitude,
        longitude: s.longitude,
        historicalEra: null,
        timings: null,
        avgVisitMins: 90,
        bestSeason: null,
        entryFeeStatus: s.entryFeeStatus,
        entryFeeIndian: s.entryFeeIndian,
        entryFeeForeign: null,
        entryFeeNotes: null,
        highlights: [],
        tags: [],
        imageUrls: [],
        isUnesco: s.isUnesco,
        viewCount: 0,
        createdAt: "",
        updatedAt: "",
      }));
  }, [activePlan]);

  useEffect(() => {
    if (!activePlan) return;
    const orderedIds = activePlan.days.flatMap((d) =>
      d.stops
        .map((s) => s.heritageItemId)
        .filter((id): id is string => Boolean(id))
    );
    const waypoints = orderedIds
      .map((id) => activePlan.heritageSites?.[id])
      .filter((s) => s && s.latitude !== null && s.longitude !== null)
      .map((s) => ({
        lat: s!.latitude!,
        lng: s!.longitude!,
        label: s!.title,
      }));

    if (waypoints.length < 2) {
      return;
    }

    let active = true;
    apiClient
      .post<GeoRouteResponseDto>("/geo/route", {
        waypoints,
        profile: "driving-car",
      })
      .then((res) => {
        if (active) setPlanRoute(res.data ?? null);
      })
      .catch(() => {
        if (active) setPlanRoute(null);
      });

    return () => {
      active = false;
    };
  }, [activePlan]);

  const handleLoadConversation = async (id: string) => {
    setError(null);
    try {
      const res = await apiClient.get<AiConversationDetailDto>(
        `/ai/conversations/${id}`,
        undefined,
        { cache: "no-store" }
      );
      if (!res.data) return;
      setConversationId(res.data.id);
      const loadedBubbles: ChatBubble[] = res.data.messages
        .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
        .map((m) => ({
          id: m.id,
          role: m.role === "USER" ? "USER" : "ASSISTANT",
          content: m.content,
          plan: m.structuredPlan ?? null,
        }));
      setMessages(loadedBubbles);
      const lastPlan = [...loadedBubbles].reverse().find((m) => m.plan)?.plan;
      setActivePlan(lastPlan ?? null);
      setPlanRoute(null);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load conversation."
      );
    }
  };

  const handleNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setActivePlan(null);
    setPlanRoute(null);
    setError(null);
  };

  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? promptInput).trim();
    if (text.length < 2 || sending) return;

    setError(null);
    setSending(true);
    if (!textOverride) setPromptInput("");

    msgCounterRef.current += 1;
    const tempUserId = `u-${msgCounterRef.current}`;
    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "USER", content: text },
    ]);

    try {
      const constraints = {
        ...(originCity.trim() && { originCity: originCity.trim() }),
        ...(daysCount.trim() && { daysCount: Number(daysCount) }),
        ...(travelersCount.trim() && {
          travelersCount: Number(travelersCount),
        }),
        ...(budgetCapInr.trim() && { budgetCapInr: Number(budgetCapInr) }),
        ...(budgetTier && { budgetTier }),
      };

      const res = await apiClient.post<AiChatResponseDto>("/ai/chat", {
        ...(conversationId && { conversationId }),
        message: text,
        ...(Object.keys(constraints).length > 0 && { constraints }),
      });

      const payload = res.data;
      if (payload) {
        if (payload.conversationId) {
          setConversationId(payload.conversationId);
        }
        msgCounterRef.current += 1;
        const fallbackAssistantId = `a-${msgCounterRef.current}`;
        setMessages((prev) => [
          ...prev,
          {
            id: payload.messageId || fallbackAssistantId,
            role: "ASSISTANT",
            content: payload.replyText,
            plan: payload.plan,
          },
        ]);
        if (payload.plan) {
          setActivePlan(payload.plan);
          setPlanRoute(null);
        }
        if (user) {
          apiClient
            .get<AiConversationSummaryDto[]>("/ai/conversations", undefined, {
              cache: "no-store",
            })
            .then((convRes) => setConversations(convRes.data ?? []))
            .catch(() => {});
        }
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to contact AI Travel Assistant."
      );
    } finally {
      setSending(false);
    }
  };

  const handleSavePlanAsTrip = async () => {
    if (!activePlan) return;
    if (!user) {
      router.push("/login?redirect=/planner");
      return;
    }

    setSavingTrip(true);
    setError(null);
    try {
      let savedTrip: TripDto | undefined;
      if (conversationId) {
        const res = await apiClient.post<TripDto>(
          `/ai/conversations/${conversationId}/apply`,
          {}
        );
        savedTrip = res.data;
      } else {
        const res = await apiClient.post<TripDto>("/trips", {
          title: activePlan.title,
          originCity: activePlan.originCity ?? null,
          destinationRegion: activePlan.destinationRegion,
          daysCount: activePlan.days.length,
          travelersCount: activePlan.travelersCount,
          budgetCapInr: activePlan.budgetCapInr ?? null,
          budgetTier: activePlan.budgetTier,
          days: activePlan.days,
        });
        savedTrip = res.data;
      }

      if (savedTrip) {
        router.push(`/trips/${savedTrip.id}`);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save AI plan to trips."
      );
    } finally {
      setSavingTrip(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
        <div className="max-w-[1400px] mx-auto px-6 md:px-12 space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-border/60 pb-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-brand-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-primary">
                <Sparkles className="h-3.5 w-3.5 text-brand-accent" />
                AI Travel Agent
              </div>
              <h1 className="font-serif text-4xl md:text-5xl font-semibold text-brand-text">
                Plan Your Heritage Journey
              </h1>
              <p className="text-sm md:text-base text-brand-secondary font-light">
                Describe your budget, days, and interests. Saanjh AI queries verified Indian heritage records, road routes, and regional cost baselines—never inventing live booking prices.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {user && conversations.length > 0 && (
                <Select
                  aria-label="Recent AI conversations"
                  value={conversationId ?? ""}
                  onChange={(e) => {
                    if (e.target.value) void handleLoadConversation(e.target.value);
                  }}
                  className="w-56"
                >
                  <option value="">Recent conversations...</option>
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              )}
              <Button variant="secondary" size="sm" onClick={handleNewChat}>
                <MessageSquarePlus className="h-4 w-4 mr-1.5" />
                New Chat
              </Button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Chat & Constraints */}
            <div className="lg:col-span-6 space-y-5">
              {/* Optional Trip Constraints */}
              <Card className="p-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <FieldLabel>Origin</FieldLabel>
                    <Input
                      placeholder="Delhi"
                      value={originCity}
                      onChange={(e) => setOriginCity(e.target.value)}
                      className="py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Days</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      placeholder="3"
                      value={daysCount}
                      onChange={(e) => setDaysCount(e.target.value)}
                      className="py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Travelers</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={travelersCount}
                      onChange={(e) => setTravelersCount(e.target.value)}
                      className="py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Budget (₹)</FieldLabel>
                    <Input
                      type="number"
                      min={100}
                      placeholder="8000"
                      value={budgetCapInr}
                      onChange={(e) => setBudgetCapInr(e.target.value)}
                      className="py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel>Tier</FieldLabel>
                    <Select
                      value={budgetTier}
                      onChange={(e) =>
                        setBudgetTier(e.target.value as BudgetTier | "")
                      }
                      className="py-1.5 text-xs"
                    >
                      <option value="">Auto</option>
                      <option value="BUDGET">Budget</option>
                      <option value="MID">Mid</option>
                      <option value="COMFORT">Comfort</option>
                    </Select>
                  </div>
                </div>
              </Card>

              {/* Chat Card */}
              <Card className="overflow-hidden flex flex-col h-[560px]">
                <div className="px-6 py-4 bg-[#FDFBF7] border-b border-brand-border/60 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-[#F3E7D8] flex items-center justify-center border border-brand-accent/30">
                      <Bot className="h-5 w-5 text-brand-primary" />
                    </div>
                    <div>
                      <p className="font-serif text-sm font-semibold text-brand-text">
                        Saanjh Historian &amp; Planner
                      </p>
                      <p className="text-[11px] text-brand-secondary">
                        Gemini Tool-Calling Agent
                      </p>
                    </div>
                  </div>
                  {!user && (
                    <Badge tone="warning">Guest Preview</Badge>
                  )}
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {messages.length === 0 ? (
                    <div className="space-y-4 pt-4">
                      <p className="text-sm text-brand-secondary font-light">
                        Ask anything about Indian heritage or describe your trip goals. Try one of these:
                      </p>
                      <div className="space-y-2">
                        {STARTER_PROMPTS.map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => void handleSendMessage(sample)}
                            className="w-full text-left rounded-2xl border border-brand-border bg-[#FAF7F2] hover:bg-white hover:border-brand-primary px-4 py-3 text-xs text-brand-text transition-colors cursor-pointer"
                          >
                            {sample}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-3 ${
                          msg.role === "USER" ? "justify-end" : "justify-start"
                        }`}
                      >
                        {msg.role === "ASSISTANT" && (
                          <div className="h-8 w-8 rounded-lg bg-brand-accent/15 flex items-center justify-center shrink-0">
                            <Bot className="h-4 w-4 text-brand-primary" />
                          </div>
                        )}
                        <div
                          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[82%] whitespace-pre-wrap ${
                            msg.role === "USER"
                              ? "bg-brand-primary text-white rounded-tr-none"
                              : "bg-[#FAF6F1] border border-brand-border/70 text-brand-text rounded-tl-none"
                          }`}
                        >
                          {msg.content}
                          {msg.plan && (
                            <div className="mt-2 pt-2 border-t border-brand-border/50">
                              <button
                                type="button"
                                onClick={() => setActivePlan(msg.plan!)}
                                className="text-xs font-medium text-brand-primary hover:underline cursor-pointer"
                              >
                                View structured itinerary &amp; budget →
                              </button>
                            </div>
                          )}
                        </div>
                        {msg.role === "USER" && (
                          <div className="h-8 w-8 rounded-lg bg-[#F3E7D8] flex items-center justify-center shrink-0">
                            <UserIcon className="h-4 w-4 text-brand-primary" />
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  {sending && (
                    <div className="flex items-center gap-2 text-xs text-brand-secondary">
                      <Bot className="h-4 w-4 text-brand-accent animate-pulse" />
                      Searching heritage records, routes &amp; budget baselines...
                    </div>
                  )}
                </div>

                {/* Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendMessage();
                  }}
                  className="p-4 bg-[#FDFBF7] border-t border-brand-border/60 flex items-center gap-3"
                >
                  <Input
                    placeholder="e.g. I have ₹8,000 and 3 days around Jaipur..."
                    value={promptInput}
                    disabled={sending}
                    onChange={(e) => setPromptInput(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={sending || promptInput.trim().length < 2}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </Card>
            </div>

            {/* Right: Grounded Plan, Map & Budget */}
            <div className="lg:col-span-6 space-y-6">
              {!activePlan ? (
                <Card className="p-10 text-center space-y-3">
                  <Calendar className="h-9 w-9 text-brand-accent mx-auto" />
                  <h2 className="font-serif text-2xl font-medium text-brand-text">
                    Structured Itinerary Preview
                  </h2>
                  <p className="text-sm text-brand-secondary font-light max-w-md mx-auto">
                    Ask the AI assistant to plan a trip and your day-by-day itinerary, interactive route map, and estimated budget breakdown will appear here.
                  </p>
                </Card>
              ) : (
                <>
                  <Card className="p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="primary">{activePlan.budgetTier}</Badge>
                          <Badge>{activePlan.daysCount} day(s)</Badge>
                          <Badge>{activePlan.travelersCount} traveler(s)</Badge>
                        </div>
                        <h2 className="font-serif text-2xl md:text-3xl font-semibold text-brand-text mt-2">
                          {activePlan.title}
                        </h2>
                        <p className="text-xs text-brand-secondary mt-1 inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-brand-accent" />
                          {activePlan.originCity
                            ? `${activePlan.originCity} → `
                            : ""}
                          {activePlan.destinationRegion}
                        </p>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        disabled={savingTrip}
                        onClick={() => void handleSavePlanAsTrip()}
                      >
                        <Save className="h-4 w-4 mr-1.5" />
                        {user
                          ? savingTrip
                            ? "Saving..."
                            : "Save to My Trips"
                          : "Sign In to Save"}
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {activePlan.days.map((day) => (
                        <div
                          key={day.dayNumber}
                          className="rounded-2xl border border-brand-border/60 bg-[#FDFBF7] p-4 space-y-2.5"
                        >
                          <h3 className="font-serif text-lg font-medium text-brand-text">
                            Day {day.dayNumber}: {day.title}
                          </h3>
                          {day.summary && (
                            <p className="text-xs text-brand-secondary font-light">
                              {day.summary}
                            </p>
                          )}
                          <ul className="space-y-2 pt-1">
                            {day.stops.map((stop, idx) => {
                              const site = stop.heritageItemId
                                ? activePlan.heritageSites?.[stop.heritageItemId]
                                : undefined;

                              return (
                                <li
                                  key={`${day.dayNumber}-${idx}`}
                                  className="flex items-start justify-between gap-3 text-xs border-t border-brand-border/40 pt-2"
                                >
                                  <div>
                                    {site ? (
                                      <Link
                                        href={`/heritage/${site.slug}`}
                                        className="font-medium text-brand-primary hover:underline"
                                      >
                                        {site.title}
                                      </Link>
                                    ) : (
                                      <span className="font-medium text-brand-text">
                                        {stop.customTitle}
                                      </span>
                                    )}
                                    {stop.notes && (
                                      <p className="text-brand-secondary font-light mt-0.5">
                                        {stop.notes}
                                      </p>
                                    )}
                                  </div>
                                  <span className="text-brand-secondary shrink-0">
                                    ~{stop.plannedDurationMins} mins
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {groundedMapItems.length > 0 && (
                    <DynamicHeritageMap
                      items={groundedMapItems}
                      route={planRoute}
                      routeStopSlugs={groundedMapItems.map((m) => m.slug)}
                      heightClassName="h-[320px]"
                    />
                  )}

                  <BudgetBreakdownCard
                    budget={activePlan.budgetEstimate}
                    travelersCount={activePlan.travelersCount}
                    budgetCapInr={activePlan.budgetCapInr ?? null}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
