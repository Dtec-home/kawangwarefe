import type { HelpArticle } from "../types";

export const NOTIFICATION_PREFERENCES_ARTICLE: HelpArticle = {
  slug: "notification-preferences",
  title: "Choosing Your Notification Preferences",
  category: "Account & Profile",
  roles: ["member", "admin"],
  body: `The Notifications page (My Profile → "Notifications") lets you choose which updates you'd like to receive:

- Announcements — church-wide news and important notices.
- Events — upcoming services, meetings, and gatherings.
- Devotionals — daily devotionals and scripture readings.
- Contribution reminders — gentle reminders about your giving.

Every channel is switched on by default. Toggle any of them off and press "Save preferences" to apply your choice. Your choices are saved with your account, so they follow you to any phone or computer you sign in on; the page says "Saved to your account" when they are. If the connection fails, they are kept on this phone until it comes back. They don't yet change the SMS or WhatsApp messages the church sends you, and receipts are always sent. To stop other messages, please ask the church office.`,
  relatedRoute: "/profile/notifications",
  relatedTourKey: "profile_notifications_v1",
};
