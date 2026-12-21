import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";

const replace = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
  useRouter: () => ({ replace }),
  usePathname: () => "/admin/reports",
}));

import { useUrlTab } from "@/hooks/use-url-tab";

const TABS = ["overview", "explore", "progress"] as const;

describe("useUrlTab (S6, US-E7)", () => {
  beforeEach(() => { replace.mockClear(); search = ""; });

  it("opens the tab the URL names, else the first", () => {
    search = "tab=progress";
    expect(renderHook(() => useUrlTab(TABS, "overview")).result.current[0]).toBe("progress");
    search = "tab=nonsense";
    expect(renderHook(() => useUrlTab(TABS, "overview")).result.current[0]).toBe("overview");
  });

  it("reads an old ?mode= link and tidies it on the next change", () => {
    search = "mode=explore&member=7";
    const { result } = renderHook(() => useUrlTab(TABS, "overview", { legacyParam: "mode" }));
    expect(result.current[0]).toBe("explore");
    act(() => result.current[1]("progress"));
    expect(result.current[0]).toBe("progress");
    expect(replace).toHaveBeenCalledWith("/admin/reports?member=7&tab=progress", { scroll: false });
  });

  it("the first tab keeps the plain URL", () => {
    search = "tab=explore";
    const { result } = renderHook(() => useUrlTab(TABS, "overview"));
    act(() => result.current[1]("overview"));
    expect(replace).toHaveBeenCalledWith("/admin/reports", { scroll: false });
  });
});
