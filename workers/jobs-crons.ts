/**
 * The cron expression of the blocklist import. It is in `wrangler.jobs.jsonc` only from launch
 * (docs/LAUNCH.md): the import needs the Workers Paid plan. Until then it runs when fired by hand.
 * It lives apart from `jobs.ts` because a Worker's entry may export nothing but its handlers.
 */
export const BLOCKLIST_CRON = "30 2 * * *";

/**
 * The cron expression of the stats roll-up, every 5 minutes. Like the blocklist import's, it is in
 * `wrangler.jobs.jsonc` only from launch (docs/LAUNCH.md), with the Workers Paid plan it needs.
 */
export const STATS_CRON = "*/5 * * * *";
