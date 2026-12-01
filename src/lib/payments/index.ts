import { directRoute } from "./direct";
import type { PaymentRequest, PaymentRoute } from "./types";

export type { PaymentRequest, PaymentRoute } from "./types";

/** Routes in order of preference. (SODAX payments live in ./sodax, see types.ts.) */
const ROUTES: PaymentRoute[] = [directRoute];

export function pickRoute(req: PaymentRequest): PaymentRoute {
  const route = ROUTES.find((r) => r.supports(req));
  if (!route) throw new Error(`No way to pay with ${req.token} yet`);
  return route;
}
