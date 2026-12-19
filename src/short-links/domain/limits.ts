/** The most links an account may create in any 24 hours, deleted ones included. */
export const DAILY_LINK_LIMIT = 50;

/** The most links an account may hold at once. */
export const TOTAL_LINK_LIMIT = 1000;

/** How long a creation is kept, and counts towards the daily limit: 24 hours. */
export const CREATIONS_KEPT_MS = 24 * 60 * 60 * 1000;
