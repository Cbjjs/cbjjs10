import { createAdminClient, uniqueToken } from "./admin-user";

// Datas usadas no cenário "mudar a data do evento e ele voltar a ficar disponível".
export const PAST_EVENT_DATE = "2026-01-10";
export const FUTURE_EVENT_DATE = "2027-06-15";

export function uniqueEventName() {
  return `E2E TEMPORADA ${uniqueToken()}`;
}

/**
 * Cria um evento já com data passada, para que ele apareça como "Evento Encerrado"
 * na tela de campeonatos do atleta antes da alteração da data.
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
        registration_link: "https://example.com/inscricao",
        start_date: PAST_EVENT_DATE,
        category: "Gi",
      },
    ]);

  if (error) throw new Error("Falha ao criar o evento de teste.");
}

export async function deleteEventByName(name: string) {
  const { error } = await createAdminClient().from("events").delete().eq("name", name);

  if (error) throw new Error("Falha ao remover o evento de teste.");
}
