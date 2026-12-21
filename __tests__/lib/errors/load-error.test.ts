import { describe, expect, it } from "vitest";
import { CombinedGraphQLErrors } from "@apollo/client/errors";

import { loadErrorMessage } from "@/lib/errors/load-error";

describe("loadErrorMessage (US-E1)", () => {
  it("shows the server's own refusal, in its words", () => {
    const error = new CombinedGraphQLErrors({ errors: [{ message: "Not allowed to see this campaign." }] });
    expect(loadErrorMessage(error)).toBe("Not allowed to see this campaign.");
  });

  it("never shows a network failure's technical text", () => {
    expect(loadErrorMessage(new Error("Response not successful: Received status code 502"))).toBe(
      "Check your connection and try again. Nothing has been changed.",
    );
  });

  it("falls back to plain words for anything else", () => {
    expect(loadErrorMessage(undefined)).toMatch(/try again/);
  });
});
