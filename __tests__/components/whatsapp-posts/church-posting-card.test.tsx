/** ADR-0023 §7: the church Posting card — one field per flip, locked while saving, refusals put it back. */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));

import { ChurchPostingCard } from "@/components/whatsapp-posts/church-posting-card";
import { GET_WHATSAPP_POSTING_SETTINGS, UPDATE_WHATSAPP_POSTING_SETTINGS } from "@/lib/graphql/whatsapp-posting";
import { postingSettings } from "../../lib/whatsapp-posts/fixtures";

const load = (s = postingSettings()): MockedResponse => ({
  request: { query: GET_WHATSAPP_POSTING_SETTINGS },
  result: { data: { whatsappPostingSettings: s } },
});

const save = (input: object, result: object, delay = 0): MockedResponse => ({
  request: { query: UPDATE_WHATSAPP_POSTING_SETTINGS, variables: { input } },
  result: { data: { updateWhatsappPostingSettings: { __typename: "WhatsAppPostingSettingsResult", ...result } } },
  delay,
});

const sw = (name: string) => screen.getByRole("switch", { name });

afterEach(() => vi.clearAllMocks());

describe("ChurchPostingCard", () => {
  it("locks every switch while one saves, then shows the saved value", async () => {
    render(
      <MockedProvider mocks={[load(), save({ listEnabled: true },
        { success: true, message: "Saved.", settings: postingSettings({ listEnabled: true }) }, 50)]}>
        <ChurchPostingCard />
      </MockedProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name: "Long list" }));
    expect(sw("Daily totals")).toBeDisabled();
    expect(sw("Pause all WhatsApp posts")).toBeDisabled();
    await waitFor(() => expect(sw("Long list")).toBeEnabled());
    expect(sw("Long list")).toHaveAttribute("aria-checked", "true");
    expect(sw("Daily totals")).toHaveAttribute("aria-checked", "true");
  });

  it("keeps the server value and says why when the server refuses", async () => {
    render(
      <MockedProvider mocks={[load(), save({ postingPaused: true },
        { success: false, message: "Admin access required.", settings: null })]}>
        <ChurchPostingCard />
      </MockedProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name: "Pause all WhatsApp posts" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Admin access required."));
    expect(sw("Pause all WhatsApp posts")).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByTestId("posting-paused")).toBeNull();
  });

  it("says why when the network fails", async () => {
    render(
      <MockedProvider mocks={[load(), { request: { query: UPDATE_WHATSAPP_POSTING_SETTINGS,
        variables: { input: { taggingEnabled: true } } }, error: new Error("Network down") }]}>
        <ChurchPostingCard />
      </MockedProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name: "Tag givers in the shout-out" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Network down"));
    expect(sw("Tag givers in the shout-out")).toHaveAttribute("aria-checked", "false");
  });

  it("refuses a wait outside 30–900 without calling the server and puts the old value back", async () => {
    render(<MockedProvider mocks={[load()]}><ChurchPostingCard /></MockedProvider>);
    const box = await screen.findByLabelText("Wait after a gift (seconds)");
    fireEvent.change(box, { target: { value: "5" } });
    fireEvent.blur(box);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Wait after a gift (seconds): a whole number from 30 to 900."));
    expect(box).toHaveValue(60);
  });

  it("explains that posting after a gift needs daily totals", async () => {
    render(<MockedProvider mocks={[load(postingSettings({ totalsEnabled: false }))]}><ChurchPostingCard /></MockedProvider>);
    expect(await screen.findByText("Needs daily totals on: the post after a gift is the totals post.")).toBeInTheDocument();
  });

  it("shows the pause banner when posting is paused", async () => {
    render(<MockedProvider mocks={[load(postingSettings({ postingPaused: true }))]}><ChurchPostingCard /></MockedProvider>);
    expect(await screen.findByTestId("posting-paused")).toHaveTextContent("Nothing is posted.");
  });
});
