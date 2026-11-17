import { expect, type Page } from "@playwright/test";
import { createAdminClient } from "./admin-user";

export function campaignRow(page: Page, templateName: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("cell").getByText(templateName, { exact: true }),
  });
}

export async function scheduleTestCampaign(
  page: Page,
  { templateName, templateOptionLabel }: { templateName: string; templateOptionLabel: string },
) {
  await page.getByRole("button", { name: "Novo disparo" }).click();
  await expect(page.getByRole("heading", { name: "Novo disparo em massa" })).toBeVisible();
  await page.getByLabel("Disparo de teste").check();
  await page.getByLabel("Template").selectOption({ label: templateOptionLabel });
  await page.getByRole("button", { name: "Agendar envio" }).first().click();

  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(futureDate);
  await page.getByLabel("Data").fill(date);
  await page.getByLabel("Horário · Brasília").fill("09:00");
  await page.getByRole("button", { name: "Agendar envio" }).last().click();
  await expect(page.getByText(/destinatários entraram na fila/)).toBeVisible();
  await expect(campaignRow(page, templateName)).toBeVisible();
}

export async function cleanupCampaigns(prefix: string) {
  const { error } = await createAdminClient()
    .from("email_campaigns")
    .delete()
    .like("template_name", `${prefix}%`);

  if (error) throw new Error("Campaign cleanup failed.");
}
