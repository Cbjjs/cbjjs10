import { test, expect } from "@playwright/test";
import { signIn } from "./fixtures/admin-user";
import { signInAsAthlete } from "./fixtures/athlete-user";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("atleta com renovacao pendente abre a cobranca da anuidade", async ({ page }) => {
  await signInAsAthlete(page);

  await page.getByRole("button", { name: "Minha Afiliação" }).click();

  // A tela do atleta mostra a situação anual como pendente.
  await expect(page.getByText("Renovação pendente")).toBeVisible();

  // O botão de pagar abre a escolha de plano (etapa anterior à geração do PIX).
  await page.getByRole("button", { name: "Pagar Renovação", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Renovar Filiação" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Gerar PIX/ })).toBeVisible();
});

test("admin ve a renovacao pendente do atleta na aba Renovacoes", async ({ page }) => {
  await signIn(page);

  await page.getByRole("button", { name: "Gestão Atletas" }).click();
  await page.getByRole("button", { name: "Renovações" }).click();

  await page
    .getByPlaceholder("Buscar atleta pelo nome ou email...")
    .fill("TESTE AUDITORIA PIX");

  await expect(page.getByText("TESTE AUDITORIA PIX")).toBeVisible();
  await expect(page.getByText("ANUIDADE 2027: RENOVAÇÃO PENDENTE")).toBeVisible();

  // Abrindo o atleta, o admin tem a ação de confirmar a renovação.
  await page.getByRole("heading", { name: "TESTE AUDITORIA PIX" }).click();
  await expect(page.getByRole("button", { name: "Confirmar Renovação" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar Detalhes" }).click();
});
