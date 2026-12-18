"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu, X, Heart, Home, BookOpen, Calendar, LogIn, LayoutDashboard, LogOut, Bell, Video, Target } from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/lib/auth/auth-context";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BottomNav } from "@/components/layouts/bottom-nav";
import { toast } from "sonner";
import { useInMemberFrame } from "@/components/layouts/new-member/member-frame";

export function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const { isAuthenticated, logout } = useAuth();
  const router = useRouter();
  // Inside the member frame (new look, signed in), the frame is the navigation.
  const inMemberFrame = useInMemberFrame();

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out successfully");
    router.push("/");
  };

  // Build nav links based on auth state
  const navLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/announcements", label: "Announcements", icon: Bell },
    { href: "/devotionals", label: "Devotionals", icon: BookOpen },
    { href: "/events", label: "Events", icon: Calendar },
    { href: "/sermons", label: "Sermons", icon: Video },
    { href: "/campaigns", label: "Campaigns", icon: Target },
    { href: "/contribute", label: "Give", icon: Heart, highlight: true },
    // Auth-aware: show Dashboard for logged-in users, Login for guests
    ...(isAuthenticated
      ? [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, highlight: false },
        ]
      : [
          { href: "/login", label: "Member Login", icon: LogIn, highlight: false },
        ]),
  ];

  if (inMemberFrame) return null;

  return (
    <>
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 font-bold text-lg">
            <div className="relative w-10 h-10">
              <Image
                src="/logo-mark.png"
                alt="SDA Church"
                fill
                sizes="40px"
                className="object-contain dark:invert"
              />
            </div>
            <span className="hidden sm:inline">SDA Kawangware</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return link.highlight ? (
                <Button
                  key={link.href}
                  asChild
                  className="h-11 bg-gradient-to-r from-primary to-primary/70 hover:from-primary/90 hover:to-primary/60 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  <Link href={link.href}>
                    <Icon className="w-4 h-4 mr-2" />
                    {link.label}
                  </Link>
                </Button>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Icon className="w-4 h-4" />
                  {link.label}
                </Link>
              );
            })}
            {isAuthenticated && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            )}
            {/* Theme Toggle */}
            <div className="h-9 w-px bg-border mx-2" />
            <ThemeToggle variant="button" size="icon" />
          </div>

          {/* Mobile Menu Button + Theme Toggle */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle variant="button" size="icon" />
            <button
              className="p-3"
              onClick={() => setIsOpen(!isOpen)}
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div className="md:hidden py-4 space-y-2 border-t">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return link.highlight ? (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-md transition-colors bg-gradient-to-r from-primary to-primary/70 text-primary-foreground"
                  onClick={() => setIsOpen(false)}
                >
                  <Icon className="w-5 h-5" />
                  {link.label}
                </Link>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-muted rounded-md transition-colors"
                  onClick={() => setIsOpen(false)}
                >
                  <Icon className="w-5 h-5" />
                  {link.label}
                </Link>
              );
            })}
            {isAuthenticated && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  handleLogout();
                }}
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-destructive hover:bg-muted rounded-md transition-colors w-full"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            )}
          </div>
        )}
      </div>
    </nav>
    {/* Mobile bottom navigation */}
    <BottomNav />
    </>
  );
}
