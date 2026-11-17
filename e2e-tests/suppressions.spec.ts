import { test, expect, type Page } from "@playwright/test";
import { openEmailTab, openTemplatesScreen, signIn, uniqueToken } from "./fixtures/admin-user";
import { captureUiErrors } from "./fixtures/ui-errors";
import { cleanupSuppressions, suppressionEmail, suppressionRow } from "./fixtures/email-suppressions";

let token: string;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  token = uniqueToken();
});

test.afterEach(async () => {
  await cleanupSuppressions(token);
});

async function openSuppressions(page: Page) {
  await openTemplatesScreen(page);
  await openEmailTab(page, /Descadastros/);
}

async function addSuppression(page: Page, email: string, note: string) {
  await page.getByRole("button", { name: "Adicionar e-mail" }).click();
  const dialog = page.getByRole("dialog", { name: "Adicionar e-mail à lista" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox", { name: "E-mail" }).fill(email);
  await dialog.getByLabel("Motivo").selectOption("UNSUBSCRIBE");
  await dialog.getByLabel(/Observação/).fill(note);
  await dialog.getByRole("button", { name: "Adicionar", exact: true }).click();
}

test("adiciona, valida duplicidade e remove um e-mail da lista de descadastro", async ({ page }) => {
  const email = suppressionEmail(token);
  const note = `Solicitação E2E ${token}`;

  await signIn(page);
  await openSuppressions(page);
  await addSuppression(page, email, note);
  await expect(page.getByText("E-mail adicionado à lista de descadastro.")).toBeVisible();
  const row = suppressionRow(page, email);
  await expect(row).toBeVisible();
  await expect(row.getByText("Descadastro", { exact: true })).toBeVisible();
  await expect(row.getByText(note, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Adicionar e-mail" }).click();
  let dialog = page.getByRole("dialog", { name: "Adicionar e-mail à lista" });
  await dialog.getByRole("textbox", { name: "E-mail" }).fill(email);
  await dialog.getByLabel("Motivo").selectOption("UNSUBSCRIBE");
  await dialog.getByRole("button", { name: "Adicionar", exact: true }).click();
  const duplicateMessage = "Este e-mail já está na lista de descadastro.";
  await expect(page.getByText(duplicateMessage, { exact: true }).first()).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();

  await page.getByRole("button", { name: "Adicionar e-mail" }).click();
  dialog = page.getByRole("dialog", { name: "Adicionar e-mail à lista" });
  await dialog.getByRole("textbox", { name: "E-mail" }).fill("invalido@exemplo");
  await dialog.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByText("Informe um endereço de e-mail válido.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();

  await row.getByRole("button", { name: `Remover ${email} da lista de descadastro` }).click();
  await expect(page.getByRole("heading", { name: "Remover e-mail da lista?" })).toBeVisible();
  await page.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByText("E-mail removido da lista de descadastro.")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("nao gera erro de interface nas acoes da lista de descadastro", async ({ page }) => {
  const email = suppressionEmail(token);
  const note = `Solicitação E2E ${token}`;

  await signIn(page);
  const ui = captureUiErrors(page);
  await openSuppressions(page);

  ui.setPhase("adicionar e-mail à lista");
  await addSuppression(page, email, note);
  await expect(page.getByText("E-mail adicionado à lista de descadastro.")).toBeVisible();
  const row = suppressionRow(page, email);
  await expect(row).toBeVisible();
  await expect(row.getByText("Descadastro", { exact: true })).toBeVisible();
  await expect(row.getByText(note, { exact: true })).toBeVisible();

  ui.setPhase("buscar e-mail na lista");
  await page.getByLabel("Buscar e-mails na lista de descadastro").fill(email);
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByLabel("Buscar e-mails na lista de descadastro")).toHaveValue("");

  // A duplicidade não é exercitada aqui: ela provoca de propósito um HTTP 409
  // (violação de unicidade) e o navegador sempre registra essa resposta de erro.
  // O comportamento é validado no teste funcional desta mesma especificação.

  ui.setPhase("validar endereço inválido");
  await page.getByRole("button", { name: "Adicionar e-mail" }).click();
  const dialog = page.getByRole("dialog", { name: "Adicionar e-mail à lista" });
  await dialog.getByRole("textbox", { name: "E-mail" }).fill("invalido@exemplo");
  await dialog.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByText("Informe um endereço de e-mail válido.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();

  ui.setPhase("remover e-mail da lista");
  await row.getByRole("button", { name: `Remover ${email} da lista de descadastro` }).click();
  await expect(page.getByRole("heading", { name: "Remover e-mail da lista?" })).toBeVisible();
  await page.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByText("E-mail removido da lista de descadastro.")).toBeVisible();
  await expect(row).toHaveCount(0);

  expect(ui.issues, "Erros de interface detectados na lista de descadastro").toEqual([]);
});
