import { test, expect } from "@playwright/test";
import {
  cleanupTemplates,
  openEmailTab,
  openTemplatesScreen,
  signIn,
  uniquePrefix,
} from "./fixtures/admin-user";
import { campaignRow, cleanupCampaigns, scheduleTestCampaign } from "./fixtures/email-campaigns";
import { captureUiErrors } from "./fixtures/ui-errors";

let prefix: string;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  prefix = uniquePrefix();
});

test.afterEach(async () => {
  await cleanupCampaigns(prefix);
  await cleanupTemplates(prefix);
});

async function createCampaignTemplate(page: import("@playwright/test").Page, name: string, subject: string) {
  await openTemplatesScreen(page);
  await page.getByRole("button", { name: "Novo template" }).click();
  await page.getByLabel(/Nome do template/).fill(name);
  await page.getByLabel(/Assunto do e-mail/).fill(subject);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.")).toBeVisible();
}

test("agenda, pausa, retoma e cancela um disparo de teste", async ({ page }) => {
  const templateName = `${prefix} disparo`;
  const subject = `Assunto ${prefix}`;

  await signIn(page);
  await createCampaignTemplate(page, templateName, subject);
  await openEmailTab(page, /Disparos/);
  await scheduleTestCampaign(page, { templateName, templateOptionLabel: `${templateName} · ${subject}` });

  const row = campaignRow(page, templateName);
  await expect(row.getByText("Agendado", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: `Pausar ${templateName}` }).click();
  await expect(page.getByText("Disparo pausado.")).toBeVisible();
  await expect(row.getByText("Pausado", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: `Retomar ${templateName}` }).click();
  await expect(page.getByText("Disparo retomado.")).toBeVisible();
  await expect(row.getByText("Agendado", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: `Cancelar ${templateName}` }).click();
  await expect(page.getByRole("heading", { name: "Cancelar disparo?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).last().click();
  await expect(page.getByText("Disparo cancelado.")).toBeVisible();
  await expect(row.getByText("Cancelado", { exact: true })).toBeVisible();
});

test("nao gera erro de interface nas acoes de disparos", async ({ page }) => {
  const templateName = `${prefix} disparo`;
  const subject = `Assunto ${prefix}`;

  await signIn(page);
  const ui = captureUiErrors(page);
  await createCampaignTemplate(page, templateName, subject);
  ui.setPhase("abrir a aba de disparos");
  await openEmailTab(page, /Disparos/);

  ui.setPhase("agendar disparo de teste");
  await scheduleTestCampaign(page, { templateName, templateOptionLabel: `${templateName} · ${subject}` });
  const row = campaignRow(page, templateName);
  await expect(row.getByText("Agendado", { exact: true })).toBeVisible();

  ui.setPhase("pausar disparo pelo painel de detalhes");
  await row.getByRole("button", { name: `Ver detalhes de ${templateName}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: templateName })).toBeVisible();
  await dialog.getByRole("button", { name: "Pausar", exact: true }).click();
  await expect(page.getByText("Disparo pausado.")).toBeVisible();
  await expect(dialog.getByText("Pausado", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  await expect(row.getByText("Pausado", { exact: true })).toBeVisible();

  ui.setPhase("retomar disparo");
  await row.getByRole("button", { name: `Retomar ${templateName}` }).click();
  await expect(page.getByText("Disparo retomado.")).toBeVisible();
  await expect(row.getByText("Agendado", { exact: true })).toBeVisible();

  ui.setPhase("cancelar disparo");
  await row.getByRole("button", { name: `Cancelar ${templateName}` }).click();
  await expect(page.getByRole("heading", { name: "Cancelar disparo?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).last().click();
  await expect(page.getByText("Disparo cancelado.")).toBeVisible();
  await expect(row.getByText("Cancelado", { exact: true })).toBeVisible();

  ui.setPhase("buscar disparo");
  await page.getByLabel("Buscar disparos").fill(templateName);
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByLabel("Buscar disparos")).toHaveValue("");

  expect(ui.issues, "Erros de interface detectados nas ações de disparos").toEqual([]);
});
