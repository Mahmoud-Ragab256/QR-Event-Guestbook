import { chromium, expect } from "@playwright/test";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
const base = process.env.TEST_URL || "http://localhost:3000";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const host = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  for (const page of [host, guest])
    page.on("pageerror", (e) => errors.push(e.message));
  await host.goto(base);
  await host.keyboard.press("Tab");
  await expect(
    host.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  for (const page of [host, guest]) {
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
    )
      throw Error("Horizontal overflow");
  }
  await host
    .getByRole("link", { name: "Start my notebook", exact: true })
    .click();
  await host.getByLabel(/^Username/).fill("host_" + randomUUID().slice(0, 8));
  await host.getByLabel("Your name").fill("Preview Host");
  await host.getByLabel("Email address").fill(randomUUID() + "@example.test");
  await host.getByLabel("Password").fill("Test-only-123");
  await host.getByRole("button", { name: "Create account" }).click();
  await host.getByRole("link", { name: "Create event" }).click();
  await host.getByLabel("Event title").fill("The preview party");
  await host.getByLabel("Event date").fill("2026-12-20");
  await host.getByRole("button", { name: "Create guestbook" }).click();
  const download = host.waitForEvent("download");
  await host.getByText("Download PNG").click();
  const png = PNG.sync.read(await fs.readFile(await (await download).path()));
  const encoded = jsQR(
    new Uint8ClampedArray(png.data),
    png.width,
    png.height,
  )?.data;
  if (!encoded || new URL(encoded).origin !== base)
    throw Error("Invalid QR destination");
  await guest.goto(encoded);
  await guest.getByLabel("Your name").fill("ليلى");
  await guest.getByLabel("Your memory").fill("ذكرى جميلة");
  await guest.getByRole("button", { name: "Leave a memory" }).click();
  await guest.getByText("Open memory wall").click();
  await expect(guest.getByText("The first memory goes here.")).toBeVisible();
  await host.getByRole("button", { name: "Messages" }).click();
  await host.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(guest.getByText("ذكرى جميلة")).toBeVisible({ timeout: 16000 });
  await host.getByRole("button", { name: "Approved", exact: true }).click();
  await host.getByRole("button", { name: "Return to pending" }).click();
  await expect(guest.getByText("ذكرى جميلة")).toHaveCount(0, {
    timeout: 16000,
  });
  await host.getByRole("button", { name: "Settings" }).click();
  await host.getByLabel("Accept guest submissions").uncheck();
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(host.getByText(/Submissions closed/)).toBeVisible();
  await guest.goto(encoded);
  await expect(guest.getByText("Guestbook closed")).toBeVisible();
  await guest.goto(base + "/demo");
  await guest.getByLabel("Your name").fill("Demo guest");
  await guest.getByLabel("Your memory").fill("Demo memory");
  await guest.getByRole("button", { name: "Leave a memory" }).click();
  await guest.getByText("Open memory wall").click();
  await guest.getByRole("button", { name: "Approve" }).click();
  await expect(guest.locator("article").getByText("Demo memory")).toBeVisible();
  const friend = "friend_" + randomUUID().slice(0, 8);
  await guest.goto(base + "/register");
  await guest.getByLabel("Your name").fill("Friend");
  await guest.getByLabel(/^Username/).fill(friend);
  await guest.getByLabel("Email address").fill(randomUUID() + "@example.test");
  await guest.getByLabel("Password").fill("Test-only-123");
  await guest.getByRole("button", { name: "Create account" }).click();
  await guest.getByText("Open my notebook").click();
  await host.goto(base + "/dashboard/memories");
  await host.getByText("Write a memory").click();
  await host
    .getByLabel("What do you want to remember?")
    .fill("Our first gathering");
  const fixture = new PNG({ width: 24, height: 24 });
  fixture.data.fill(180);
  const buffer = PNG.sync.write(fixture);
  await host
    .getByLabel("Attach photos")
    .setInputFiles(
      Array.from({ length: 4 }, (_, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer,
      })),
    );
  await expect(
    host.getByRole("button", { name: "Remove photo 4" }),
  ).toBeVisible();
  await host.getByText("Save to my memories").click();
  await expect(host.locator(".photoStack img")).toHaveCount(3);
  await host.getByText("View all 4 photos").click();
  await expect(host.locator(".gallery img")).toHaveCount(4);
  await expect
    .poll(() =>
      host
        .locator(".gallery img")
        .first()
        .evaluate((i) => i.naturalWidth),
    )
    .toBeGreaterThan(0);
  await host.getByText("Share memory").click();
  await host.getByText("Create group QR invite").click();
  await expect(
    host.getByRole("img", { name: "Scan to join this memory" }),
  ).toBeVisible();
  await host.getByLabel("Recipient username").fill("@" + friend);
  await host.getByText("Send memory", { exact: true }).click();
  await expect(host.getByRole("status")).toContainText(friend);
  await host.getByRole("button", { name: "Sent by me" }).click();
  await expect(host.locator("article")).toContainText(friend);
  await guest.getByRole("button", { name: "Invitations" }).click();
  await guest.getByRole("button", { name: "Accept", exact: true }).click();
  await guest.getByRole("button", { name: "Shared memories" }).click();
  await expect(guest.locator("article")).toContainText("Our first gathering");
  await expect
    .poll(() =>
      guest
        .locator(".photoStack img")
        .first()
        .evaluate((i) => i.naturalWidth),
    )
    .toBeGreaterThan(0);
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "Browser journey passed on desktop and mobile, including decoded QR and live wall refresh.",
  );
} finally {
  await browser.close();
}
