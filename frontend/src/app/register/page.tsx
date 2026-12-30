"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, User } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldLabel, Input, Select } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { BudgetTier } from "@/types/api";

export default function RegisterPage() {
  const router = useRouter();
  const { user, isLoading, register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredBudgetTier, setPreferredBudgetTier] =
    useState<BudgetTier>("MID");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        preferredBudgetTier,
      });
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError) {
        const firstDetail = err.errors?.[0]?.message;
        setError(firstDetail || err.message);
      } else {
        setError("Unable to create account right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-6 pt-28 pb-16 bg-[#FAF7F2]">
        <Card className="w-full max-w-md p-8 md:p-10">
          <div className="space-y-2 mb-8">
            <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-brand-primary">
              Begin Your Journey
            </span>
            <h1 className="font-serif text-3xl md:text-4xl font-semibold text-brand-text">
              Create your account
            </h1>
            <p className="text-sm text-brand-secondary font-light">
              Save Indian heritage destinations and personalize your travel style.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <FieldLabel htmlFor="register-name">Full Name</FieldLabel>
              <div className="relative">
                <User className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="register-name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  placeholder="Aarav Mehta"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="register-email">Email Address</FieldLabel>
              <div className="relative">
                <Mail className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="register-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="aarav@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="register-password">Password</FieldLabel>
              <div className="relative">
                <Lock className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="register-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="register-tier">
                Preferred Travel Budget Style
              </FieldLabel>
              <Select
                id="register-tier"
                value={preferredBudgetTier}
                onChange={(e) =>
                  setPreferredBudgetTier(e.target.value as BudgetTier)
                }
              >
                <option value="BUDGET">Budget — Hostels, rail &amp; local transit</option>
                <option value="MID">Mid-Range — Boutique stays &amp; 3AC/cabs</option>
                <option value="COMFORT">Comfort — Heritage hotels &amp; private travel</option>
              </Select>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? "Creating account..." : "Create Account"}
              {!submitting && <ArrowRight className="h-4 w-4 ml-2" />}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-brand-secondary">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-brand-primary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </main>
    </>
  );
}
