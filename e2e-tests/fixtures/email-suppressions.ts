import { expect, type Page } from "@playwright/test";
import { createAdminClient } from "./admin-user";

export function suppressionEmail(token: string) {
  return `e2e.suppress.${token}@cbjjs.example.com`;
}

export function suppressionRow(page: Page, email: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("cell").getByText(email, { exact: true }),
  });
}

export async function cleanupSuppressions(token: string) {
  const { error } = await createAdminClient()
    .from("email_suppressions")
    .delete()
    .like("email", `e2e.suppress.${token}%`);

  if (error) throw new Error("Suppression cleanup failed.");
}
