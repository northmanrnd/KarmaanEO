const path = require("node:path");

const { smokePackagedDesktopApp } = require("../e2e/packaged-app-smoke.js");

const { verifyIdentity } = require("./verify-macos-identity.cjs");

const EXECUTABLE_NAME = "KarmaanEO";

exports.default = async function afterSign(context) {
  if (context.electronPlatformName !== "darwin") {
    return;
  }

  const appPath = path.join(context.appOutDir, `${EXECUTABLE_NAME}.app`);
  if (process.env.KARMAANEO_ADHOC_TEST_BUILD !== "1") {
    verifyIdentity(appPath, { expectedTeam: process.env.APPLE_TEAM_ID });
  }
  if (process.env.PASEO_DESKTOP_SMOKE !== "1") return;

  await smokePackagedDesktopApp({
    appPath: path.join(context.appOutDir, `${EXECUTABLE_NAME}.app`),
  });
};
