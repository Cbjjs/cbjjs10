import { expect, type Page } from "@playwright/test";

// Atleta de teste usado na auditoria da filiação anual (perfil com renovação pendente).
export const ATHLETE_EMAIL = "teste.auditoria.pix@cbjjs.test";
export const ATHLETE_PASSWORD = "Teste@2026";

export async function signInAsAthlete(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("Seu e-mail").fill(ATHLETE_EMAIL);
  await page.getByPlaceholder("Sua Senha de Acesso").fill(ATHLETE_PASSWORD);
  await page.getByRole("button", { name: "Entrar na Plataforma" }).click();
  await expect(page.getByRole("button", { name: "Minha Afiliação" })).toBeVisible();
}
