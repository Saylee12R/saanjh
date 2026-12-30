"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  ContentStatus,
  CostAvailability,
  HeritageCategory,
  HeritageItemDto,
} from "@/types/api";

const CATEGORIES: HeritageCategory[] = [
  "TEMPLE",
  "FORT",
  "PALACE",
  "MONASTERY",
  "MUSEUM",
  "MOSQUE",
  "CHURCH",
  "MONUMENT",
  "ART",
  "DANCE",
  "MUSIC",
  "FESTIVAL",
  "CRAFT",
  "TRADITION",
];

const STATUSES: ContentStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "ARCHIVED",
];

interface FormState {
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: HeritageCategory;
  city: string;
  region: string;
  state: string;
  latitude: string;
  longitude: string;
  historicalEra: string;
  timings: string;
  avgVisitMins: string;
  bestSeason: string;
  entryFeeStatus: CostAvailability;
  entryFeeIndian: string;
  entryFeeForeign: string;
  entryFeeNotes: string;
  tags: string;
  imageUrls: string;
  isUnesco: boolean;
  status: ContentStatus;
}

const emptyForm: FormState = {
  title: "",
  slug: "",
  summary: "",
  description: "",
  category: "MONUMENT",
  city: "",
  region: "",
  state: "",
  latitude: "",
  longitude: "",
  historicalEra: "",
  timings: "",
  avgVisitMins: "90",
  bestSeason: "",
  entryFeeStatus: "UNAVAILABLE",
  entryFeeIndian: "",
  entryFeeForeign: "",
  entryFeeNotes: "",
  tags: "",
  imageUrls: "",
  isUnesco: false,
  status: "DRAFT",
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function itemToForm(item: HeritageItemDto): FormState {
  return {
    title: item.title,
    slug: item.slug,
    summary: item.summary ?? "",
    description: item.description,
    category: item.category,
    city: item.city ?? "",
    region: item.region,
    state: item.state,
    latitude: item.latitude !== null ? String(item.latitude) : "",
    longitude: item.longitude !== null ? String(item.longitude) : "",
    historicalEra: item.historicalEra ?? "",
    timings: item.timings ?? "",
    avgVisitMins: String(item.avgVisitMins ?? 90),
    bestSeason: item.bestSeason ?? "",
    entryFeeStatus: item.entryFeeStatus,
    entryFeeIndian:
      item.entryFeeIndian !== null ? String(item.entryFeeIndian) : "",
    entryFeeForeign:
      item.entryFeeForeign !== null ? String(item.entryFeeForeign) : "",
    entryFeeNotes: item.entryFeeNotes ?? "",
    tags: item.tags.join(", "),
    imageUrls: item.imageUrls.join(", "),
    isUnesco: item.isUnesco,
    status: item.status ?? "DRAFT",
  };
}

export default function AdminHeritagePage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [items, setItems] = useState<HeritageItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?redirect=/admin/heritage");
    }
  }, [authLoading, user, router]);

  const loadItems = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<HeritageItemDto[]>(
        "/admin/heritage",
        {
          limit: 50,
          ...(statusFilter && { status: statusFilter }),
        },
        { cache: "no-store" }
      );
      setItems(res.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to load heritage catalog."
      );
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN") return;
    let active = true;

    apiClient
      .get<HeritageItemDto[]>(
        "/admin/heritage",
        {
          limit: 50,
          ...(statusFilter && { status: statusFilter }),
        },
        { cache: "no-store" }
      )
      .then((res) => {
        if (active) {
          setItems(res.data ?? []);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Failed to load heritage catalog."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: HeritageItemDto) => {
    setEditingId(item.id);
    setForm(itemToForm(item));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      summary: form.summary.trim() || null,
      description: form.description.trim(),
      category: form.category,
      city: form.city.trim() || null,
      region: form.region.trim(),
      state: form.state.trim(),
      latitude: form.latitude.trim() ? Number(form.latitude) : null,
      longitude: form.longitude.trim() ? Number(form.longitude) : null,
      historicalEra: form.historicalEra.trim() || null,
      timings: form.timings.trim() || null,
      avgVisitMins: Number(form.avgVisitMins) || 90,
      bestSeason: form.bestSeason.trim() || null,
      entryFeeStatus: form.entryFeeStatus,
      entryFeeIndian:
        form.entryFeeStatus === "UNAVAILABLE" || !form.entryFeeIndian.trim()
          ? null
          : Number(form.entryFeeIndian),
      entryFeeForeign:
        form.entryFeeStatus === "UNAVAILABLE" || !form.entryFeeForeign.trim()
          ? null
          : Number(form.entryFeeForeign),
      entryFeeNotes: form.entryFeeNotes.trim() || null,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      imageUrls: form.imageUrls
        .split(",")
        .map((u) => u.trim())
        .filter(Boolean),
      isUnesco: form.isUnesco,
      status: form.status,
    };

    try {
      if (editingId) {
        await apiClient.patch<HeritageItemDto>(
          `/admin/heritage/${editingId}`,
          payload
        );
      } else {
        await apiClient.post<HeritageItemDto>("/admin/heritage", payload);
      }
      setModalOpen(false);
      await loadItems();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.errors?.[0]?.message || err.message);
      } else {
        setFormError("Failed to save heritage item.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: ContentStatus) => {
    try {
      await apiClient.patch(`/admin/heritage/${id}`, { status });
      await loadItems();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to update status."
      );
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" permanently?`)) return;
    try {
      await apiClient.delete(`/admin/heritage/${id}`);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to delete item."
      );
    }
  };

  if (authLoading || !user) {
    return (
      <>
        <Navbar />
        <main className="flex-1 flex items-center justify-center pt-28 pb-16 bg-[#FAF7F2]">
          <p className="text-sm text-brand-secondary">Loading...</p>
        </main>
      </>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <>
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-6 pt-28 pb-16 bg-[#FAF7F2]">
          <Card className="max-w-md p-8 text-center space-y-4">
            <ShieldAlert className="h-10 w-10 text-brand-primary mx-auto" />
            <h1 className="font-serif text-2xl font-semibold text-brand-text">
              Admin Access Required
            </h1>
            <p className="text-sm text-brand-secondary font-light">
              Your account role ({user.role}) cannot access heritage catalog management.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => router.push("/dashboard")}
            >
              Return to Dashboard
            </Button>
          </Card>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-[#FAF7F2] pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-6 md:px-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-brand-primary">
                Content Management
              </span>
              <h1 className="font-serif text-4xl font-semibold text-brand-text mt-1">
                Heritage Catalog CMS
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStatusFilter(e.target.value);
                }}
                className="w-44"
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                <Plus className="h-4 w-4 mr-1.5" />
                Add Destination
              </Button>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <Card className="overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-brand-secondary">
                Loading heritage items...
              </div>
            ) : items.length === 0 ? (
              <div className="p-10 text-center text-sm text-brand-secondary">
                No heritage items found for the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FDFBF7] border-b border-brand-border/60 text-xs uppercase tracking-wider text-brand-secondary">
                    <tr>
                      <th className="px-6 py-4">Destination</th>
                      <th className="px-4 py-4">Category</th>
                      <th className="px-4 py-4">Location</th>
                      <th className="px-4 py-4">Entry Fee</th>
                      <th className="px-4 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/40">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF7F2]/50">
                        <td className="px-6 py-4">
                          <div className="font-medium text-brand-text flex items-center gap-2">
                            {item.title}
                            {item.isUnesco && <Badge tone="accent">UNESCO</Badge>}
                          </div>
                          <div className="text-xs text-brand-secondary">
                            /{item.slug}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Badge tone="primary">{item.category}</Badge>
                        </td>
                        <td className="px-4 py-4 text-brand-secondary">
                          {item.region}, {item.state}
                        </td>
                        <td className="px-4 py-4 text-xs text-brand-secondary">
                          <Badge
                            tone={
                              item.entryFeeStatus === "KNOWN"
                                ? "success"
                                : item.entryFeeStatus === "ESTIMATED"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {item.entryFeeStatus}
                          </Badge>
                          {item.entryFeeStatus !== "UNAVAILABLE" &&
                            item.entryFeeIndian !== null && (
                              <span className="ml-2">₹{item.entryFeeIndian}</span>
                            )}
                        </td>
                        <td className="px-4 py-4">
                          <Badge
                            tone={
                              item.status === "PUBLISHED"
                                ? "success"
                                : item.status === "ARCHIVED"
                                  ? "neutral"
                                  : "warning"
                            }
                          >
                            {item.status ?? "DRAFT"}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {item.status !== "PUBLISHED" ? (
                              <button
                                type="button"
                                title="Publish"
                                onClick={() =>
                                  void handleStatusChange(item.id, "PUBLISHED")
                                }
                                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Archive"
                                onClick={() =>
                                  void handleStatusChange(item.id, "ARCHIVED")
                                }
                                className="p-1.5 rounded-lg text-brand-secondary hover:bg-brand-bg cursor-pointer"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-primary/10 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={() =>
                                void handleDelete(item.id, item.title)
                              }
                              className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Create / Edit Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 relative">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-full hover:bg-brand-bg text-brand-secondary cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>

              <h2 className="font-serif text-2xl font-semibold text-brand-text mb-6">
                {editingId ? "Edit Heritage Destination" : "Add Heritage Destination"}
              </h2>

              {formError && (
                <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel>Title</FieldLabel>
                    <Input
                      required
                      value={form.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title,
                          ...(!editingId && { slug: slugify(title) }),
                        }));
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>Slug</FieldLabel>
                    <Input
                      required
                      value={form.slug}
                      onChange={(e) =>
                        setForm({ ...form, slug: e.target.value.toLowerCase() })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel>Category</FieldLabel>
                    <Select
                      value={form.category}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          category: e.target.value as HeritageCategory,
                        })
                      }
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Region / District</FieldLabel>
                    <Input
                      required
                      value={form.region}
                      onChange={(e) =>
                        setForm({ ...form, region: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>State</FieldLabel>
                    <Input
                      required
                      value={form.state}
                      onChange={(e) =>
                        setForm({ ...form, state: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel>Summary</FieldLabel>
                  <Input
                    value={form.summary}
                    onChange={(e) =>
                      setForm({ ...form, summary: e.target.value })
                    }
                  />
                </div>

                <div>
                  <FieldLabel>Description (min 20 chars)</FieldLabel>
                  <Textarea
                    rows={3}
                    required
                    minLength={20}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel>Entry Fee Status</FieldLabel>
                    <Select
                      value={form.entryFeeStatus}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          entryFeeStatus: e.target.value as CostAvailability,
                        })
                      }
                    >
                      <option value="UNAVAILABLE">UNAVAILABLE</option>
                      <option value="KNOWN">KNOWN</option>
                      <option value="ESTIMATED">ESTIMATED</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Indian Entry Fee (₹)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      disabled={form.entryFeeStatus === "UNAVAILABLE"}
                      value={form.entryFeeIndian}
                      onChange={(e) =>
                        setForm({ ...form, entryFeeIndian: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Foreign Entry Fee (₹)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      disabled={form.entryFeeStatus === "UNAVAILABLE"}
                      value={form.entryFeeForeign}
                      onChange={(e) =>
                        setForm({ ...form, entryFeeForeign: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel>Latitude</FieldLabel>
                    <Input
                      type="number"
                      step="any"
                      value={form.latitude}
                      onChange={(e) =>
                        setForm({ ...form, latitude: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Longitude</FieldLabel>
                    <Input
                      type="number"
                      step="any"
                      value={form.longitude}
                      onChange={(e) =>
                        setForm({ ...form, longitude: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Publish Status</FieldLabel>
                    <Select
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as ContentStatus,
                        })
                      }
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel>Tags (comma-separated)</FieldLabel>
                    <Input
                      placeholder="fort, rajput, hilltop"
                      value={form.tags}
                      onChange={(e) =>
                        setForm({ ...form, tags: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Image URLs (comma-separated)</FieldLabel>
                    <Input
                      placeholder="/hero.png, https://..."
                      value={form.imageUrls}
                      onChange={(e) =>
                        setForm({ ...form, imageUrls: e.target.value })
                      }
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm text-brand-text cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.isUnesco}
                    onChange={(e) =>
                      setForm({ ...form, isUnesco: e.target.checked })
                    }
                    className="rounded border-brand-border text-brand-primary focus:ring-brand-primary"
                  />
                  UNESCO World Heritage Recognition
                </label>

                <div className="flex justify-end gap-3 pt-4 border-t border-brand-border/50">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : editingId ? "Update Item" : "Create Item"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
    </>
  );
}
