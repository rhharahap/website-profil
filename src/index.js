
import { neon } from "@neondatabase/serverless";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/submit" && request.method === "POST") {
      try {
        const data = await request.json();

        const recipientName = String(data.recipient_name || "").trim();
        const slug = String(data.slug || "").trim().toLowerCase();

        if (!recipientName || !slug) {
          return Response.json({
            success: false,
            message: "Nama penerima dan slug wajib diisi."
          }, { status: 400 });
        }

        const sql = neon(env.DATABASE_URL);

        await sql`
          INSERT INTO customers (
            slug, recipient_name, family_name, greeting,
            bank_name, bank_account, bank_owner,
            ewallet_name, ewallet_number, qris_image_url,
            whatsapp_number, status
          )
          VALUES (
            ${slug},
            ${recipientName},
            ${data.family_name || null},
            ${data.greeting || null},
            ${data.bank_name || null},
            ${data.bank_account || null},
            ${data.bank_owner || null},
            ${data.ewallet_name || null},
            ${data.ewallet_number || null},
            ${data.qris_image_url || null},
            ${data.whatsapp_number || null},
            'active'
          )
        `;

        return Response.json({
          success: true,
          message: "Data berhasil disimpan."
        });

      } catch (error) {
        console.error("Database error:", error);

        return Response.json({
          success: false,
          message: "Gagal menyimpan data."
        }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
