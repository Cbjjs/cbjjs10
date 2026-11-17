import type { ConsoleMessage, Page } from "@playwright/test";

const IGNORED_SOURCES = [
  "saltonaweb.sh27.com.br",
  "atc.esp.br",
  "favicon",
];

export interface UiErrors {
  issues: string[];
  setPhase: (phase: string) => void;
}

export function captureUiErrors(page: Page): UiErrors {
  const issues: string[] = [];
  let phase = "carregamento da tela de templates";

  const isIgnored = (value: string) =>
    value.startsWith("ws") ||
    IGNORED_SOURCES.some(source => value.includes(source));

  page.on("console", (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    const location = message.location().url || "";
    const text = location ? `${message.text()} @ ${location}` : message.text();
    if (isIgnored(location) || isIgnored(text)) return;
    issues.push(`[${phase}] erro de console: ${text}`);
  });

  page.on("pageerror", error => {
    issues.push(`[${phase}] exceção não tratada: ${error.message}`);
  });

  page.on("requestfailed", request => {
    if (isIgnored(request.url())) return;
    const reason = request.failure()?.errorText ?? "sem detalhe";
    if (reason.includes("ERR_ABORTED")) return;
    issues.push(`[${phase}] requisição falhou: ${request.method()} ${request.url()} (${reason})`);
  });

  page.on("response", response => {
    if (response.status() < 400 || isIgnored(response.url())) return;
    issues.push(`[${phase}] HTTP ${response.status()}: ${response.request().method()} ${response.url()}`);
  });

  return { issues, setPhase: value => { phase = value; } };
}
