import type { ReactNode } from 'react'

type SheetListRowProps = {
  children: ReactNode
  className?: string
  as?: 'div' | 'li'
}

/** Строка навыка / атаки / заклинания на листе v2 (без page-level размеров кнопок). */
export function SheetListRow({ children, className = '', as: Tag = 'div' }: SheetListRowProps) {
  return <Tag className={`ui-sheet-row ${className}`.trim()}>{children}</Tag>
}