/** Intrinsic size of public/brand/safepay247-mark.png. */
const MARK_W = 771
const MARK_H = 510

interface BrandMarkProps {
  /** Rendered height in px; width follows the artwork's aspect ratio. */
  size?: number
  className?: string
  /** `ink` for light surfaces (default); `white` for dark surfaces. */
  tone?: 'ink' | 'white'
}

/** SafePay247 linked-arrow mark. Decorative: the wordmark or page carries the name. */
export function BrandMark({ size = 32, className, tone = 'ink' }: BrandMarkProps) {
  return (
    <img
      src="/brand/safepay247-mark.png"
      alt=""
      aria-hidden="true"
      width={Math.round((size * MARK_W) / MARK_H)}
      height={size}
      draggable={false}
      className={`select-none ${tone === 'white' ? 'brightness-0 invert' : ''} ${className ?? ''}`}
    />
  )
}
