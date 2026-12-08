'use client'

import { useCallback, useState } from 'react'
import { create } from 'zustand'

/**
 * Filter yang harus bertahan selama pengguna masih di menu yang sama (pindah tab atau
 * sub-halaman). Hanya di memori. Key diawali nama menu, mis. `kas.bulan`.
 */
const useFilterStore = create<{ nilai: Record<string, unknown> }>(() => ({ nilai: {} }))

export function simpanFilter(key: string, value: unknown) {
  useFilterStore.setState((s) => ({ nilai: { ...s.nilai, [key]: value } }))
}

/** Buang filter milik menu lain. Tanpa argumen: buang semuanya (ganti akun). */
export function resetFilter(menuAktif?: string) {
  useFilterStore.setState((s) => ({
    nilai: Object.fromEntries(
      Object.entries(s.nilai).filter(([key]) => menuAktif && key.startsWith(`${menuAktif}.`))
    ),
  }))
}

/** Sama seperti useState, tapi nilainya tetap ada saat komponen dibuka lagi. */
export function useFilterState<T>(key: string, awal: T | (() => T)) {
  const [nilaiAwal] = useState(awal)
  // `in`, bukan `??`: undefined adalah pilihan sah (mis. "Semua kelas")
  const nilai = useFilterStore((s) => (key in s.nilai ? (s.nilai[key] as T) : nilaiAwal))

  const setNilai = useCallback(
    (baru: T | ((lama: T) => T)) => {
      const tersimpan = useFilterStore.getState().nilai
      const lama = key in tersimpan ? (tersimpan[key] as T) : nilaiAwal
      simpanFilter(key, typeof baru === 'function' ? (baru as (lama: T) => T)(lama) : baru)
    },
    [key, nilaiAwal]
  )

  return [nilai, setNilai] as const
}
