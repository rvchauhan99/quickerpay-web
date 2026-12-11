import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--qp-font-sans)'],
        /** @deprecated kept so old `font-inter` classes resolve to the system stack */
        inter: ['var(--qp-font-sans)'],
      },
      colors: {
        qp: {
          primary: 'var(--qp-primary)',
          'primary-dark': 'var(--qp-primary-dark)',
          'primary-hover': 'var(--qp-primary-hover)',
          'primary-light': 'var(--qp-primary-light)',
          sidebar: 'var(--qp-sidebar-bg)',
          'sidebar-hover': 'var(--qp-sidebar-hover)',
          'sidebar-active': 'var(--qp-sidebar-active)',
          'sidebar-text': 'var(--qp-sidebar-text)',
          'sidebar-muted': 'var(--qp-sidebar-muted)',
          surface: 'var(--qp-surface)',
          card: 'var(--qp-card)',
          border: 'var(--qp-border)',
          'border-dark': 'var(--qp-border-dark)',
          muted: 'var(--qp-muted-bg)',
          accent: 'var(--qp-accent)',
          ink: 'var(--qp-text-primary)',
          'ink-2': 'var(--qp-text-secondary)',
          subtle: 'var(--qp-text-muted)',
          'label-ink': 'var(--qp-label)',
          success: 'var(--qp-success)',
          'success-bg': 'var(--qp-success-bg)',
          danger: 'var(--qp-danger)',
          'danger-bg': 'var(--qp-danger-bg)',
          warning: 'var(--qp-warning)',
          'warning-bg': 'var(--qp-warning-bg)',
          info: 'var(--qp-info)',
          'info-bg': 'var(--qp-info-bg)',
        },
      },
      spacing: {
        'qp-page': 'var(--qp-page-pad)',
        'qp-page-x': 'var(--qp-page-pad-x)',
        'qp-gap': 'var(--qp-gap)',
        'qp-card': 'var(--qp-card-pad)',
        'qp-ctl-x': 'var(--qp-control-px)',
        'qp-field-x': 'var(--qp-field-gap-x)',
        'qp-field-y': 'var(--qp-field-gap-y)',
        'qp-label': 'var(--qp-label-gap)',
        'qp-ctl': 'var(--qp-control-h)',
        'qp-ctl-sm': 'var(--qp-control-h-sm)',
        'qp-header': 'var(--qp-header-h)',
        'qp-sidebar': 'var(--qp-sidebar-w)',
        'qp-rail': 'var(--qp-sidebar-rail-w)',
      },
      borderRadius: {
        qp: 'var(--qp-radius)',
        'qp-card': 'var(--qp-radius-card)',
        'qp-pill': '999px',
      },
      fontSize: {
        'qp-body': 'var(--qp-font-body)',
        'qp-label': 'var(--qp-font-label)',
        'qp-th': 'var(--qp-font-th)',
        'qp-table': 'var(--qp-font-table)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-600px 0' },
          '100%': { backgroundPosition: '600px 0' },
        },
        'ocr-scan': {
          '0%': { top: '8%', opacity: '0.35' },
          '50%': { opacity: '1' },
          '100%': { top: '88%', opacity: '0.35' },
        },
        'ocr-dot': {
          '0%, 80%, 100%': { opacity: '0.25', transform: 'translateY(0)' },
          '40%': { opacity: '1', transform: 'translateY(-2px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s ease-in-out infinite',
        'ocr-scan': 'ocr-scan 1.35s ease-in-out infinite',
        'ocr-dot': 'ocr-dot 1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

export default config
