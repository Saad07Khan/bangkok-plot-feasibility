import styles from './Logo.module.css'

export function Logo() {
  return (
    <svg
      className={styles.logo}
      data-logo
      viewBox="2 2 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.88 20 L9.07 17 M22.93 17 L28.12 20 L16 27 L3.88 20" />
      <path d="M22.93 20 V14 L19.46 12 V6 L16 4 L9.07 8 V20 L16 24 Z" />
      <path d="M16 24 V18 L22.93 14 M16 18 L12.54 16 L19.46 12 M12.54 16 V10 L19.46 6 M12.54 10 L9.07 8" />
    </svg>
  )
}
