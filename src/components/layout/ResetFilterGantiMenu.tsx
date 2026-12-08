'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { resetFilter } from '@/stores/useFilterStore'

/** Menu = segmen pertama URL, jadi `/kurikulum` dan `/kurikulum/12` satu menu. */
export default function ResetFilterGantiMenu() {
  const menu = usePathname().split('/')[1]

  useEffect(() => {
    resetFilter(menu)
  }, [menu])

  return null
}
