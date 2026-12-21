import type { CSSProperties } from 'react'
import { cx } from '@/lib/cx'
import styles from './Logo.module.css'

export interface LogoProps {
  /** `mark` renders only the icon. */
  variant?: 'full' | 'mark'
  height?: number
  className?: string
  title?: string
}

/** Marathi Patrika Studio emblem: royal sindoor-maroon badge with temple gold kalash-lotus mark. */
export function Logo({ variant = 'full', height = 28, className, title = 'मराठी पत्रिका स्टुडिओ' }: LogoProps) {
  return (
    <span
      className={cx(styles.logo, className)}
      style={{ '--logo-h': `${height}px` } as CSSProperties}
      role="img"
      aria-label={title}
    >
      <svg
        className={styles.mark}
        viewBox="0 0 40 40"
        width={height}
        height={height}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mpsBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9E1522" />
            <stop offset="100%" stopColor="#52060E" />
          </linearGradient>
          <linearGradient id="mpsGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="50%" stopColor="#E5B03B" />
            <stop offset="100%" stopColor="#B87A14" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#mpsBg)" stroke="url(#mpsGold)" strokeWidth="2" />
        {/* Stylized Devotional Kalash & Flame */}
        <path d="M20 8 C22.5 11.5 23.5 14 20 16.5 C16.5 14 17.5 11.5 20 8 Z" fill="#FFE484" />
        <path d="M13 19 C15.5 16.5 24.5 16.5 27 19 L25 22 L15 22 Z" fill="url(#mpsGold)" />
        <ellipse cx="20" cy="26.5" rx="7.5" ry="5.5" fill="url(#mpsGold)" />
        <rect x="15.5" y="31.5" width="9" height="2.4" rx="1.2" fill="#FFE484" />
      </svg>
      {variant === 'full' ? (
        <span className={styles.word} aria-hidden="true">
          मराठी स्टुडिओ
        </span>
      ) : null}
    </span>
  )
}
