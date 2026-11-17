export const emailCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function emailJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...emailCorsHeaders, 'Content-Type': 'application/json' },
  });
}

export function handleEmailOptions(req: Request): Response | null {
  return req.method === 'OPTIONS' ? new Response('ok', { headers: emailCorsHeaders }) : null;
}

export function emailErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Erro interno.';
}

export function emailErrorStatus(error: unknown): number {
  return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 500;
}
