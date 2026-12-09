'use client'

import React, { ReactNode } from 'react'
import Link from 'next/link'
import { Tooltip } from './Tooltip'

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement | HTMLAnchorElement> {
  icon: ReactNode
  tooltip: string
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
  position?: 'top' | 'bottom' | 'left' | 'right'
  href?: string
}

export function IconButton({
  icon,
  tooltip,
  variant = 'ghost',
  size = 'sm',
  position = 'top',
  className = '',
  disabled,
  ...props
}: IconButtonProps) {
  let variantClasses = ''
  
  if (variant === 'primary') {
    variantClasses = 'bg-[var(--qp-success-bg)] text-[var(--qp-success)] border border-[var(--qp-success-border)] hover:brightness-95'
  } else if (variant === 'danger') {
    variantClasses = 'bg-[var(--qp-danger-bg)] text-[var(--qp-danger)] border border-[var(--qp-danger-border)] hover:brightness-95'
  } else if (variant === 'secondary') {
    variantClasses = 'bg-qp-card text-qp-ink-2 border border-qp-border hover:bg-qp-muted'
  } else if (variant === 'ghost') {
    variantClasses = 'bg-transparent text-qp-subtle hover:text-qp-ink hover:bg-qp-muted border border-transparent'
  }

  const sizeClasses = size === 'md' ? 'h-qp-ctl w-qp-ctl' : 'h-qp-ctl-sm w-qp-ctl-sm'
  const baseClasses = `flex ${sizeClasses} shrink-0 items-center justify-center rounded-qp transition-colors [&_svg]:h-[15px] [&_svg]:w-[15px]`
  const disabledClasses = disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''

  const finalClassName = `${baseClasses} ${variantClasses} ${disabledClasses} ${className}`

  if (props.href) {
    return (
      <Tooltip content={tooltip} position={position}>
        <Link href={props.href} className={finalClassName} aria-label={tooltip}>
          {icon}
        </Link>
      </Tooltip>
    )
  }

  return (
    <Tooltip content={tooltip} position={position}>
      <button
        type="button"
        className={finalClassName}
        disabled={disabled}
        aria-label={tooltip}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {icon}
      </button>
    </Tooltip>
  )
}
