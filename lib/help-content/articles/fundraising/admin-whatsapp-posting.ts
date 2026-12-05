import type { HelpArticle } from "../../types";

/** ADR-0023: the posting switches for the church and each campaign. */
export const FUNDRAISING_WHATSAPP_POSTING_ARTICLE: HelpArticle = {
  slug: "fundraising-whatsapp-posting",
  title: "Switching the campaign WhatsApp posts on and off",
  category: "Fundraising",
  roles: ["admin"],
  relatedRoute: "/admin/whatsapp-posts",
  body: `The system posts to each campaign's WhatsApp group by itself. Every post is switched in the app; nothing needs a technician.

**The posts**
- **Daily totals:** today's total and the list of today's givers by name. By default it goes every evening at 21:00.
- **Post the totals when a gift arrives:** after a gift, the system waits a little for more gifts (one minute by default), then posts the daily totals. A shout-out at the bottom thanks the new givers.
- **Long list:** every giver and their total so far, in the evening after the totals (by default at 21:05).

**Who is tagged**
Names in the totals list are never tagged. Only the shout-out tags, and each gift is tagged once: the same gift is never tagged in a later post. A giver with no phone number, or who switched tagging off in their profile, is thanked by name instead. The long list never tags anyone.

**For the whole church: Admin → WhatsApp posts → Posting**
Each switch saves the moment you flip it and changes nothing else. "Pause all WhatsApp posts" stops every group post, announcements and "Send now" included, until you switch it back. You also set the wait after a gift and the most people tagged in one post.

**For one campaign: the campaign's WhatsApp posts tab → Posting**
The same switches, for this campaign only. Under each switch the tab says what will happen, for example "On — next post Fri 4 Dec, 21:00" or why nothing will go, such as "The long list is off for the whole church". A post goes only when both the church switch and the campaign switch are on. A switch that is off for the whole church cannot be turned on here.

**When a post is wrong**
Pause all posts first, then find the switch that should be off. Each campaign's post history shows what was sent and when.`,
};
