/**
 * Phone placeholders show the *shape* of a number, never a dialable one.
 *
 * A realistic sample (the old "798765432") was being left in the field or
 * copied by givers, so the M-Pesa prompt went to a stranger's phone. Masked
 * digits can't be dialled or mistaken for a filled-in value.
 */

/** 9 digits after a fixed +254 prefix (giving, login, link phone). */
export const PHONE_PLACEHOLDER_9 = "7XX XXX XXX";

/** A full local number (staff screens). */
export const PHONE_PLACEHOLDER_LOCAL = "07XX XXX XXX";

/** Staff screens that also accept the 254 form. */
export const PHONE_PLACEHOLDER_LOCAL_OR_254 = "07XX XXX XXX or 2547XX XXX XXX";

/** Lists of numbers (bulk SMS). */
export const PHONE_LIST_EXAMPLE = "e.g. 07XX XXX XXX, 01XX XXX XXX";

/** Helper line under a 9-digit field. */
export const PHONE_HINT_9 = "Type your own 9-digit number, starting with 7 or 1.";
