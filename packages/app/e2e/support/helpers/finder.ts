import type { Page } from "../fixtures";
import { installLocalDesktopHost } from "./local-desktop-host";

export async function installFinder(page: Page, directory: string, remote = false) {
  await installLocalDesktopHost(page, directory);
  await page.addInitScript(
    ({ remote: remoteHost }) => {
      const host = window.paseoDesktop!;
      const originalInvoke = host.invoke;
      if (remoteHost)
        host.invoke = async (command, ...args) =>
          command === "desktop_daemon_status"
            ? { serverId: "another-host", status: "running" }
            : originalInvoke?.(command, ...args);
      const calls: unknown[] = [];
      Object.assign(window, { finderCalls: calls });
      host.editor = {
        listTargets: async () => [
          {
            id: "finder",
            label: "Finder",
            kind: "file-manager",
            icon: { kind: "symbol", name: "folder" },
          },
        ],
        openTarget: async (input) => {
          if (input.filePath?.endsWith("missing.md")) throw new Error("File not found: missing.md");
          calls.push(input);
        },
      };
    },
    { remote },
  );
}
