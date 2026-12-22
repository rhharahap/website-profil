import { neon } from "@neondatabase/serverless";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") {
        return json({ ok: false, error: "Method not allowed" }, 405);
      }

      if (!env.DATABASE_URL) {
        return json({ ok: false, database: "not_configured" }, 503);
      }

      try {
        const sql = neon(env.DATABASE_URL);
        const rows = await sql`select current_database() as database`;
        return json({
          ok: true,
          database: rows[0]?.database ?? "connected",
          service: "kitakannikah-api"
        });
      } catch {
        return json({
          ok: false,
          database: "connection_failed",
          message: "Periksa secret DATABASE_URL pada Cloudflare."
        }, 503);
      }
    }

    // No write or private-record endpoints are exposed until owner authentication
    // and authorization are configured.
    return env.ASSETS.fetch(request);
  }
};
