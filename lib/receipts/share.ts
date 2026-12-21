/**
 * Share a receipt (UI revamp S7): the phone's share sheet where there is
 * one (WhatsApp, SMS…), else the link is copied. Only the link and the
 * receipt number go out; the page itself still asks the reader to sign in.
 */
import { toast } from "sonner";

export async function shareReceipt(receiptNumber: string): Promise<void> {
  const url = `${window.location.origin}/receipts/${encodeURIComponent(receiptNumber)}`;
  const text = `Receipt ${receiptNumber}`;
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title: text, text, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Link to the receipt copied.");
  } catch (error) {
    // Closing the share sheet is not an error.
    if (error instanceof DOMException && error.name === "AbortError") return;
    toast.error("Could not share the receipt. You can copy the page address instead.");
  }
}
