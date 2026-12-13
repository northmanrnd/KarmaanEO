import { installLocalDesktopHost } from "../support/helpers/local-desktop-host";
import { expect, test } from "../support/fixtures";
import { TerminalE2EHarness } from "../support/helpers/terminal-dsl";
import { APP_SETTINGS_KEY } from "../../src/hooks/use-settings/keys";

test("Control Tab cycles terminal tabs in visual order and committed focus history", async ({
  page,
}) => {
  const harness = await TerminalE2EHarness.create({ tempPrefix: "tab-cycle-" });
  try {
    await installLocalDesktopHost(page, harness.tempRepo.path);
    const terminals = await Promise.all(
      ["first", "second", "third"].map((name) => harness.createTerminal({ name })),
    );
    await harness.openTerminal(page, { terminalId: terminals[0].id });
    const main = page.getByTestId("workspace-pane-main").filter({ visible: true });
    const tabs = main.locator('[aria-selected][data-testid^="workspace-tab-"]');
    await expect(tabs).toHaveCount(3);
    const ids = await tabs.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-testid")!),
    );
    const selected = main.locator('[aria-selected="true"][data-testid^="workspace-tab-"]');
    await main.getByTestId(ids[0]).click();
    await page.keyboard.press("Control+Shift+Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[2]);
    await page.keyboard.press("Control+Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[0]);
    await page.keyboard.press("Control+Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[1]);

    // The preference editor is desktop-only; load its persisted value in the browser fixture.
    await page.evaluate((key) => {
      const settings = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({ ...settings, tabCycleOrder: "focus-history" }));
    }, APP_SETTINGS_KEY);
    await page.reload();
    await expect(tabs).toHaveCount(3);

    for (const id of [ids[0], ids[2], ids[1]]) {
      await main.getByTestId(id).click();
      await expect(selected).toHaveAttribute("data-testid", id);
    }
    await page.keyboard.down("Control");
    await page.keyboard.press("Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[2]);
    await page.keyboard.press("Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[0]);
    await page.keyboard.press("Shift+Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[2]);
    await page.keyboard.up("Control");
    await page.keyboard.press("Control+Tab");
    await expect(selected).toHaveAttribute("data-testid", ids[1]);
  } finally {
    await page.keyboard.up("Control").catch(() => undefined);
    await harness.cleanup();
  }
});
