import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./fixtures/admin-user";
import { signInAsAthlete } from "./fixtures/athlete-user";
import {
  createPastEvent,
  deleteEventByName,
  uniqueEventName,
  FUTURE_EVENT_DATE,
} from "./fixtures/event-date";

// O fluxo depende da ordem: atleta vê o evento encerrado, o admin muda a data
// e o atleta volta a ver o evento em cartaz.
test.describe.configure({ mode: "serial" });

const eventName = uniqueEventName();

const eventCard = (page: Page) => page.locator("div.group").filter({ hasText: eventName });

test.beforeAll(async () => {
  await createPastEvent(eventName);
});

test.afterAll(async () => {
  await deleteEventByName(eventName);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("evento com data passada aparece encerrado para o atleta", async ({ page }) => {
  await signInAsAthlete(page);
  await page.getByRole("button", { name: "Campeonatos" }).click();

  await expect(eventCard(page)).toBeVisible();
  await expect(eventCard(page).getByRole("button", { name: "Evento Encerrado" })).toBeVisible();
});

test("admin altera apenas a data e o card passa a mostrar o novo dia e mes", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Gestão Eventos" }).click();

  await page.getByRole("button", { name: `Editar ${eventName}` }).click();
  await page.getByTestId("event-date-input").fill(FUTURE_EVENT_DATE);

  // O dia e o mês exibidos no card acompanham a data escolhida.
  await expect(page.getByTestId("event-day-input")).toHaveValue("15");
  await expect(page.getByTestId("event-month-select")).toHaveValue("JUNHO");

  await page.getByRole("button", { name: "Salvar Evento" }).click();
  await expect(page.getByRole("button", { name: "Salvar Evento" })).toBeHidden();
});

test("apos a mudanca da data o evento volta a ficar disponivel para o atleta", async ({ page }) => {
  await signInAsAthlete(page);
  await page.getByRole("button", { name: "Campeonatos" }).click();

  // O evento saiu de "Eventos passados" e voltou com o botão de inscrição ativo.
  await expect(eventCard(page).getByRole("button", { name: /Inscrever-se Agora/ })).toBeVisible();
  await expect(eventCard(page).getByText("15 de JUNHO")).toBeVisible();

  // A temporada exibida é o ano dos eventos em cartaz, não mais um valor fixo.
  await expect(page.getByText("Temporada 2027")).toBeVisible();
});
