import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "../support/fixtures";
import { submitMessage } from "../support/helpers/composer";
import { cleanupRewindFlow, launchAgent, type AgentHandle } from "../support/helpers/rewind-flow";

test.describe("Codex out-of-band commands", () => {
  test.setTimeout(300_000);

  test("settles the submitted row when a goal command completes without a turn", async ({
    page,
  }) => {
    const cwd = realpathSync(mkdtempSync(path.join(tmpdir(), "paseo-codex-command-")));
    let handle: AgentHandle | undefined;

    try {
      handle = await launchAgent({ page, provider: "codex", cwd, mode: "full-access" });
      await submitMessage(page, "/goal clear");
      const command = page.getByTestId("user-message").filter({ hasText: "/goal clear" });

      await expect(command).toBeVisible();
      await expect(command).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
      await expect(page.getByTestId("turn-working-indicator")).toHaveCount(0);
    } finally {
      await cleanupRewindFlow({ handle, cwd });
    }
  });
});

import { writeFile } from "node:fs/promises";
import { seedWorkspace } from "../support/helpers/seed-client";
import { openAgentRoute } from "../support/helpers/mock-agent";
import { installLocalDesktopHost } from "../support/helpers/local-desktop-host";

test("inline audit mini chat preserves the parent draft without opening a tab", async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  test.skip(process.env.E2E_DESKTOP_RUNTIME !== "1", "The inline editor uses the Electron bundle.");
  const workspace = await seedWorkspace({ repoPrefix: "audit-mini-chat-" });
  try {
    await writeFile(
      path.join(workspace.repoPath, "deployment-fixture.txt"),
      "Synthetic service: image builds run in CI. Deployment registration is manual on staging. Production deployment is not verified. The exact historical command was not recorded.\n",
    );
    const parent = await workspace.client.createAgent({
      provider: "codex",
      cwd: workspace.repoPath,
      workspaceId: workspace.workspaceId,
      title: "Deployment planning",
      modeId: "auto-review",
    });
    await installLocalDesktopHost(page, workspace.repoPath);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await openAgentRoute(page, { workspaceId: workspace.workspaceId, agentId: parent.id });
    const composer = page.getByTestId("composer-input").filter({ visible: true }).first();
    await expect(composer).toBeVisible({ timeout: 60000 });
    await composer.fill("Plan the deployment using this evidence: ");
    await composer.pressSequentially("/audit");
    const promptPanel = page.getByTestId("audit-prompt-panel");
    await expect(promptPanel).toBeVisible();
    const auditPrompt = promptPanel.getByPlaceholder("Message audit…");
    await expect(auditPrompt).toBeFocused();
    await expect(auditPrompt).toHaveValue("");
    await expect(promptPanel.getByRole("textbox")).toHaveCount(1);
    await expect(promptPanel.getByTestId("user-message")).toHaveCount(0);
    await auditPrompt.fill(
      "How is the service deployed? Read only deployment-fixture.txt in this directory. Do not inspect other files, use the network, change files, deploy, or send messages.",
    );
    if (process.env.E2E_RECORD_VIDEO === "1") await page.waitForTimeout(1200);
    await auditPrompt.press("Enter");
    await expect(promptPanel).toHaveCount(0);
    await expect(composer).toBeFocused();
    const pill = page.locator('[data-testid^="audit-pill-"]').filter({ visible: true });
    await expect(pill).toHaveCount(1);
    await page.keyboard.type(" Then outline the remaining work.", { delay: 50 });
    await expect(composer).toContainText("Then outline the remaining work.");
    await composer.press("Enter");
    await expect(
      page.getByText(/is not ready\. Inspect or remove it before sending/),
    ).toBeVisible();
    await expect(composer).toContainText("Then outline the remaining work.");
    await expect(pill).toHaveAccessibleName(/complete|partial/, { timeout: 180000 });
    await pill.click();
    const popover = page.getByTestId("audit-popover");
    await expect(popover).toBeVisible();
    await expect(popover.getByTestId("user-message")).toHaveCount(1);
    await expect(popover).toContainText(/staging/i);
    const close = popover.getByRole("button", { name: "Close audit", exact: true });
    const panelBox = await popover.boundingBox();
    const closeBox = await close.boundingBox();
    expect(closeBox!.x).toBeGreaterThan(panelBox!.x + panelBox!.width - 80);
    const followup = popover.getByPlaceholder("Follow up in this audit…");
    await followup.fill("What remains unknown about production? Keep the answer concise.");
    await popover.getByRole("button", { name: "Send audit follow-up", exact: true }).click();
    await expect(popover.getByTestId("user-message")).toHaveCount(2);
    await expect(pill).toHaveAccessibleName(/complete|partial/, { timeout: 180000 });
    await expect(popover).toContainText(/production/i);
    await page.screenshot({ path: testInfo.outputPath("audit-mini-chat.png") });
    if (process.env.E2E_RECORD_VIDEO === "1") await page.waitForTimeout(2500);
    await followup.fill("Keep this follow-up for later");
    await close.click();
    await expect(popover).toHaveCount(0);
    await expect(composer).toContainText("Then outline the remaining work.");
    await pill.click();
    await expect(popover.getByPlaceholder("Follow up in this audit…")).toHaveValue(
      "Keep this follow-up for later",
    );
    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
    await expect(
      page.getByTestId(`workspace-tab-agent_${parent.id}`).filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.locator('[data-testid^="workspace-tab-agent_"]').filter({ visible: true }),
    ).toHaveCount(1);
    await expect(composer).toBeFocused();
    if (process.env.E2E_RECORD_VIDEO === "1") await page.waitForTimeout(1500);
    await page.keyboard.type(
      " Reply in one sentence using only this supplied evidence; do not use tools or make changes.",
    );
    await pill.click();
    await popover.getByRole("button", { name: "Include partial result", exact: true }).click();
    await expect(
      popover.getByRole("button", { name: "Exclude partial result", exact: true }),
    ).toBeVisible();
    // The existing overlay owns keyboard input: returning to the main composer dismisses it.
    await composer.press("Enter");
    await expect(popover).toHaveCount(0);
    await expect(composer).toContainText("Plan the deployment using this evidence:");
    await page.getByRole("button", { name: "Send message", exact: true }).click();
    const submitted = page
      .getByTestId("user-message")
      .filter({ hasText: "Plan the deployment using this evidence:" });
    await expect(submitted).toContainText("Coverage: partial");
    await expect(submitted).toContainText(/production/i);
    await expect(submitted).not.toContainText("Keep this follow-up for later");
    await expect(composer.locator(".cm-placeholder")).toBeVisible();
  } finally {
    await workspace.cleanup();
  }
});
