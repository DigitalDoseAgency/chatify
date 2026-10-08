/**
 * Guaranteed Background Task Execution Utility
 *
 * Utilizes Next.js 15/16 after() lifecycle API when within request scope
 * to ensure secondary tasks (media downloads, chatbot routing, order confirmation replies)
 * execute reliably to completion without getting aborted by serverless function teardowns.
 *
 * Falls back gracefully to direct asynchronous execution outside request scopes
 * (e.g. unit tests, standalone workers, CLI scripts).
 */
export function scheduleBackgroundTask(
  taskName: string,
  task: () => Promise<unknown>
): void {
  try {
    // Dynamically require next/server to leverage after() in request context
    const { after } = require("next/server");
    after(async () => {
      try {
        await task();
      } catch (err) {
        console.error(`[Background Worker Task Error: ${taskName}]:`, err);
      }
    });
  } catch {
    // Outside request context (e.g. unit tests or serverless cold starts)
    task().catch((err) => {
      console.error(`[Background Worker Fallback Error: ${taskName}]:`, err);
    });
  }
}
