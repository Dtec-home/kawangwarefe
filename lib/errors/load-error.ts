import { CombinedGraphQLErrors } from "@apollo/client/errors";

const GENERIC = "Check your connection and try again. Nothing has been changed.";

/**
 * What to tell someone when a page or list fails to load (US-E1).
 *
 * The server's own refusal ("Not allowed to see this campaign") is plain words
 * and is shown; a network or programming failure never is: its text is
 * technical ("Failed to fetch", "Response not successful: 502").
 */
export function loadErrorMessage(error: unknown): string {
  if (CombinedGraphQLErrors.is(error)) {
    const words = error.errors.map((e) => e.message).filter(Boolean).join(" ");
    return words || GENERIC;
  }
  return GENERIC;
}
