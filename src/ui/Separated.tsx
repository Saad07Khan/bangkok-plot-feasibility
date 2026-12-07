import { Fragment } from 'react'
import styles from './Separated.module.css'

export function Separated({ parts }: { parts: readonly string[] }) {
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={`${index}:${part}`}>
          {index > 0 && (
            <span className={styles.separator} data-separator="">
              |
            </span>
          )}
          <span>{part}</span>
        </Fragment>
      ))}
    </>
  )
}
