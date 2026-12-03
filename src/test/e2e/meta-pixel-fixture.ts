import type { Page } from "./fixtures";

export const metaSdk = "https://connect.facebook.net/en_US/fbevents.js";
export const metaHost = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net)$/;

export const metaSdkFixture = `{
    const commands = window.__metaFixtureCommands = [];
    const pixel = window.fbq;
    pixel.callMethod = (...args) => commands.push([location.pathname, ...args]);
    for (const args of pixel.queue.splice(0)) pixel.callMethod(...args);
}`;

export function metaCommands(page: Page) {
    return page.evaluate(() => (window as Window & { __metaFixtureCommands?: unknown[][] }).__metaFixtureCommands);
}
