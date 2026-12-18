/**
 * UI revamp S1: the look provider, the cookie and <ByLook>.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

import { GET_UI_LOOK, SET_UI_LOOK } from "@/lib/ui-look/graphql";
import { ByLook, UiLookProvider, useUiLook } from "@/lib/ui-look/ui-look-provider";
import { clearUiLookCookie, parseUiLookCookie, readUiLookCookie, writeUiLookCookie } from "@/lib/ui-look/cookie";
import { lookFromEnum, lookToEnum } from "@/lib/ui-look/types";

const auth = { isAuthenticated: true };
vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => auth }));

const state = (look: "CLASSIC" | "NEW", chosen: "CLASSIC" | "NEW" | null = null) => ({
  __typename: "UiLookState",
  look,
  chosen,
  canChoose: true,
  showBanner: chosen === null && look === "CLASSIC",
});

const uiLookMock = (look: "CLASSIC" | "NEW", chosen: "CLASSIC" | "NEW" | null = null): MockedResponse => ({
  request: { query: GET_UI_LOOK },
  result: { data: { uiLook: state(look, chosen) } },
});

function Probe() {
  const { look, chosen, confirmed, setLook } = useUiLook();
  return (
    <div>
      <p data-testid="look">{look}</p>
      <p data-testid="chosen">{chosen ?? "default"}</p>
      <p data-testid="confirmed">{String(confirmed)}</p>
      <ByLook classic={<span>classic frame</span>} new={<span>new frame</span>} />
      <button type="button" onClick={() => void setLook("new")}>Use the new look</button>
    </div>
  );
}

function renderWith(mocks: MockedResponse[], initialLook?: "classic" | "new" | null) {
  return render(
    <MockedProvider mocks={mocks}>
      <UiLookProvider initialLook={initialLook}>
        <Probe />
      </UiLookProvider>
    </MockedProvider>,
  );
}

beforeEach(() => {
  auth.isAuthenticated = true;
  clearUiLookCookie();
});
afterEach(() => clearUiLookCookie());

describe("cookie helpers", () => {
  it("reads only the two looks", () => {
    expect(parseUiLookCookie("new")).toBe("new");
    expect(parseUiLookCookie("classic")).toBe("classic");
    expect(parseUiLookCookie("fancy")).toBeNull();
    expect(parseUiLookCookie(undefined)).toBeNull();
  });

  it("writes, reads and clears ui_look", () => {
    expect(readUiLookCookie()).toBeNull();
    writeUiLookCookie("new");
    expect(readUiLookCookie()).toBe("new");
    clearUiLookCookie();
    expect(readUiLookCookie()).toBeNull();
  });

  it("maps the GraphQL enum both ways", () => {
    expect(lookFromEnum("NEW")).toBe("new");
    expect(lookFromEnum("CLASSIC")).toBe("classic");
    expect(lookFromEnum(null)).toBeNull();
    expect(lookToEnum("new")).toBe("NEW");
  });
});

describe("UiLookProvider", () => {
  it("is classic by default and draws the classic frame", async () => {
    renderWith([uiLookMock("CLASSIC")]);
    expect(screen.getByTestId("look")).toHaveTextContent("classic");
    expect(screen.getByText("classic frame")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("confirmed")).toHaveTextContent("true"));
    expect(screen.getByTestId("chosen")).toHaveTextContent("default");
  });

  it("paints first with the cookie's look, before the server answers", () => {
    renderWith([uiLookMock("NEW", "NEW")], "new");
    expect(screen.getByTestId("look")).toHaveTextContent("new");
    expect(screen.getByText("new frame")).toBeInTheDocument();
    expect(screen.getByTestId("confirmed")).toHaveTextContent("false");
  });

  it("follows the server when it disagrees with the cookie, and rewrites the cookie", async () => {
    writeUiLookCookie("new");
    renderWith([uiLookMock("CLASSIC", "CLASSIC")], "new");
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("classic"));
    expect(screen.getByTestId("chosen")).toHaveTextContent("classic");
    await waitFor(() => expect(readUiLookCookie()).toBe("classic"));
  });

  it("keeps the cookie's look when the server can't be reached", async () => {
    renderWith([{ request: { query: GET_UI_LOOK }, error: new Error("offline") }], "new");
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("look")).toHaveTextContent("new");
  });

  it("saves a new choice on the server, switches at once and writes the cookie", async () => {
    renderWith([
      uiLookMock("CLASSIC"),
      { request: { query: SET_UI_LOOK, variables: { look: "NEW" } }, result: { data: { setUiLook: state("NEW", "NEW") } } },
    ]);
    await waitFor(() => expect(screen.getByTestId("confirmed")).toHaveTextContent("true"));
    await act(async () => screen.getByRole("button", { name: "Use the new look" }).click());
    await waitFor(() => expect(screen.getByTestId("look")).toHaveTextContent("new"));
    expect(screen.getByTestId("chosen")).toHaveTextContent("new");
    expect(readUiLookCookie()).toBe("new");
  });

  it("signed out: does not ask the server, uses the cookie or classic", () => {
    auth.isAuthenticated = false;
    renderWith([]);
    expect(screen.getByTestId("look")).toHaveTextContent("classic");
    expect(screen.getByTestId("confirmed")).toHaveTextContent("true");
  });
});

describe("useUiLook outside the provider", () => {
  it("is classic and cannot change", () => {
    render(<Probe />);
    expect(screen.getByTestId("look")).toHaveTextContent("classic");
    expect(screen.getByText("classic frame")).toBeInTheDocument();
  });
});
