import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });

const fields = [
  "service_type", "recipient_name", "family_name", "sender_name", "greeting",
  "bank_name", "bank_account_number", "bank_owner", "ewallet_name",
  "ewallet_number", "ewallet_owner", "qris_image_url", "whatsapp_number", "gift_note"
];

function cleanRecord(body) {
  const result = {};
  for (const field of fields) {
    const value = typeof body?.[field] === "string" ? body[field].trim() : "";
    const maxLength = field === "qris_image_url" ? 3_500_000 : 5000;
    if (value.length > maxLength) throw new Error("Data terlalu panjang.");
    result[field] = value || null;
  }
  if (!result.service_type || !result.recipient_name) {
    throw new Error("Jenis layanan dan nama penerima wajib diisi.");
  }
  if (result.qris_image_url) {
    const isUploadedImage = /^data:image\\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(result.qris_image_url);
    let isHttpsUrl = false;
    try { isHttpsUrl = new URL(result.qris_image_url).protocol === "https:"; } catch {}
    if (!isUploadedImage && !isHttpsUrl) {
      throw new Error("QRIS harus berupa gambar PNG, JPG, WebP, atau URL HTTPS.");
    }
  }
  if (result.whatsapp_number && !/^[0-9]{8,16}$/.test(result.whatsapp_number)) {
    throw new Error("Nomor WhatsApp harus berupa 8–16 digit.");
  }
  return result;
}

let jwks;
async function authenticate(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !env.NEON_AUTH_JWKS_URL || !env.NEON_AUTH_BASE_URL) return null;
  try {
    jwks ||= createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(token, jwks, { issuer: env.NEON_AUTH_BASE_URL });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/health") {
      if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405);
      if (!env.DATABASE_URL) return json({ ok: false, database: "not_configured" }, 503);
      try {
        const sql = neon(env.DATABASE_URL);
        const rows = await sql`select current_database() as database`;
        return json({ ok: true, database: rows[0]?.database ?? "connected", service: "kitakannikah-api" });
      } catch {
        return json({ ok: false, database: "connection_failed", message: "Periksa secret DATABASE_URL pada Cloudflare." }, 503);
      }
    }

    if (path.startsWith("/api/")) {
      if (!env.DATABASE_URL) return json({ error: "Database belum dikonfigurasi." }, 503);
      const sql = neon(env.DATABASE_URL);

      if (path.startsWith("/api/public/") && request.method === "GET") {
        const slug = path.slice("/api/public/".length);
        if (!/^[a-z0-9-]{8,80}$/.test(slug)) return json({ error: "Tautan tidak valid." }, 400);
        const rows = await sql`
          select service_type, slug, recipient_name, family_name, sender_name, greeting,
                 bank_name, bank_account_number, bank_owner, ewallet_name, ewallet_number,
                 ewallet_owner, qris_image_url, whatsapp_number, gift_note
          from public.service_records where slug = ${slug} and status = 'active' limit 1
        `;
        return rows.length ? json({ record: rows[0] }) : json({ error: "Layanan tidak ditemukan atau belum diterbitkan." }, 404);
      }

      if (path === "/api/services" || path.startsWith("/api/services/")) {
        const ownerId = await authenticate(request, env);
        if (!ownerId) return json({ error: "Sesi tidak valid. Silakan masuk kembali." }, 401);

        if (path === "/api/services" && request.method === "GET") {
          const rows = await sql`
            select id, service_type, slug, recipient_name, family_name, sender_name, greeting,
                   bank_name, bank_account_number, bank_owner, ewallet_name, ewallet_number,
                   ewallet_owner, qris_image_url, whatsapp_number, gift_note, status, created_at, updated_at
            from public.service_records where owner_id = ${ownerId} order by updated_at desc
          `;
          return json({ records: rows });
        }

        if (path === "/api/services" && request.method === "POST") {
          let body;
          try { body = cleanRecord(await request.json()); }
          catch (error) { return json({ error: error.message || "Data tidak valid." }, 400); }
          const slug = crypto.randomUUID().replaceAll("-", "");
          const rows = await sql`
            insert into public.service_records
              (owner_id, slug, status, service_type, recipient_name, family_name, sender_name, greeting,
               bank_name, bank_account_number, bank_owner, ewallet_name, ewallet_number, ewallet_owner,
               qris_image_url, whatsapp_number, gift_note)
            values
              (${ownerId}, ${slug}, 'draft', ${body.service_type}, ${body.recipient_name}, ${body.family_name},
               ${body.sender_name}, ${body.greeting}, ${body.bank_name}, ${body.bank_account_number},
               ${body.bank_owner}, ${body.ewallet_name}, ${body.ewallet_number}, ${body.ewallet_owner},
               ${body.qris_image_url}, ${body.whatsapp_number}, ${body.gift_note})
            returning id, slug, status
          `;
          return json({ record: rows[0] }, 201);
        }

        const match = path.match(/^\/api\/services\/([0-9a-f-]{36})$/i);
        if (match && request.method === "PUT") {
          const id = match[1];
          let body;
          let requestedStatus = "draft";
          try { const input = await request.json(); requestedStatus = input.status === "active" ? "active" : "draft"; body = cleanRecord(input); }
          catch (error) { return json({ error: error.message || "Data tidak valid." }, 400); }
          const status = requestedStatus;
          const rows = await sql`
            update public.service_records set
              service_type=${body.service_type}, recipient_name=${body.recipient_name},
              family_name=${body.family_name}, sender_name=${body.sender_name}, greeting=${body.greeting},
              bank_name=${body.bank_name}, bank_account_number=${body.bank_account_number},
              bank_owner=${body.bank_owner}, ewallet_name=${body.ewallet_name},
              ewallet_number=${body.ewallet_number}, ewallet_owner=${body.ewallet_owner},
              qris_image_url=${body.qris_image_url}, whatsapp_number=${body.whatsapp_number},
              gift_note=${body.gift_note}, status=${status}, updated_at=now()
            where id=${id} and owner_id=${ownerId} returning id, slug, status
          `;
          return rows.length ? json({ record: rows[0] }) : json({ error: "Data tidak ditemukan." }, 404);
        }
        return json({ error: "Endpoint tidak ditemukan." }, 404);
      }
      return json({ error: "Endpoint tidak ditemukan." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
