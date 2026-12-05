/** Shared WhatsApp-post fixtures (WA-3), shaped like the GraphQL answers. */
import type { CampaignPostingState, PostingDecision, WhatsAppPostingSettings } from "@/lib/graphql/whatsapp-posting";

import type { ChurchPostSettings, CampaignPostSettings, PostBlock, PostSettings } from '@/lib/whatsapp-posts/types'

const BLOCK_SPECS: Array<[string, string, string]> = [
  ['header', 'Campaign name', '📢 and the campaign title'],
  ['intro', 'Intro text', 'Your own opening words'],
  ['date_line', 'Date and time', "Today's date and the time of the post"],
  ['today_amount', "Today's total", 'Money given today and by how many givers'],
  ['late_recorded', 'Recorded late', 'Money recorded today for earlier days'],
  ['raised_so_far', 'Raised so far', 'The campaign total and % of the target'],
  ['pledged', 'Pledged', 'Money pledged'],
  ['given_today', 'Who gave today', 'Each giver today and how much'],
  ['given_earlier_days', 'Recorded for earlier days', 'Givers recorded today for earlier days'],
  ['thank_you', 'Thank-you line', "🙏 Thank you, tagging today's givers"],
  ['closing', 'Closing text', 'Your own closing words'],
  ['give_footer', 'How to give', 'Pay Bill, account and the campaign page'],
]

export function blocks(enabledAll = false): PostBlock[] {
  return BLOCK_SPECS.map(([block, label, description]) => ({
    __typename: 'WhatsAppPostBlock',
    block,
    label,
    description,
    enabled: enabledAll || block !== 'thank_you',
  })) as PostBlock[]
}

export function available(): PostBlock[] {
  return blocks().map((b) => ({ ...b, enabled: false }))
}

export function settings(o: Partial<PostSettings> = {}): PostSettings {
  return {
    scheduleKind: 'interval',
    intervalMinutes: 60,
    windowStart: '08:00',
    windowEnd: '20:00',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    fixedTimes: [],
    finalPostTime: '23:50',
    onlyWhenChanged: true,
    postWhenZero: false,
    layout: blocks(),
    introText: '',
    closingText: '',
    ...o,
  }
}

export function church(o: Partial<ChurchPostSettings> = {}): ChurchPostSettings {
  return {
    __typename: 'WhatsAppPostSettingsType',
    ...settings(),
    churchWhatsappGroupId: '',
    availableBlocks: available(),
    maxMentionsPerPost: 1024,
    maxMentionsCeiling: 1024,
    ...o,
  } as ChurchPostSettings
}

export function campaignOverride(o: Partial<CampaignPostSettings> = {}): CampaignPostSettings {
  return {
    __typename: 'CampaignPostSettingsType',
    campaignId: '9',
    useChurchDefault: true,
    scheduleKind: null,
    intervalMinutes: null,
    windowStart: null,
    windowEnd: null,
    daysOfWeek: null,
    fixedTimes: null,
    finalPostTime: null,
    noFinalPost: false,
    onlyWhenChanged: null,
    postWhenZero: null,
    layout: null,
    introText: null,
    closingText: null,
    effective: church(),
    ...o,
  } as CampaignPostSettings
}

export const PREVIEW_TEXT =
  '*📢 Church Building*\nMon 23 Nov 2026, 10:00\nToday: KES 5,000 from 3 givers\n\n1. Kamau N. – KES 2,000'

/** ADR-0023: the church posting switches as the server sends them (D9/D10 defaults). */
export function postingSettings(o: Partial<WhatsAppPostingSettings> = {}): WhatsAppPostingSettings & { __typename: string } {
  return {
    __typename: "WhatsAppPostingSettings",
    postingPaused: false,
    totalsEnabled: true,
    giftTriggerEnabled: false,
    listEnabled: false,
    taggingEnabled: false,
    giftWaitSeconds: 60,
    maxMentionsPerPost: 1024,
    maxMentionsCeiling: 1024,
    ...o,
  };
}

export function decision(o: Partial<PostingDecision> = {}): PostingDecision & { __typename: string } {
  return {
    __typename: "PostingDecision",
    on: true,
    churchOn: true,
    campaignOn: true,
    reason: "",
    nextPostAt: null,
    groupId: "120363001@g.us",
    ...o,
  };
}

export function postingState(o: Partial<CampaignPostingState> = {}): CampaignPostingState & { __typename: string } {
  return {
    __typename: "CampaignPostingState",
    campaignId: "9",
    paused: false,
    totals: decision({ nextPostAt: "2026-12-04T21:00:00+03:00" }),
    giftTrigger: decision({ on: false, churchOn: false, reason: "Posting after a gift is off for the whole church" }),
    list: decision({ on: false, churchOn: false, reason: "The long list is off for the whole church" }),
    tagging: decision({ on: false, churchOn: false, reason: "Tagging is off for the whole church" }),
    ...o,
  };
}
