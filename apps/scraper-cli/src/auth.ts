import { chromium, BrowserContext } from "playwright";
import { PROFILE_DIR, ALI_USERNAME, ALI_PASSWORD, ensureDataDir } from "./config";
import { logger } from "./logger";

export const ORDERS_URL = "https://www.aliexpress.com/p/order/index.html";
const LOGIN_URL = "https://login.aliexpress.com/";

function isLoginUrl(url: string): boolean {
  return /\/\/login\.aliexpress\.|\/ug-login-page\//.test(url.split("?")[0]);
}

async function isLoggedIn(context: BrowserContext): Promise<boolean> {
  const page = await context.newPage();
  try {
    await page.goto(ORDERS_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
    // AliExpress redirects to a sign-in page when the session is missing/expired.
    return !isLoginUrl(page.url());
  } finally {
    await page.close();
  }
}

async function autoLogin(context: BrowserContext): Promise<void> {
  if (!ALI_USERNAME || !ALI_PASSWORD) {
    logger.error("No stored AliExpress session and no ALI_SUM_ALIEXPRESS_USERNAME/PASSWORD set.");
    throw new Error(
      "Not logged in and no stored AliExpress session was found. Either:\n" +
        "  1. Run `npm run login` once and sign in manually in the browser window that opens, or\n" +
        "  2. Set ALI_SUM_ALIEXPRESS_USERNAME / ALI_SUM_ALIEXPRESS_PASSWORD for automatic login " +
        "(fragile — AliExpress may still require solving a CAPTCHA or device verification).",
    );
  }

  logger.info("Attempting automatic AliExpress login");
  const page = await context.newPage();
  try {
    await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded" });
    await page.fill("input[name='loginId']", ALI_USERNAME);
    await page.fill("input[name='password']", ALI_PASSWORD);
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !isLoginUrl(url.toString()), { timeout: 60000 });
    logger.info("Automatic login succeeded");
  } catch (err) {
    logger.error({ err }, "Automatic login failed");
    throw err;
  } finally {
    await page.close();
  }
}

export async function launchContext(options: { headless: boolean }): Promise<BrowserContext> {
  ensureDataDir();
  return chromium.launchPersistentContext(PROFILE_DIR, {
    headless: options.headless,
    viewport: { width: 1280, height: 900 },
  });
}

export async function openAuthenticatedContext(options: { headless: boolean }): Promise<BrowserContext> {
  const context = await launchContext(options);

  // Any throw below must close the browser: an open Chromium keeps the Node
  // process alive after the error is logged, so a failed run never exits.
  try {
    if (!(await isLoggedIn(context))) {
      logger.warn("No active AliExpress session found in persistent profile");
      if (options.headless) {
        logger.error("Cannot auto-login in headless mode without stored session or credentials");
        throw new Error(
          "Not logged into AliExpress in the persistent profile. Run `npm run login` (headed) once first, " +
            "or set ALI_SUM_ALIEXPRESS_USERNAME/PASSWORD to allow headless auto-login.",
        );
      }
      await autoLogin(context);
    } else {
      logger.info("Existing AliExpress session found");
    }
  } catch (err) {
    await context.close();
    throw err;
  }

  return context;
}
