// Split-payment adapter. The platform never holds host money: the gateway splits
// each payment into the host's share and the platform commission.
//
// Today only the "mock" provider exists (test mode). To go live, add a provider
// (e.g. Razorpay Curlec Route or Fiuu marketplace split) that implements
// PaymentProvider, set PAYMENTS_MODE to its name, and point the gateway's webhook
// at the payment-webhook function.
import { db } from "./db.ts";
import { env } from "./env.ts";

export interface BookingRow {
  id: string;
  ref: string;
  total: number;
  host_amount: number;
  commission_amount: number;
  hold_expires_at: string | null;
}

export interface CreatedPayment {
  paymentId: string;
  checkoutUrl: string;
}

export interface PaymentProvider {
  name: string;
  /** Creates a split payment for the booking and returns where the guest pays. */
  create(booking: BookingRow, hostAccount: string | null): Promise<CreatedPayment>;
  /** Validates a gateway webhook; returns the paid payment id, or null if not a valid "paid" event. */
  verifyWebhook(req: Request, rawBody: string): Promise<{ paymentId: string; providerRef: string; raw: unknown } | null>;
}

const mockProvider: PaymentProvider = {
  name: "mock",
  async create(booking, hostAccount) {
    const { data, error } = await db.from("payments").insert({
      booking_id: booking.id,
      provider: "mock",
      amount: booking.total,
      host_amount: booking.host_amount,
      platform_amount: booking.commission_amount,
      host_account: hostAccount,
    }).select("id").single();
    if (error) throw error;
    const checkoutUrl = `${env.appUrl}/#/pay/${data.id}`;
    await db.from("payments").update({ checkout_url: checkoutUrl, provider_ref: `MOCK-${booking.ref}` }).eq("id", data.id);
    return { paymentId: data.id, checkoutUrl };
  },
  async verifyWebhook() {
    return null; // the mock provider is confirmed through the mock-pay function instead
  },
};

const providers: Record<string, PaymentProvider> = { mock: mockProvider };

export function paymentProvider(): PaymentProvider {
  const p = providers[env.paymentsMode];
  if (!p) throw new Error(`Unknown PAYMENTS_MODE "${env.paymentsMode}"`);
  return p;
}
