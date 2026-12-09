import { launchContext, openAuthenticatedContext, ORDERS_URL } from "./auth";
import { runSync } from "./sync";
import { logger } from "./logger";

const args = process.argv.slice(2);
const loginOnly = args.includes("--login-only");
const fullSync = args.includes("--full");

// Nothing else bounds a run, and a run that never exits blocks the next
// scheduled start. --login-only waits on a human, so it gets no cap.
const MAX_RUN_MS = Number(process.env.ALI_SUM_MAX_RUN_MS) || 2 * 60 * 60 * 1000;
if (!loginOnly) {
  setTimeout(() => {
    logger.error({ maxRunMs: MAX_RUN_MS }, "Run exceeded max time, exiting");
    process.exit(124);
  }, MAX_RUN_MS).unref();
}

async function main() {
  if (loginOnly) {
    logger.info("Opening browser for manual AliExpress login. Close the window when done.");
    const context = await launchContext({ headless: false });
    const page = context.pages()[0] ?? (await context.newPage());
    if (page.url() === "about:blank") {
      await page.goto(ORDERS_URL, { waitUntil: "domcontentloaded" });
    }
    await page.waitForEvent("close", { timeout: 0 }).catch(() => {});
    await context.close();
    logger.info("Login window closed.");
    return;
  }

  const headless = process.env.ALI_SUM_HEADED !== "1";
  logger.info({ headless, fullSync }, "Starting scraper-cli run");
  const context = await openAuthenticatedContext({ headless });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await runSync(page, { fullSync });
  } finally {
    await context.close();
  }
}

main().catch((err) => {
  logger.error({ err }, "Sync failed");
  process.exitCode = 1;
}).finally(() => process.exit());
