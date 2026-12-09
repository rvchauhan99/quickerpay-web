import { brandName, isSafePay247Brand } from '@/lib/brand'
import taglinePng from '@/public/brand/safepay247-tagline.png'
import wordmarkPng from '@/public/brand/safepay247-wordmark.png'
import { BrandMark } from './BrandMark'

/** Intrinsic sizes of the artwork in public/brand. */
const WORDMARK = { w: 1600, h: 251 }
const TAGLINE = { w: 1600, h: 57 }

interface BrandLockupProps {
  /** sm: payer pages · md: sidebar / platform bar · lg: sign-in. */
  size?: 'sm' | 'md' | 'lg'
  /** `light` = ink artwork on a light surface (default). `dark` = white artwork. */
  tone?: 'dark' | 'light'
  /** Show the FAST.SMART.SECURE line under the wordmark (large sizes only). */
  tagline?: boolean
  /** Optional context line under the name, e.g. "Platform". */
  subtitle?: string
  /** Hide wordmark (mark only). */
  markOnly?: boolean
  className?: string
  /** Extra classes for the wordmark column (e.g. sidebar hover opacity). */
  copyClassName?: string
}

const SIZE_MAP = {
  sm: { mark: 24, word: 16, text: 'text-[17px]', subtitle: 'text-[10px]', gap: 'gap-2' },
  md: { mark: 30, word: 20, text: 'text-[19px]', subtitle: 'text-[11px]', gap: 'gap-2.5' },
  lg: { mark: 46, word: 31, text: 'text-2xl', subtitle: 'text-[11px]', gap: 'gap-3' },
} as const

export function BrandLockup({
  size = 'md',
  tone = 'light',
  tagline = false,
  subtitle,
  markOnly = false,
  className,
  copyClassName,
}: BrandLockupProps) {
  const dims = SIZE_MAP[size]
  const white = tone === 'dark'
  const wordWidth = Math.round((dims.word * WORDMARK.w) / WORDMARK.h)

  return (
    <div className={`flex items-center ${dims.gap} ${className ?? ''}`}>
      <BrandMark size={dims.mark} tone={white ? 'white' : 'ink'} className="shrink-0" />
      {markOnly ? null : (
        <div className={`flex min-w-0 flex-col whitespace-nowrap ${copyClassName ?? ''}`}>
          {isSafePay247Brand() ? (
            <img
              src={wordmarkPng.src}
              alt={brandName()}
              width={wordWidth}
              height={dims.word}
              draggable={false}
              className={`select-none ${white ? 'brightness-0 invert' : ''}`}
            />
          ) : (
            <p
              className={`${dims.text} font-extrabold leading-none tracking-[-0.03em]`}
              style={{ color: white ? 'var(--qp-card)' : 'var(--qp-text-primary)' }}
            >
              {brandName()}
            </p>
          )}
          {tagline && isSafePay247Brand() ? (
            <img
              src={taglinePng.src}
              alt="Fast. Smart. Secure."
              width={wordWidth}
              height={Math.round((wordWidth * TAGLINE.h) / TAGLINE.w)}
              draggable={false}
              className={`mt-1.5 select-none ${white ? 'brightness-0 invert' : ''}`}
            />
          ) : null}
          {subtitle ? (
            <p className={`mt-1 font-medium uppercase tracking-widest text-qp-subtle ${dims.subtitle}`}>
              {subtitle}
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
