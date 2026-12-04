import { createAdminClient } from "./admin-user";

// Atleta de teste da auditoria da filiação anual.
export const ATHLETE_PROFILE_ID = "318bc1af-717c-4b9e-b462-eac7c189464a";
export const ATHLETE_RENEWAL_ID = "2ba8fab6-a265-4890-934b-6611d3ccc7f8";

/**
 * Devolve a renovação anual do atleta de teste para "pendente", limpando a
 * cobrança e a carteirinha geradas. Assim os testes podem rodar repetidas vezes.
 */
export async function resetAthleteRenewalToPending() {
  const admin = createAdminClient();

  const { error: transactionError } = await admin
    .from("annual_membership_transactions")
    .delete()
    .eq("membership_id", ATHLETE_RENEWAL_ID);
  if (transactionError) throw new Error("Falha ao limpar a cobrança da renovação.");

  const { error: snapshotError } = await admin
    .from("annual_membership_snapshots")
    .delete()
    .eq("membership_id", ATHLETE_RENEWAL_ID);
  if (snapshotError) throw new Error("Falha ao limpar a carteirinha da renovação.");

  const { error: membershipError } = await admin
    .from("annual_memberships")
    .update({
      status: "PENDING",
      payment_status: "PENDING",
      valid_from: null,
      valid_until: null,
      activated_at: null,
    })
    .eq("id", ATHLETE_RENEWAL_ID);
  if (membershipError) throw new Error("Falha ao devolver a renovação para pendente.");

  const { error: profileError } = await admin
    .from("profiles")
    .update({ current_billing_id: null })
    .eq("id", ATHLETE_PROFILE_ID);
  if (profileError) throw new Error("Falha ao limpar a cobrança do atleta.");
}
