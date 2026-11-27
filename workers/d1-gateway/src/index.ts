/**
 * @file Optional secure Cloudflare Worker D1 Gateway for low-latency D1 access from Vercel.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

interface Env {
  DB: {
    prepare(query: string): {
      bind(...values: unknown[]): {
        all<T = Record<string, unknown>>(): Promise<{ results: T[]; meta?: Record<string, unknown> }>;
      };
    };
    batch(statements: unknown[]): Promise<Array<{ results: unknown[]; meta?: Record<string, unknown> }>>;
  };
  D1_GATEWAY_TOKEN: string;
}

interface QueryPayload {
  sql?: string;
  params?: unknown[];
  batch?: Array<{ sql: string; params?: unknown[] }>;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i]! ^ bb[i]!;
  return diff === 0;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return Response.json({ ok: true, service: "rakshamap-d1-gateway" });
    }
    if (request.method !== "POST") {
      return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
    }

    const auth = request.headers.get("Authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!env.D1_GATEWAY_TOKEN || !timingSafeEqualStr(token, env.D1_GATEWAY_TOKEN)) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    let body: QueryPayload;
    try {
      body = (await request.json()) as QueryPayload;
    } catch {
      return Response.json({ success: false, error: "Invalid JSON" }, { status: 400 });
    }

    try {
      if (Array.isArray(body.batch) && body.batch.length > 0) {
        const prepared = body.batch.map((item) =>
          env.DB.prepare(item.sql).bind(...(item.params ?? []))
        );
        const results = await env.DB.batch(prepared);
        return Response.json({ success: true, results });
      }

      if (typeof body.sql === "string" && body.sql.trim().length > 0) {
        const result = await env.DB.prepare(body.sql).bind(...(body.params ?? [])).all();
        return Response.json({ success: true, results: result.results, meta: result.meta });
      }

      return Response.json({ success: false, error: "Missing sql or batch" }, { status: 400 });
    } catch (error) {
      return Response.json(
        { success: false, error: error instanceof Error ? error.message : "D1 query failed" },
        { status: 500 }
      );
    }
  },
};

