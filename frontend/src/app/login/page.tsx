"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldLabel, Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/dashboard";
  const { user, isLoading, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(redirectTo);
    }
  }, [isLoading, user, router, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      router.push(redirectTo);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to sign in right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-8 md:p-10">
      <div className="space-y-2 mb-8">
        <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-brand-primary">
          Welcome Back
        </span>
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-brand-text">
          Sign in to Saanjh
        </h1>
        <p className="text-sm text-brand-secondary font-light">
          Access your bookmarked heritage destinations and travel plans.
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
          <FieldLabel htmlFor="login-email">Email Address</FieldLabel>
          <div className="relative">
            <Mail className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="traveler@saanjh.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="login-password">Password</FieldLabel>
          <div className="relative">
            <Lock className="h-4 w-4 text-brand-secondary/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={submitting}
          className="w-full"
        >
          {submitting ? "Signing in..." : "Sign In"}
          {!submitting && <ArrowRight className="h-4 w-4 ml-2" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-brand-secondary">
        New to Saanjh?{" "}
        <Link
          href="/register"
          className="font-medium text-brand-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-6 pt-28 pb-16 bg-[#FAF7F2]">
        <Suspense
          fallback={
            <Card className="w-full max-w-md p-10 text-center text-sm text-brand-secondary">
              Loading sign-in form...
            </Card>
          }
        >
          <LoginForm />
        </Suspense>
      </main>
    </>
  );
}
