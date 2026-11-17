import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

export const ADMIN_EMAIL = "admin.testes@cbjjs.example.com";
export const ADMIN_PASSWORD = "TesteAdmin!2026#cbjjs";

export function createAdminClient() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required for E2E cleanup.");
  }

  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function uniqueToken() {
  return `${Date.now()}${Math.floor(Math.random() * 90 + 10)}`;
}

export function uniquePrefix() {
  return `E2E CRUD ${uniqueToken()}`;
}

export async function signIn(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("Seu e-mail").fill(ADMIN_EMAIL);
  await page.getByPlaceholder("Sua Senha de Acesso").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Entrar na Plataforma" }).click();
  await expect(page.getByRole("button", { name: "Disparo de E-mails" })).toBeVisible();
}

export async function openTemplatesScreen(page: Page) {
  await page.getByRole("button", { name: "Disparo de E-mails" }).click();
  await expect(page.getByRole("button", { name: "Novo template" })).toBeVisible();
}

export async function openEmailTab(page: Page, tabNameRegex: RegExp) {
  const tab = page.getByRole("tab", { name: tabNameRegex });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

export function templateRow(page: Page, name: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("cell").getByText(name, { exact: true }),
  });
}

export async function cleanupTemplates(prefix: string) {
  const { error } = await createAdminClient()
    .from("email_templates")
    .delete()
    .like("name", `${prefix}%`);

  if (error) throw new Error("Template cleanup failed.");
}
