/**
 * Campaign form schema and mapping to/from the GraphQL contract
 * (Fundraising S1, ticket 1.10). Shared by create and edit.
 *
 * The backend re-validates everything (code uniqueness against campaign and
 * department codes, active department, target ≥ 1, end ≥ start).
 */

import { z } from "zod";

import type { Campaign, CampaignInput } from "@/lib/types/fundraising";

import { ALL_COUNTING_MODES, COUNT_FROM_MODES, isAutoMode } from "../counting/counting-mode";

export const PAYBILL_CODE_PATTERN = /^[A-Z0-9]{2,10}$/;
/** The same rule as the backend (CampaignRules): blank, or a group id ending in @g.us. */
export const WHATSAPP_GROUP_PATTERN = /^[0-9-]+@g\.us$/;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const YOUTUBE_PATTERN = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;

export const GALLERY_KINDS = ["image", "youtube"] as const;
export const REMINDER_FREQUENCIES = ["none", "weekly", "monthly"] as const;

export type GalleryKind = (typeof GALLERY_KINDS)[number];
export type ReminderFrequency = (typeof REMINDER_FREQUENCIES)[number];

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** Upper-cases a typed Pay Bill code and drops spaces. */
export function normalisePaybillCode(value: string): string {
  return value.toUpperCase().replace(/\s+/g, "");
}

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || isHttpUrl(v), "Enter a full link starting with https://");

const wholeNumber = (label: string, max: number) =>
  z
    .number({ error: `Enter the ${label} as a number` })
    .int(`Enter the ${label} as a whole number`)
    .min(0, `The ${label} cannot be negative`)
    .max(max, `The ${label} can be at most ${max}`);

const galleryItemSchema = z
  .object({
    kind: z.enum(GALLERY_KINDS),
    url: z.string().trim().refine(isHttpUrl, "Enter a full link starting with https://"),
  })
  .refine((item) => item.kind !== "youtube" || YOUTUBE_PATTERN.test(item.url), {
    message: "Enter a YouTube link (youtube.com or youtu.be)",
    path: ["url"],
  });

export const campaignFormSchema = z
  .object({
    title: z.string().trim().min(3, "Give the campaign a title of at least 3 characters").max(200),
    categoryId: z.string().min(1, "Choose the department the money goes to"),
    purposeId: z.string(),
    targetAmount: z
      .string()
      .trim()
      .refine((v) => AMOUNT_PATTERN.test(v) && Number(v) >= 1, "Enter a target of at least KES 1"),
    paybillCode: z
      .string()
      .trim()
      .regex(PAYBILL_CODE_PATTERN, "Use 2 to 10 capital letters or digits, e.g. BUILD"),
    whatsappGroupId: z
      .string()
      .trim()
      .max(100)
      .refine((v) => v === "" || WHATSAPP_GROUP_PATTERN.test(v), "Paste a group id ending in @g.us"),
    countingMode: z.enum(ALL_COUNTING_MODES),
    /** ADR-0021: how far back a department or purpose campaign counts. */
    countFromMode: z.enum(COUNT_FROM_MODES),
    countFromDate: z.string(),
    alsoInDepartmentCampaign: z.boolean(),
    startDate: z.string(),
    endDate: z.string(),
    summary: z.string().trim(),
    story: z.string().trim(),
    coverImageUrl: optionalUrl,
    gallery: z.array(galleryItemSchema),
    isPublic: z.boolean(),
    allowPledges: z.boolean(),
    allowChampions: z.boolean(),
    dailyTotalEnabled: z.boolean(),
    dailyTotalPostWhenZero: z.boolean(),
    reminderPolicy: z.object({
      frequency: z.enum(REMINDER_FREQUENCIES),
      daysBeforeDue: wholeNumber("days before the due date", 60),
      overdueNotices: wholeNumber("number of overdue notices", 10),
    }),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    message: "The end date cannot be before the start date",
    path: ["endDate"],
  })
  .refine((v) => v.countingMode !== "PURPOSE" || Boolean(v.purposeId), {
    message: "Choose the purpose this campaign counts",
    path: ["purposeId"],
  })
  .refine((v) => !isAutoMode(v.countingMode) || v.countFromMode !== "DATE" || Boolean(v.countFromDate), {
    message: "Choose the date to count from",
    path: ["countFromDate"],
  });

export type CampaignFormValues = z.infer<typeof campaignFormSchema>;

/** Decision 5: monthly, 3 days before the due date, 1 overdue notice. */
export const DEFAULT_REMINDER_POLICY: CampaignFormValues["reminderPolicy"] = {
  frequency: "monthly",
  daysBeforeDue: 3,
  overdueNotices: 1,
};

export const EMPTY_CAMPAIGN_FORM: CampaignFormValues = {
  title: "",
  categoryId: "",
  purposeId: "",
  targetAmount: "",
  paybillCode: "",
  whatsappGroupId: "",
  countingMode: "TAGGED",
  // D8: a new department or purpose campaign counts from its start unless the user picks otherwise.
  countFromMode: "START",
  countFromDate: "",
  alsoInDepartmentCampaign: false,
  startDate: "",
  endDate: "",
  summary: "",
  story: "",
  coverImageUrl: "",
  gallery: [],
  isPublic: true,
  allowPledges: true,
  allowChampions: false,
  dailyTotalEnabled: true,
  dailyTotalPostWhenZero: false,
  reminderPolicy: DEFAULT_REMINDER_POLICY,
};

/**
 * The GraphQL input for the form's values. The counting mode is sent only while
 * it is set on the form (draft, awaiting approval); afterwards it is left out
 * and the backend keeps it (changing it then takes a second approver).
 */
export function toCampaignInput(
  values: CampaignFormValues,
  { countingEditable = true, scopeEnabled = false }: { countingEditable?: boolean; scopeEnabled?: boolean } = {},
): CampaignInput {
  return {
    title: values.title.trim(),
    categoryId: values.categoryId,
    purposeId: values.purposeId || null,
    targetAmount: values.targetAmount.trim(),
    paybillCode: normalisePaybillCode(values.paybillCode),
    whatsappGroupId: values.whatsappGroupId.trim(),
    countingMode: countingEditable ? values.countingMode : null,
    // ADR-0021 fields only while the switch is on: otherwise the backend keeps today's behaviour.
    ...(countingEditable && scopeEnabled ? scopeInput(values) : {}),
    startDate: values.startDate || null,
    endDate: values.endDate || null,
    summary: values.summary.trim(),
    story: values.story.trim(),
    coverImageUrl: values.coverImageUrl.trim(),
    gallery: values.gallery.map(({ kind, url }) => ({ kind, url: url.trim() })),
    isPublic: values.isPublic,
    allowPledges: values.allowPledges,
    allowChampions: values.allowChampions,
    dailyTotalEnabled: values.dailyTotalEnabled,
    dailyTotalPostWhenZero: values.dailyTotalPostWhenZero,
    reminderPolicy: { ...values.reminderPolicy },
  };
}

/** The ADR-0021 fields, only for department and purpose campaigns (tagged ones leave them out). */
function scopeInput(values: CampaignFormValues): Pick<CampaignInput, "countFromMode" | "countFromDate" | "alsoInDepartmentCampaign"> {
  if (!isAutoMode(values.countingMode)) return { countFromMode: null, countFromDate: null, alsoInDepartmentCampaign: null };
  return {
    countFromMode: values.countFromMode,
    countFromDate: values.countFromMode === "DATE" ? values.countFromDate || null : null,
    alsoInDepartmentCampaign: values.countingMode === "PURPOSE" ? values.alsoInDepartmentCampaign : false,
  };
}

function oneOf<T extends string>(allowed: readonly T[], value: string, fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Pre-fills the form for editing an existing campaign. */
export function campaignToFormValues(campaign: Campaign): CampaignFormValues {
  const policy = campaign.reminderPolicy;
  return {
    title: campaign.title,
    categoryId: campaign.categoryId,
    purposeId: campaign.purposeId ?? "",
    targetAmount: campaign.targetAmount,
    paybillCode: campaign.paybillCode,
    whatsappGroupId: campaign.whatsappGroupId ?? "",
    countingMode: campaign.countingMode ?? "TAGGED",
    countFromMode: campaign.countFromMode ?? "ALL",
    countFromDate: campaign.countFromDate ?? "",
    alsoInDepartmentCampaign: campaign.alsoInDepartmentCampaign ?? false,
    startDate: campaign.startDate ?? "",
    endDate: campaign.endDate ?? "",
    summary: campaign.summary,
    story: campaign.story,
    coverImageUrl: campaign.coverImageUrl,
    gallery: campaign.gallery.map((item) => ({
      kind: oneOf(GALLERY_KINDS, item.kind, "image"),
      url: item.url,
    })),
    isPublic: campaign.isPublic,
    allowPledges: campaign.allowPledges,
    allowChampions: campaign.allowChampions,
    dailyTotalEnabled: campaign.dailyTotalEnabled ?? true,
    dailyTotalPostWhenZero: campaign.dailyTotalPostWhenZero ?? false,
    reminderPolicy: {
      frequency: oneOf(REMINDER_FREQUENCIES, policy.frequency, DEFAULT_REMINDER_POLICY.frequency),
      daysBeforeDue: policy.daysBeforeDue,
      overdueNotices: policy.overdueNotices,
    },
  };
}
