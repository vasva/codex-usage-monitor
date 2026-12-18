const fs = require("node:fs");
const path = require("node:path");
const vscode = require("vscode");
const { CodexUsageClient, getCodexWindows } = require("./usageClient");
const {
  getStatusBarPresentation,
  normalizeThresholds
} = require("./statusBarUsage");
const { usageTooltip } = require("./usageTooltip");

const CODEX_EXTENSION_ID = "openai.chatgpt";
const POLL_INTERVAL_MS = 60_000;
const DEFAULT_THRESHOLDS = {
  fiveHour: { warning: 25, critical: 10 },
  weekly: { warning: 25, critical: 10 }
};

function findCodexExecutable(extensionPath) {
  const targets = {
    "darwin:arm64": "aarch64-apple-darwin",
    "darwin:x64": "x86_64-apple-darwin",
    "linux:arm64": "aarch64-unknown-linux-musl",
    "linux:x64": "x86_64-unknown-linux-musl",
    "win32:arm64": "aarch64-pc-windows-msvc",
    "win32:x64": "x86_64-pc-windows-msvc"
  };
  const target = targets[`${process.platform}:${process.arch}`];
  if (!target) return undefined;

  const binsPath = path.join(extensionPath, "bin");
  if (!fs.existsSync(binsPath)) return undefined;

  for (const entry of fs.readdirSync(binsPath, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;

    const packagePath = path.join(binsPath, entry.name, "codex-package.json");
    if (!fs.existsSync(packagePath)) continue;

    try {
      const codexPackage = JSON.parse(fs.readFileSync(packagePath, "utf8"));
      if (codexPackage.target !== target || !codexPackage.entrypoint) continue;

      const packageBinPath = path.join(binsPath, entry.name);
      const candidates = [
        path.join(packageBinPath, codexPackage.entrypoint),
        path.join(packageBinPath, path.basename(codexPackage.entrypoint)),
        path.join(packageBinPath, process.platform === "win32" ? "codex.exe" : "codex")
      ];
      const executable = candidates.find((candidate) => fs.existsSync(candidate));
      if (executable) return executable;
    } catch {
      // Ignore platform bundles that do not contain a valid Codex package manifest.
    }
  }

  return undefined;
}

function getStatusBarSettings() {
  const settings = vscode.workspace.getConfiguration("codexUsageMonitor.statusBar");
  const displayWindows = settings.get("displayWindows", "both");
  const readWindowThresholds = (prefix) => normalizeThresholds(
    settings.get(`${prefix}WarningThreshold`, DEFAULT_THRESHOLDS[prefix].warning),
    settings.get(`${prefix}CriticalThreshold`, DEFAULT_THRESHOLDS[prefix].critical),
    DEFAULT_THRESHOLDS[prefix]
  );

  return {
    displayWindows,
    fiveHourThresholds: readWindowThresholds("fiveHour"),
    weeklyThresholds: readWindowThresholds("weekly")
  };
}

function renderUsage(statusItem, response) {
  const windows = getCodexWindows(response);
  const fiveHourWindow = windows.find((window) =>
    (window.windowDurationMins ?? window.window_minutes) === 300
  );
  const weeklyWindow = windows.find((window) =>
    (window.windowDurationMins ?? window.window_minutes) === 10_080
  );

  const presentation = getStatusBarPresentation({ fiveHourWindow, weeklyWindow, ...getStatusBarSettings() });
  statusItem.text = presentation.text;
  statusItem.color = presentation.color;

  const tooltip = new vscode.MarkdownString(usageTooltip(presentation));
  tooltip.supportHtml = true;
  statusItem.tooltip = tooltip;
}

function activate(context) {
  const statusItem = vscode.window.createStatusBarItem(
    "codexUsageMonitor.status",
    vscode.StatusBarAlignment.Right,
    -1000
  );
  statusItem.name = "Codex Usage Monitor";
  statusItem.show();
  context.subscriptions.push(statusItem);

  let client;
  let retryTimer;
  let disposed = false;
  let statusState = "unavailable";
  let latestResponse;

  const showNotInstalled = () => {
    statusState = "notInstalled";
    statusItem.color = undefined;
    statusItem.text = "$(robot) (-)";
    statusItem.tooltip = "Codex VS Code extension is not installed";
  };

  const showUnavailable = () => {
    statusState = "unavailable";
    statusItem.color = undefined;
    statusItem.text = getStatusBarPresentation(getStatusBarSettings()).text;
    statusItem.tooltip = "Codex usage is currently unavailable";
  };

  const showUsage = (response) => {
    statusState = "usage";
    latestResponse = response;
    renderUsage(statusItem, response);
  };

  context.subscriptions.push(vscode.workspace.onDidChangeConfiguration((event) => {
    if (!event.affectsConfiguration("codexUsageMonitor.statusBar")) return;
    if (statusState === "usage") {
      renderUsage(statusItem, latestResponse);
    }
    else if (statusState === "unavailable") showUnavailable();
  }));

  const scheduleRetry = () => {
    if (disposed || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      connectToCodex();
    }, POLL_INTERVAL_MS);
  };

  const stopClient = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = undefined;
    client?.dispose();
    client = undefined;
  };

  const connectToCodex = () => {
    if (disposed) return;

    const codexExtension = vscode.extensions.getExtension(CODEX_EXTENSION_ID);
    if (!codexExtension) {
      stopClient();
      showNotInstalled();
      return;
    }

    if (client) return;

    const executable = findCodexExecutable(codexExtension.extensionPath);
    if (!executable) {
      showUnavailable();
      scheduleRetry();
      return;
    }

    showUnavailable();
    const usageClient = new CodexUsageClient(executable, {
      onUsage: showUsage,
      onUnavailable: showUnavailable,
      onExit: () => {
        if (client !== usageClient) return;
        client = undefined;
        showUnavailable();
        scheduleRetry();
      }
    });
    client = usageClient;

    usageClient.start().catch(() => {
      if (client !== usageClient) return;
      usageClient.dispose();
      client = undefined;
      showUnavailable();
      scheduleRetry();
    });
  };

  connectToCodex();
  context.subscriptions.push(vscode.extensions.onDidChange(connectToCodex));
  context.subscriptions.push({
    dispose: () => {
      disposed = true;
      stopClient();
    }
  });
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
