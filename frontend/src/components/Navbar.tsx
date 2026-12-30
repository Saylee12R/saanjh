"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, LogOut, LayoutDashboard, ShieldCheck } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "@/lib/auth-context";

export const Navbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  const isHome = pathname === "/";
  const useSolidBar = !isHome || isScrolled;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Explore", href: "/explore" },
    { label: "AI Planner", href: "/planner" },
    { label: "Categories", href: "/#categories" },
    { label: "About", href: "/#about" },
  ];

  const handleLogout = async () => {
    await logout();
    setIsOpen(false);
    router.push("/");
  };

  return (
    <header
      className={`fixed top-0 left-0 w-full z-50 transition-all duration-500 ${
        useSolidBar
          ? "bg-[#FAF7F2]/90 backdrop-blur-md border-b border-brand-border/40 shadow-sm py-4"
          : "bg-gradient-to-b from-black/55 via-black/15 to-transparent py-6"
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <span
            className={`font-serif text-2xl font-medium tracking-tight transition-colors duration-300 ${
              useSolidBar ? "text-brand-primary" : "text-white"
            }`}
          >
            Saanjh
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-8">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`text-sm font-medium tracking-wide relative group transition-all duration-300 ${
                useSolidBar
                  ? "text-brand-text/80 hover:text-brand-primary"
                  : "text-white/90 hover:text-white hover:-translate-y-0.5"
              }`}
            >
              {link.label}
              <span
                className={`absolute left-0 bottom-[-4px] w-0 h-[2px] transition-all duration-300 group-hover:w-full ${
                  useSolidBar ? "bg-brand-primary" : "bg-white"
                }`}
              />
            </Link>
          ))}
        </nav>

        {/* Desktop Auth / CTA Buttons */}
        <div className="hidden md:flex items-center space-x-4">
          {isLoading ? (
            <div className="h-8 w-32 rounded-full bg-brand-border/30 animate-pulse" />
          ) : user ? (
            <>
              {user.role === "ADMIN" && (
                <Link
                  href="/admin/heritage"
                  className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
                    useSolidBar
                      ? "text-brand-text/80 hover:text-brand-primary"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin
                </Link>
              )}
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
                  useSolidBar
                    ? "text-brand-text/80 hover:text-brand-primary"
                    : "text-white/90 hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                {user.name.split(" ")[0]}
              </Link>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5 mr-1.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`text-sm font-medium transition-colors duration-300 ${
                  useSolidBar
                    ? "text-brand-text/80 hover:text-brand-primary"
                    : "text-white/90 hover:text-white"
                }`}
              >
                Sign In
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`md:hidden p-1 transition-colors focus:outline-none ${
            useSolidBar || isOpen
              ? "text-brand-text hover:text-brand-primary"
              : "text-white hover:text-white/80"
          }`}
          aria-label="Toggle menu"
          id="mobile-menu-toggle"
        >
          {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-y-0 right-0 w-full max-w-xs bg-[#FAF7F2] shadow-2xl z-40 transform transition-transform duration-700 ease-out border-l border-brand-border md:hidden ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full justify-between p-8 pt-24">
          <div className="flex flex-col space-y-6">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="font-serif text-xl font-medium text-brand-text hover:text-brand-primary transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <div className="h-[1px] bg-brand-border/60 my-2" />
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setIsOpen(false)}
                  className="text-base font-medium text-brand-text hover:text-brand-primary transition-colors"
                >
                  Dashboard ({user.name.split(" ")[0]})
                </Link>
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin/heritage"
                    onClick={() => setIsOpen(false)}
                    className="text-base font-medium text-brand-text hover:text-brand-primary transition-colors"
                  >
                    Admin Heritage CMS
                  </Link>
                )}
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setIsOpen(false)}
                className="text-base font-medium text-brand-text hover:text-brand-primary transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>

          <div>
            {user ? (
              <Button variant="secondary" className="w-full" onClick={handleLogout}>
                Sign Out
              </Button>
            ) : (
              <Link href="/register" onClick={() => setIsOpen(false)}>
                <Button variant="primary" className="w-full">
                  Get Started
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
