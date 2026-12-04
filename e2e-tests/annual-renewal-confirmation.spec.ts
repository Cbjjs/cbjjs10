import { test, expect } from "@playwright/test";
import { signIn } from "./fixtures/admin-user";
import { signInAsAthlete } from "./fixtures/athlete-user";
import { resetAthleteRenewalToPending } from "./fixtures/annual-renewal";

// Cada teste roda em um contexto novo (sessão limpa), então não é preciso
// deslogar: o admin confirma em um teste e o atleta confere no seguinte.
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await resetAthleteRenewalToPending();
});

test.afterAll(async () => {
  await resetAthleteRenewalToPending();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("admin confirma a renovacao pendente do atleta", async ({ page }) => {
  test.setTimeout(60_000);

  await signIn(page);
  await page.getByRole("button", { name: "Gestão Atletas" }).click();
  await page.getByRole("button", { name: "Renovações" }).click();
  await page
    .getByPlaceholder("Buscar atleta pelo nome ou email...")
    .fill("TESTE AUDITORIA PIX");

  // Antes de confirmar, o admin ve o atleta como renovacao pendente.
  const atleta = page.getByRole("heading", { name: "TESTE AUDITORIA PIX" });
  await expect(atleta).toBeVisible();
  await atleta.click();
  await page.getByRole("button", { name: "Confirmar Renovação" }).click({ timeout: 15000 });

  await expect(page.getByText("Pagamento confirmado manualmente!")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar Detalhes" })).toHaveCount(0);

  // E o atleta sai da fila de renovacoes pendentes do admin.
  await page.getByRole("button", { name: "Renovações" }).click();
  await page
    .getByPlaceholder("Buscar atleta pelo nome ou email...")
    .fill("TESTE AUDITORIA PIX");
  await expect(page.getByRole("heading", { name: "TESTE AUDITORIA PIX" })).toHaveCount(0);
});

test("atleta deixa de aparecer como pendente apos a confirmacao", async ({ page }) => {
  test.setTimeout(60_000);

  await signInAsAthlete(page);
  await page.getByRole("button", { name: "Minha Afiliação" }).click();

  await expect(page.getByText("Renovação pendente")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pagar Renovação", exact: true })).toHaveCount(0);
  await expect(page.getByText("Confirmado", { exact: true })).toBeVisible();
});
