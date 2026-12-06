import type { ButtonHTMLAttributes } from 'react'
import styles from './Button.module.css'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
}

export function Button({ variant = 'primary', type = 'button', className, ...rest }: Props) {
  return (
    <button
      {...rest}
      type={type}
      data-variant={variant}
      className={[styles.button, className].filter(Boolean).join(' ')}
    />
  )
}
