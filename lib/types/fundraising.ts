/**
 * Fundraising GraphQL contract as TypeScript types (Fundraising S0, frozen).
 *
 * Mirrors church_BE/fundraising/api/schema.graphql field for field. UI lanes
 * write their own GraphQL documents under lib/graphql/fundraising/ and type the
 * results with these interfaces. A change is a REQUEST to the Integrator,
 * made together with the backend SDL change.
 *
 * Money is a string (Decimal as text), as everywhere else in the schema.
 */

export type CampaignStatus = "DRAFT" | "PENDING_APPROVAL" | "ACTIVE" | "PAUSED" | "CLOSED";
export type PledgeStatus = "PENDING_OTP" | "OPEN" | "FULFILLED" | "OVERDUE" | "CANCELLED";
export type ChampionStatus = "PENDING" | "ACTIVE" | "INACTIVE";

/** Money moved in from another fund, one bulk line (ADR-0025): "From CHILDREN (Shamba)". */
export interface CampaignTransferLine {
  __typename?: "CampaignTransferLineType";
  id: string;
  label: string;
  amount: string;
  date: string;
}

export interface CampaignProgress {
  target: string;
  /** Gifts plus money moved in from other funds. */
  raised: string;
  remaining: string;
  percent: number;
  donorCount: number;
  giftCount: number;
  pledged: string;
}

export interface GalleryItem {
  kind: "image" | "youtube" | string;
  url: string;
}

export interface ReminderPolicy {
  frequency: "none" | "weekly" | "monthly" | string;
  daysBeforeDue: number;
  overdueNotices: number;
}

export interface PaymentInstructions {
  paybillNumber: string;
  accountReference: string;
  text: string;
}

/** What counts towards a campaign (ADR-0013, ADR-0021). */
export type CampaignCountingMode = "TAGGED" | "DEPARTMENT" | "PURPOSE";

/** How far back a department or purpose campaign counts (ADR-0021, D8). */
export type CampaignCountFrom = "START" | "DATE" | "ALL";

/** A campaign named next to another, e.g. one it shares money with (D16). */
export interface CampaignRef {
  id: string;
  title: string;
}

/** campaignScopePreview: what a campaign would start with, and what its department campaign keeps. */
export interface CampaignScopePreview {
  startingTotal: string;
  startingCount: number;
  departmentCampaign: CampaignRef | null;
  departmentTotalNow: string | null;
  departmentTotalAfter: string | null;
  conflict: string;
}

/** The newest automatic WhatsApp group post for a campaign (staff only). */
export interface LeaderboardPost {
  status: "queued" | "sent" | "failed" | "skipped" | string;
  attempts: number;
  lastError: string;
  sentAt: string | null;
  createdAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  slug: string;
  summary: string;
  story: string;
  coverImageUrl: string;
  gallery: GalleryItem[];
  categoryId: string;
  categoryName: string;
  purposeId: string | null;
  purposeName: string | null;
  targetAmount: string;
  startDate: string | null;
  endDate: string | null;
  paybillCode: string;
  whatsappGroupId: string;
  /** ADR-0015: the 23:50 daily total post. */
  dailyTotalEnabled?: boolean;
  dailyTotalPostWhenZero?: boolean;
  /** ADR-0023: switched on the WhatsApp posts tab, never by the campaign form. */
  giftTriggerEnabled?: boolean;
  listPostingEnabled?: boolean;
  /** WA-2: tag identified givers (who allow it) in group posts. */
  whatsappMentionsEnabled?: boolean;
  status: CampaignStatus;
  isPublic: boolean;
  allowPledges: boolean;
  allowChampions: boolean;
  /** ADR-0027: "<paybillCode>-KIDS" gives for the payer's children (optional for older fixtures). */
  kidsCodeOn?: boolean;
  kidsCode?: string;
  reminderPolicy: ReminderPolicy;
  createdByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  closedByName: string | null;
  closedAt: string | null;
  createdAt: string;
  publicUrl: string;
  paymentInstructions: PaymentInstructions;
  progress: CampaignProgress;
  canApprove: boolean;
  countingMode: CampaignCountingMode;
  /** A counting change waiting for a second approver. */
  requestedCountingMode: CampaignCountingMode | null;
  countingModeRequestedBy: string | null;
  /** The viewer may approve that change (not the requester, not the creator). */
  canApproveCountingMode: boolean;
  /** ADR-0021: department and purpose campaigns. */
  countFromMode: CampaignCountFrom;
  countFromDate: string | null;
  takesUntargeted: boolean;
  alsoInDepartmentCampaign: boolean;
  /** Campaigns whose totals include the same gifts as this one (D16). */
  overlapsWith: CampaignRef[];
  lastLeaderboardPost: LeaderboardPost | null;
}

export interface CampaignInput {
  title: string;
  categoryId: string;
  targetAmount: string;
  paybillCode: string;
  /** Left out or null = keep the current value; "" clears it. */
  whatsappGroupId?: string | null;
  /** Draft and awaiting approval only; left out or null = keep. */
  countingMode?: CampaignCountingMode | null;
  /** ADR-0021; draft and awaiting approval only; left out or null = keep. */
  countFromMode?: CampaignCountFrom | null;
  countFromDate?: string | null;
  alsoInDepartmentCampaign?: boolean | null;
  summary?: string;
  story?: string;
  coverImageUrl?: string;
  gallery?: GalleryItem[] | null;
  purposeId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isPublic?: boolean;
  allowPledges?: boolean;
  allowChampions?: boolean;
  dailyTotalEnabled?: boolean;
  dailyTotalPostWhenZero?: boolean;
  /** ADR-0023: switched on the WhatsApp posts tab, never by the campaign form. */
  giftTriggerEnabled?: boolean;
  listPostingEnabled?: boolean;
  /** WA-2: left out (null) = keep. */
  whatsappMentionsEnabled?: boolean | null;
  reminderPolicy?: Partial<ReminderPolicy> | null;
}

export interface MutationResult {
  success: boolean;
  message: string;
}

export interface CampaignResponse extends MutationResult {
  campaign: Campaign | null;
}

export interface CampaignUpdate {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  publishedAt: string | null;
  smsSentAt: string | null;
  postedByName: string | null;
}

export interface CampaignUpdateResponse extends MutationResult {
  update: CampaignUpdate | null;
}

/** Public view: aggregates only, never donor names. */
export interface PublicCampaign {
  slug: string;
  title: string;
  summary: string;
  story: string;
  coverImageUrl: string;
  gallery: GalleryItem[];
  targetAmount: string;
  endDate: string | null;
  daysLeft: number | null;
  isAcceptingGifts: boolean;
  /** Closed: the page still opens, with its final totals and no way to give. */
  isClosed: boolean;
  allowPledges: boolean;
  allowChampions: boolean;
  categoryId: string;
  /** Sent with the gift so a department's auto-split never splits campaign money. */
  purposeId: string | null;
  campaignId: string;
  /** Carries ?v=<previewVersion>, so a shared link's WhatsApp preview is never stale. */
  publicUrl: string;
  /** Changes whenever what the link preview shows changes (DEPARTMENT_CAMPAIGNS D14). */
  previewVersion: string;
  paymentInstructions: PaymentInstructions;
  progress: CampaignProgress;
  updates: CampaignUpdate[];
}

export interface ContributorEntry {
  rank: number;
  name: string;
  amount: string;
  giftCount: number;
  lastGivenAt: string;
}

/** Decision 7: every donor named with their cumulative amount. */
export interface WhatsAppContributorList {
  text: string;
  contributorCount: number;
  totalAmount: string;
  asAt: string;
  shareUrl: string;
}

export interface Pledge {
  id: string;
  memberId: string;
  memberName: string;
  campaignId: string | null;
  campaignTitle: string | null;
  /** For "Pay balance": /contribute?campaign=<slug>. */
  campaignSlug: string | null;
  categoryId: string | null;
  categoryName: string | null;
  amount: string;
  paid: string;
  balance: string;
  dueDate: string | null;
  status: PledgeStatus;
  source: string;
  createdAt: string;
}

export interface PledgeInput {
  amount: string;
  campaignId?: string | null;
  categoryId?: string | null;
  dueDate?: string | null;
}

export interface PledgeResponse extends MutationResult {
  pledge: Pledge | null;
}

export interface GuestPledgeStartResponse extends MutationResult {
  pledgeId: string | null;
}

export interface PledgeSummary {
  pledged: string;
  paid: string;
  outstanding: string;
  pledgeCount: number;
}

export interface StatementRow {
  on: string;
  description: string;
  channel: string;
  moneyIn: string;
  moneyOut: string;
  balance: string;
}

export interface CampaignStatement {
  campaignId: string;
  dateFrom: string | null;
  dateTo: string | null;
  rows: StatementRow[];
  totalIn: string;
  totalOut: string;
  balance: string;
  /** ADR-0025: transfers in, within the statement's dates (already in rows and totalIn). */
  transfersIn?: CampaignTransferLine[];
  transferTotal?: string;
}

export interface Champion {
  id: string;
  campaignId: string;
  campaignTitle: string;
  campaignSlug: string;
  memberName: string;
  code: string;
  personalTarget: string | null;
  status: ChampionStatus;
  showOnLeaderboard: boolean;
  raised: string;
  donorCount: number;
  publicUrl: string;
  paymentInstructions: PaymentInstructions;
  /** ADR-0016: the champion's switch (on by default). */
  showOwnGiving: boolean;
  /** Their real own total to the campaign, always (for their dashboard). */
  ownGiven: string;
  ownGivingNoticePending: boolean;
}

export interface ChampionResponse extends MutationResult {
  champion: Champion | null;
}

/** Decision 4: a champion sees names and amounts of their own donors. */
export interface ChampionDashboard {
  champion: Champion;
  donors: ContributorEntry[];
}

export interface PublicChampion {
  campaign: PublicCampaign;
  championName: string;
  code: string;
  raised: string;
  donorCount: number;
  personalTarget: string | null;
  publicUrl: string;
  paymentInstructions: PaymentInstructions;
  /** ADR-0016: null when the champion hides it or gave nothing (the server omits it). */
  ownGiven?: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  championName: string;
  code: string;
  raised: string;
  donorCount: number;
}

/** Same shape as the existing ReportResponse (exports). */
export interface FileExportResponse extends MutationResult {
  fileData: string | null;
  filename: string | null;
  contentType: string | null;
}

/** Recorder-safe option for tagging a gift with a campaign (no money, no people). */
export interface GivingCampaignOption {
  id: string;
  title: string;
  paybillCode: string;
  categoryId: string;
  categoryName: string;
  /** Closed: off the campaigns list, but the desk can still record late gifts to it. */
  isClosed: boolean;
}
