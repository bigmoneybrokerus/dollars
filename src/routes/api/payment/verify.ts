import { createFileRoute } from "@tanstack/react-router";

/**
 * POST /api/payment/verify
 * Body: { reference: string, amount?: number, currency?: string }
 *
 * Verifies a Paystack transaction server-side using PAYSTACK_SECRET_KEY.
 * Always returns JSON (never HTML), so the frontend never hits a JSON parse error.
 *
 * If PAYSTACK_SECRET_KEY is not configured, returns { ok: false, configured: false }
 * with HTTP 200 so the client can decide how to proceed.
 */
export const Route = createFileRoute("/api/payment/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = (data: unknown, status = 200) =>
          new Response(JSON.stringify(data), {
            status,
            headers: { "Content-Type": "application/json" },
          });

        let body: { reference?: string; amount?: number; currency?: string } = {};
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ ok: false, error: "Invalid JSON body" }, 400);
        }

        const reference = (body.reference || "").trim();
        if (!reference || reference.length > 200) {
          return json({ ok: false, error: "Missing or invalid reference" }, 400);
        }

        const secret = process.env.PAYSTACK_SECRET_KEY;
        if (!secret) {
          return json({
            ok: false,
            configured: false,
            error: "PAYSTACK_SECRET_KEY not configured on server",
          });
        }

        try {
          const res = await fetch(
            `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${secret}`,
                Accept: "application/json",
              },
            },
          );
          const data = (await res.json()) as {
            status?: boolean;
            data?: { status?: string; amount?: number; currency?: string; reference?: string };
          };

          const success =
            !!data.status && data.data?.status === "success" && data.data?.reference === reference;

          if (!success) {
            return json({ ok: false, verified: false, status: data.data?.status ?? null });
          }

          // Optional amount/currency cross-check
          if (typeof body.amount === "number" && data.data?.amount != null) {
            const expectedMinor = Math.round(body.amount * 100);
            if (data.data.amount !== expectedMinor) {
              return json({ ok: false, verified: false, error: "Amount mismatch" });
            }
          }
          if (body.currency && data.data?.currency && body.currency !== data.data.currency) {
            return json({ ok: false, verified: false, error: "Currency mismatch" });
          }

          return json({
            ok: true,
            verified: true,
            reference,
            amount: data.data?.amount,
            currency: data.data?.currency,
          });
        } catch (e) {
          console.error("Paystack verify error:", e);
          return json({ ok: false, error: "Verification request failed" }, 502);
        }
      },
    },
  },
});
