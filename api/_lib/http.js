export function json(body, { status = 200, headers = {} } = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export const error = (status, message) => json({ error: message }, { status });

// Exigir JSON obliga al navegador a hacer preflight en pedidos de otros sitios
export async function readJson(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}
