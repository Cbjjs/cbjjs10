import { test, expect } from "@playwright/test";
import {
  cleanupTemplates,
  openTemplatesScreen,
  signIn,
  templateRow,
  uniquePrefix,
} from "./fixtures/admin-user";

let prefix: string;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  prefix = uniquePrefix();
});

test.afterEach(async () => {
  await cleanupTemplates(prefix);
});

test("cria, edita, duplica e exclui um template", async ({ page }) => {
  const alfaName = `${prefix} alfa`;
  const alfaSubject = `Assunto ${prefix} alfa`;
  const betaName = `${prefix} beta`;
  const betaSubject = `Assunto ${prefix} beta`;
  const copyName = `${betaName} (cópia)`;

  await signIn(page);
  await openTemplatesScreen(page);

  await page.getByRole("button", { name: "Novo template" }).click();
  await expect(page.getByRole("heading", { name: "Novo template" })).toBeVisible();
  await page.getByLabel(/Nome do template/).fill(alfaName);
  await page.getByLabel(/Assunto do e-mail/).fill(alfaSubject);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.")).toBeVisible();
  await expect(templateRow(page, alfaName)).toHaveCount(1);

  await templateRow(page, alfaName).getByRole("button", { name: `Editar ${alfaName}` }).click();
  await expect(page.getByRole("heading", { name: "Editar template" })).toBeVisible();
  await page.getByLabel(/Nome do template/).fill(betaName);
  await page.getByLabel(/Assunto do e-mail/).fill(betaSubject);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.").first()).toBeVisible();
  await expect(templateRow(page, betaName)).toBeVisible();
  await expect(templateRow(page, alfaName)).toHaveCount(0);

  await templateRow(page, betaName).getByRole("button", { name: `Duplicar ${betaName}` }).click();
  await expect(page.getByText("Template duplicado com sucesso.")).toBeVisible();
  await expect(templateRow(page, copyName)).toBeVisible();

  await templateRow(page, betaName).getByRole("button", { name: `Excluir ${betaName}` }).click();
  await expect(page.getByRole("heading", { name: "Excluir template?" })).toBeVisible();
  await page.getByRole("button", { name: "Excluir template" }).click();
  await expect(page.getByText("Template excluído com sucesso.")).toBeVisible();
  await expect(templateRow(page, betaName)).toHaveCount(0);
  await expect(templateRow(page, alfaName)).toHaveCount(0);
});

test("cancelar a exclusao mantem o template", async ({ page }) => {
  const name = `${prefix} cancelar`;

  await signIn(page);
  await openTemplatesScreen(page);
  await page.getByRole("button", { name: "Novo template" }).click();
  await page.getByLabel(/Nome do template/).fill(name);
  await page.getByLabel(/Assunto do e-mail/).fill(`Assunto ${prefix}`);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("Template salvo com sucesso.")).toBeVisible();
  await expect(templateRow(page, name)).toBeVisible();

  await templateRow(page, name).getByRole("button", { name: `Excluir ${name}` }).click();
  const confirmationHeading = page.getByRole("heading", { name: "Excluir template?" });
  await expect(confirmationHeading).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(confirmationHeading).toBeHidden();
  await expect(templateRow(page, name)).toBeVisible();
});

test("valida os campos obrigatorios ao salvar", async ({ page }) => {
  const name = `${prefix} validacao`;

  await signIn(page);
  await openTemplatesScreen(page);
  await page.getByRole("button", { name: "Novo template" }).click();
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("O nome do template é obrigatório.")).toBeVisible();

  await page.getByLabel(/Nome do template/).fill(name);
  await page.getByRole("button", { name: "Salvar template" }).click();
  await expect(page.getByText("O assunto do e-mail é obrigatório.")).toBeVisible();

  await page.getByRole("button", { name: "Voltar para templates" }).click();
  await expect(page.getByRole("heading", { name: "Descartar alterações?" })).toBeVisible();
  await page.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(templateRow(page, name)).toHaveCount(0);
});
