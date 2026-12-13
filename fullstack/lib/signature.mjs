import { createHmac, timingSafeEqual } from "node:crypto";
export function valid(raw, sig, key) {
  if (!key || typeof sig !== "string" || !/^[a-f0-9]{64}$/.test(sig))
    return false;
  return timingSafeEqual(
    createHmac("sha256", key).update(raw).digest(),
    Buffer.from(sig, "hex"),
  );
}
