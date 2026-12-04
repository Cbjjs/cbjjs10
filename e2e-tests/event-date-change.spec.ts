import { test, expect, type Page } from "@playwright/test";
import { signIn } from "./fixtures/admin-user";
import { signInAsAthlete } from "./fixtures/athlete-user";
import {
  createPastEvent,
  deleteEventsByToken,
  duplicatedEventName,
  FUTURE_EVENT_DATE,
  pastEventName,
  uniqueEventToken,
} from "./fixtures/event-date";

// O fluxo depende da ordem: o atleta vê o histórico da temporada antiga, o admin
// duplica o evento para a temporada nova e o atleta passa a ver as duas temporadas.
test.describe.configure({ mode: "serial" });

const token = uniqueEventToken();
const originalName = pastEventName(token);
const duplicatedName = duplicatedEventName(token);

const eventCard = (page: Page, name: string) => page.locator("div.group").filter({ hasText: name });

test.beforeAll(async () => {
  await createPastEvent(originalName);
});

test.afterAll(async () => {
  await deleteEventsByToken(token);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("atleta ve o evento antigo no historico da temporada dele", async ({ page }) => {
  await signInAsAthlete(page);
  await page.getByRole("button", { name: "Campeonatos" }).click();

  // A tela abre na temporada atual e não mistura os eventos de anos anteriores.
  await expect(page.getByTestId("season-select")).toHaveValue("2027");
  await expect(eventCard(page, originalName)).toHaveCount(0);

  // Escolhendo a temporada anterior, o histórico daquele ano aparece com o ano na data.
  await page.getByTestId("season-select").selectOption("2026");

  await expect(eventCard(page, originalName).getByRole("button", { name: "Evento Encerrado" })).toBeVisible();
  await expect(eventCard(page, originalName).getByText("10 de JANEIRO de 2026")).toBeVisible();
});

test("admin filtra por temporada e duplica o evento para a temporada seguinte", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Gestão Eventos" }).click();

  // A lista abre na temporada atual, sem misturar os eventos de anos anteriores.
  await expect(page.getByTestId("admin-season-select")).toHaveValue("2027");
  await expect(page.getByText(originalName)).toHaveCount(0);

  // Escolhendo a temporada anterior, o evento aparece para ser duplicado.
  await page.getByTestId("admin-season-select").selectOption("2026");
  await page.getByRole("button", { name: `Duplicar ${originalName}` }).click();
  await expect(page.getByRole("heading", { name: "Duplicar Evento" })).toBeVisible();

  // O link de inscrição não vem junto com a cópia.
  await expect(page.getByPlaceholder("https://...")).toHaveValue("");

  await page.getByTestId("event-date-input").fill(FUTURE_EVENT_DATE);

  // Nome, dia e mês acompanham a nova data.
  await expect(page.getByPlaceholder("Ex: MUNDIAL SOCIAL 2026")).toHaveValue(duplicatedName);
  await expect(page.getByTestId("event-day-input")).toHaveValue("15");
  await expect(page.getByTestId("event-month-select")).toHaveValue("JUNHO");

  await page.getByPlaceholder("https://...").fill("https://example.com/inscricao-2027");
  await page.getByRole("button", { name: "Salvar Evento" }).click();
  await expect(page.getByRole("button", { name: "Salvar Evento" })).toBeHidden();

  // A lista passa para a temporada do evento criado, então a cópia aparece na hora.
  await expect(page.getByTestId("admin-season-select")).toHaveValue("2027");
  await expect(page.getByText(duplicatedName)).toBeVisible();
});

test("a copia entra em cartaz na temporada nova e o original segue no historico", async ({ page }) => {
  await signInAsAthlete(page);
  await page.getByRole("button", { name: "Campeonatos" }).click();

  // A cópia está em cartaz na temporada atual, com o link novo preenchido pelo admin.
  await expect(eventCard(page, duplicatedName).getByRole("button", { name: /Inscrever-se Agora/ })).toBeVisible();
  await expect(eventCard(page, duplicatedName).getByText("15 de JUNHO")).toBeVisible();

  // E o evento original continua no histórico da temporada dele.
  await page.getByTestId("season-select").selectOption("2026");
  await expect(eventCard(page, originalName).getByRole("button", { name: "Evento Encerrado" })).toBeVisible();
});
