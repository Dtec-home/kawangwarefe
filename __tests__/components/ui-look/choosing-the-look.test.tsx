/**
 * UI revamp S3: choosing the look (US-C1, US-C2, US-C4), with the real
 * provider and the real GraphQL documents.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

import { ClassicLookSwitch, TryNewLookBanner } from "@/components/ui-look/try-new-look-banner";
import { GET_UI_LOOK, SEND_UI_FEEDBACK, SET_UI_LOOK, SNOOZE_UI_BANNER } from "@/lib/ui-look/graphql";
import { clearUiLookCookie } from "@/lib/ui-look/cookie";
import { UiLookProvider, useUiLook } from "@/lib/ui-look/ui-look-provider";

vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => ({ isAuthenticated: true }) }));

type Look = "CLASSIC" | "NEW";
const state = (look: Look, chosen: Look | null, extra: Partial<{ canChoose: boolean; showBanner: boolean }> = {}) => ({
  __typename: "UiLookState",
  look,
  chosen,
  canChoose: true,
  showBanner: chosen === null && look === "CLASSIC",
  ...extra,
});
const uiLook = (s: ReturnType<typeof state>): MockedResponse => ({
  request: { query: GET_UI_LOOK },
  result: { data: { uiLook: s } },
});
const setLook = (look: Look): MockedResponse => ({
  request: { query: SET_UI_LOOK, variables: { look } },
  result: { data: { setUiLook: state(look, look) } },
});

function Probe() {
  const { look, chooseLook } = useUiLook();
  return (
    <div>
      <p data-testid="look">{look}</p>
      <button type="button" onClick={() => chooseLook("classic")}>
        Classic please
      </button>
    </div>
  );
}

function renderWith(mocks: MockedResponse[]) {
  return render(
    <MockedProvider mocks={mocks}>
      <UiLookProvider>
        <TryNewLookBanner />
        <ClassicLookSwitch />
        <Probe />
      </UiLookProvider>
    </MockedProvider>,
  );
}

beforeEach(() => clearUiLookCookie());
afterEach(() => clearUiLookCookie());

describe("the Try the new look banner (US-C1)", () => {
  it("shows to someone on classic who has not chosen, and Try it switches at once", async () => {
    renderWith([uiLook(state("CLASSIC", null)), setLook("NEW")]);
    const banner = await screen.findByRole("region", { name: "Try the new look" });
    await userEvent.click(screen.getByRole("button", { name: "Try it" }));
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    expect(banner).not.toBeInTheDocument();
  });

  it("Not now hides it for 14 days", async () => {
    renderWith([
      uiLook(state("CLASSIC", null)),
      {
        request: { query: SNOOZE_UI_BANNER, variables: { days: 14 } },
        result: { data: { snoozeUiBanner: state("CLASSIC", null, { showBanner: false }) } },
      },
    ]);
    await screen.findByRole("region", { name: "Try the new look" });
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Try the new look" })).toBeNull());
    expect(screen.getByTestId("look")).toHaveTextContent("classic");
  });

  it("does not show when the server says not to, or when choosing is off", async () => {
    renderWith([uiLook(state("CLASSIC", null, { showBanner: true, canChoose: false }))]);
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("classic"));
    // The answer has arrived (canChoose false): neither the banner nor the switch.
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("region", { name: "Try the new look" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Use the new look" })).toBeNull();
  });
});

describe("switching back asks why (US-C4)", () => {
  it("asks, sends the ticked reasons without the query string, then switches", async () => {
    window.history.pushState({}, "", "/admin/expenses?search=0712");
    renderWith([
      uiLook(state("NEW", "NEW")),
      {
        request: {
          query: SEND_UI_FEEDBACK,
          variables: {
            input: { fromLook: "NEW", toLook: "CLASSIC", reasons: ["cant_find"], comment: "Where is Groups?", path: "/admin/expenses" },
          },
        },
        result: { data: { sendUiFeedback: true } },
      },
      setLook("CLASSIC"),
    ]);
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    await userEvent.click(screen.getByRole("button", { name: "Classic please" }));
    const dialog = await screen.findByRole("dialog", { name: "Could you tell us why?" });
    expect(screen.getByRole("button", { name: "Send and switch" })).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: "I couldn't find a page" }));
    await userEvent.type(screen.getByLabelText("Anything else? (optional)"), "Where is Groups?");
    await userEvent.click(screen.getByRole("button", { name: "Send and switch" }));
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("classic"));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    window.history.pushState({}, "", "/");
  });

  it("Skip switches without sending anything", async () => {
    renderWith([uiLook(state("NEW", "NEW")), setLook("CLASSIC")]);
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    await userEvent.click(screen.getByRole("button", { name: "Classic please" }));
    await userEvent.click(await screen.findByRole("button", { name: "Skip" }));
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("classic"));
  });

  it("closing the question keeps the new look", async () => {
    renderWith([uiLook(state("NEW", "NEW"))]);
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    await userEvent.click(screen.getByRole("button", { name: "Classic please" }));
    await screen.findByRole("dialog", { name: "Could you tell us why?" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("look")).toHaveTextContent("new");
  });
});

describe("the classic header switch (US-C2)", () => {
  it("switches to the new look without asking", async () => {
    renderWith([uiLook(state("CLASSIC", "CLASSIC")), setLook("NEW")]);
    await userEvent.click((await screen.findAllByRole("button", { name: "Use the new look" }))[0]);
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
