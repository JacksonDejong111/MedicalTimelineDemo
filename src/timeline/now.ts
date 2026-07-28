/**
 * A single "now" for the whole app, fixed at module load so every view — timeline, summary panel,
 * work queue, snapshot — agrees on where "today" is (and future/overdue classification is stable).
 */
export const NOW = Date.now();
