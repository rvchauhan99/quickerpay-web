/**
 * Display name for UI chrome. Set NEXT_PUBLIC_QP_BRAND_NAME on the host; default SAFEPAY247.
 * Always rendered in capitals so a mixed-case host value cannot change the brand.
 */
export function brandName(): string {
  return (
    (process.env.NEXT_PUBLIC_QP_BRAND_NAME ?? 'SAFEPAY247').trim() || 'SAFEPAY247'
  ).toUpperCase()
}

/** True when the host runs the SafePay247 brand, whose logo artwork ships in public/brand. */
export function isSafePay247Brand(): boolean {
  return brandName() === 'SAFEPAY247'
}
