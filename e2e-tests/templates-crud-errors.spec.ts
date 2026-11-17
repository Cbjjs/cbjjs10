import { test, expect, type Page } from "@playwright/test";
import {
  cleanupTemplates,
  openTemplatesScreen,
  signIn,
  templateRow,
  uniquePrefix,
} from "./fixtures/admin-user";
import { captureUiErrors } from "./fixtures/ui-errors";

let prefix: string;

async function signInWithDetails(page: Page) {
  try {
    await signIn(page);
  } catch {
    const visibleText = (await page.locator("body").innerText().catch(() => ""))
      .replace(/\s+/g, " ")
      .slice(0, 700);
    throw new Error(`Login não concluiu. Tela exibida: ${visibleText}`);
  }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  prefix = uniquePrefix();
});

test.afterEach(async () => {
  await cleanupTemplates(prefix);
});

test("nenhuma acao de CRUD gera erro de interface", async ({ page }) => {
  const alfaName = `${prefix} alfa`;
  const betaName = `${prefix} beta`;
  const copyName = `${betaName} (cópia)`;

  await signInWithDetails(page);
  const ui = captureUiErrors(page);
  await openTemplatesScreen(page);

  ui.setPhase("criar template");
  await page.getByRole("button", { name: "Novo template" }).click();
  await expect(page.getByRole("heading", { name: "Novo template" })).toBeVisible();
  await page.getByLabel(/Nome do template/).fill(alfaName);
  await page.getByLabel(/Assunto do e-mail/).fill(`Assunto ${prefix} alfa`);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.").first()).toBeVisible();
  await expect(templateRow(page, alfaName)).toHaveCount(1);

  ui.setPhase("editar template");
  await templateRow(page, alfaName).getByRole("button", { name: `Editar ${alfaName}` }).click();
  await expect(page.getByRole("heading", { name: "Editar template" })).toBeVisible();
  await page.getByLabel(/Nome do template/).fill(betaName);
  await page.getByLabel(/Assunto do e-mail/).fill(`Assunto ${prefix} beta`);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.").first()).toBeVisible();
  await expect(templateRow(page, betaName)).toBeVisible();
  await expect(templateRow(page, alfaName)).toHaveCount(0);

  ui.setPhase("duplicar template");
  await templateRow(page, betaName).getByRole("button", { name: `Duplicar ${betaName}` }).click();
  await expect(page.getByText("Template duplicado com sucesso.")).toBeVisible();
  await expect(templateRow(page, copyName)).toBeVisible();

  ui.setPhase("excluir template");
  await templateRow(page, betaName).getByRole("button", { name: `Excluir ${betaName}` }).click();
  await expect(page.getByRole("heading", { name: "Excluir template?" })).toBeVisible();
  await page.getByRole("button", { name: "Excluir template" }).click();
  await expect(page.getByText("Template excluído com sucesso.")).toBeVisible();
  await expect(templateRow(page, betaName)).toHaveCount(0);
  await expect(templateRow(page, copyName)).toBeVisible();

  expect(ui.issues, "Erros de interface detectados no CRUD de templates").toEqual([]);
});

test("nenhuma acao de cancelamento ou validacao gera erro de interface", async ({ page }) => {
  const name = `${prefix} cancelar`;
  const draftName = `${prefix} rascunho`;

  await signInWithDetails(page);
  const ui = captureUiErrors(page);
  await openTemplatesScreen(page);

  ui.setPhase("criar template para cancelar");
  await page.getByRole("button", { name: "Novo template" }).click();
  await page.getByLabel(/Nome do template/).fill(name);
  await page.getByLabel(/Assunto do e-mail/).fill(`Assunto ${prefix}`);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.").first()).toBeVisible();
  await expect(templateRow(page, name)).toBeVisible();

  ui.setPhase("cancelar a exclusao");
  await templateRow(page, name).getByRole("button", { name: `Excluir ${name}` }).click();
  const confirmationHeading = page.getByRole("heading", { name: "Excluir template?" });
  await expect(confirmationHeading).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(confirmationHeading).toBeHidden();
  await expect(templateRow(page, name)).toBeVisible();

  ui.setPhase("validacao dos campos obrigatorios");
  await page.getByRole("button", { name: "Novo template" }).click();
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("O nome do template é obrigatório.")).toBeVisible();
  await page.getByLabel(/Nome do template/).fill(draftName);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("O assunto do e-mail é obrigatório.")).toBeVisible();

  ui.setPhase("sair do editor sem salvar");
  await page.getByRole("button", { name: "Voltar para templates" }).click();
  await expect(page.getByRole("heading", { name: "Descartar alterações?" })).toBeVisible();
  await page.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page.getByRole("button", { name: "Novo template" })).toBeVisible();
  await expect(templateRow(page, draftName)).toHaveCount(0);

  expect(ui.issues, "Erros de interface detectados no gerenciamento de templates").toEqual([]);
});
