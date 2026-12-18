/**
 * /admin/settings — the Settings page of the new look (UI revamp S2, US-B1–B3).
 *
 * Sections: Church structure, People and roles, Money, WhatsApp and SMS,
 * Data tools (each only with something this person may change) and My
 * preferences (look and theme). A search box finds a setting by word.
 * In the classic look this address leads to the admin Overview
 * (02_CONTRACTS.md §4), and so does it for someone with no setting at all.
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTheme } from "next-themes";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { SettingsSearch } from "@/components/layouts/new-admin/settings-frame";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { hasSettings, settingsSections } from "@/lib/navigation/registry";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";
import type { UiLook } from "@/lib/ui-look/types";

function Choice<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function MyPreferences() {
  const { look, canChoose, chooseLook } = useUiLook();
  const { theme, setTheme } = useTheme();
  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-semibold leading-none">My preferences</h2>
      </CardHeader>
      <CardContent className="space-y-4">
        {canChoose ? (
          <Choice<UiLook>
            legend="Look"
            name="ui-look"
            value={look}
            options={[
              { value: "classic", label: "Classic" },
              { value: "new", label: "New" },
            ]}
            onChange={(next) => chooseLook(next)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">The church admins have chosen one look for everybody.</p>
        )}
        {theme && (
          <Choice
            legend="Theme"
            name="theme"
            value={theme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "Same as this device" },
            ]}
            onChange={setTheme}
          />
        )}
      </CardContent>
    </Card>
  );
}

function SettingsHub() {
  const router = useRouter();
  const { look } = useUiLook();
  const viewer = useUserRole();
  const ready = !viewer.loading;
  const allowed = ready && hasSettings(viewer);

  useEffect(() => {
    if (look === "classic" || (ready && !allowed)) router.replace("/admin");
  }, [look, ready, allowed, router]);

  if (look === "classic" || !allowed) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Things you set once: church structure, people, money rules and messages." />
      <div className="max-w-md">
        <SettingsSearch viewer={viewer} onNavigate={(href) => router.push(href)} id="settings-hub-search" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {settingsSections(viewer).map((section) => (
          <Card key={section.label}>
            <CardHeader>
              <h2 className="text-base font-semibold leading-none">{section.label}</h2>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <Link href={item.href} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent">
                        <Icon aria-hidden className="h-4 w-4 text-muted-foreground" />
                        {item.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ))}
        <MyPreferences />
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AdminProtectedRoute>
      <AdminLayout>
        <SettingsHub />
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
