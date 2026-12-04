import { createAdminClient, uniqueToken } from "./admin-user";

// Datas usadas no cenário de duplicação: o evento original é de uma temporada
// passada e a cópia é feita para a temporada seguinte.
export const PAST_EVENT_DATE = "2026-01-10";
export const FUTURE_EVENT_DATE = "2027-06-15";

export function uniqueEventToken() {
  return uniqueToken();
}

export function pastEventName(token: string) {
  return `E2E TEMPORADA 2026 ${token}`;
}

export function duplicatedEventName(token: string) {
  return `E2E TEMPORADA 2027 ${token}`;
}

/**
 * Cria um evento de uma temporada passada, para que ele apareça apenas no histórico
 * daquele ano na tela de campeonatos do atleta.
 */
export async function createPastEvent(name: string) {
  const { error } = await createAdminClient()
    .from("events")
    .insert([
      {
        name,
        date_display: "10",
        month_display: "JANEIRO",
        location: "Local E2E",
        registration_link: "https://example.com/inscricao-2026",
        start_date: PAST_EVENT_DATE,
        category: "Gi",
      },
    ]);

  if (error) throw new Error("Falha ao criar o evento de teste.");
}

/** Remove o evento original e a cópia criada durante o teste. */
export async function deleteEventsByToken(token: string) {
  const { error } = await createAdminClient().from("events").delete().like("name", `%${token}%`);

  if (error) throw new Error("Falha ao remover os eventos de teste.");
}
