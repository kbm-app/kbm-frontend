'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  useProgressKelas,
  useUpdateProgress,
  useProgressBulk,
  useSelesaikanMateriUmum,
} from '@/hooks/useKurikulum'
import { Materi, PenyampaianMateri, ProgressMateriMurid, StatusProgress } from '@/types/kurikulum'
import { Kelas } from '@/types/kelas'
import { cn } from '@/lib/utils'
import { BULAN_DARI_INDEX_JS, BULAN_LABEL, BULAN_TAHUN_AJARAN } from '@/lib/constants/kurikulum'
import { CheckCircle, ChevronDown, Pencil } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { StatusProgressToggle } from './StatusProgressToggle'
import { useFilterState } from '@/stores/useFilterStore'

interface Props {
  kurikulumId: number
  /** Kelas pemakai kurikulum; jika lebih dari satu, progress ditampilkan per kelas */
  kelasList?: Kelas[]
  /** Kelas yang diajar user — jadi pilihan awal */
  kelasDiajarIds?: number[]
  /** Hanya lihat progres, tanpa menandai/mengubah (dipakai untuk ketua kelas) */
  readOnly?: boolean
}

export function ProgressTab({ kurikulumId, kelasList = [], kelasDiajarIds = [], readOnly = false }: Props) {
  const [subTab, setSubTab] = useFilterState<'umum' | 'individu'>(`kurikulum.${kurikulumId}.subTab`, 'umum')
  const perKelas = kelasList.length > 1
  const [pilihKelasId, setPilihKelasId] = useFilterState<number | null>(`kurikulum.${kurikulumId}.kelasId`, null)
  const kelasAwalId = kelasList.find((k) => kelasDiajarIds.includes(k.id))?.id ?? kelasList[0]?.id
  const kelasId = perKelas ? (pilihKelasId ?? kelasAwalId) : undefined
  // Default ke bulan berjalan agar pencapaian bulan ini langsung terlihat
  const [filterBulan, setFilterBulan] = useFilterState<string>(`kurikulum.${kurikulumId}.bulan`, BULAN_DARI_INDEX_JS[new Date().getMonth()])
  const [openMuridIds, setOpenMuridIds] = useState<Set<number>>(new Set())

  const [editingMetodeId, setEditingMetodeId] = useState<number | null>(null)
  const [metodeInput, setMetodeInput] = useState('')
  const [markingSelesaiId, setMarkingSelesaiId] = useState<number | null>(null)
  const [konfirmasiMateri, setKonfirmasiMateri] = useState<Materi | null>(null)

  const { data, isLoading } = useProgressKelas(kurikulumId, kelasId)
  const { mutate: updateProgress } = useUpdateProgress(kurikulumId)
  const { mutate: progressBulk } = useProgressBulk(kurikulumId)
  const [isSavingMetode, setIsSavingMetode] = useState(false)
  const { mutateAsync: selesaikanUmum } = useSelesaikanMateriUmum(kurikulumId)

  const materiList: Materi[] = subTab === 'umum'
    ? (data?.materi.umum ?? [])
    : (data?.materi.individu ?? [])

  const filteredMateri = filterBulan
    ? materiList.filter((m) => m.target_bulan === filterBulan)
    : materiList

  const muridList = data?.murid ?? []

  const getProgress = (muridId: number, materiId: number): ProgressMateriMurid | undefined =>
    data?.progress.find((p) => p.murid_id === muridId && p.materi_id === materiId)

  // --- Umum: penyampaian per kelas (target pengajar, bukan per murid) ---
  const getPenyampaian = (materiId: number): PenyampaianMateri | undefined =>
    data?.penyampaian.find((p) => p.materi_id === materiId)

  const isUmumSelesai = (materiId: number): boolean => !!getPenyampaian(materiId)

  // Mengisi metode = mencatat materi sudah disampaikan dengan cara tersebut di kelas ini
  const startEditMetode = (m: Materi) => {
    setEditingMetodeId(m.id)
    setMetodeInput(getPenyampaian(m.id)?.metode ?? '')
  }

  const saveMetode = async (m: Materi) => {
    const trimmed = metodeInput.trim()
    const sekarang = getPenyampaian(m.id)
    if (trimmed === (sekarang?.metode ?? '') || (!trimmed && !sekarang)) {
      setEditingMetodeId(null)
      return
    }
    setIsSavingMetode(true)
    try {
      await selesaikanUmum({ materiId: m.id, kelasId, metode: trimmed })
    } catch {
      toast.error('Gagal menyimpan metode')
    } finally {
      setIsSavingMetode(false)
      setEditingMetodeId(null)
    }
  }

  const namaKelasAktif = kelasList.find((k) => k.id === kelasId)?.nama

  const handleTandaiSelesai = async (materiId: number) => {
    setMarkingSelesaiId(materiId)
    try {
      await selesaikanUmum({ materiId, kelasId })
      toast.success('Materi ditandai selesai')
    } catch {
      toast.error('Gagal menandai materi')
    } finally {
      setMarkingSelesaiId(null)
      setKonfirmasiMateri(null)
    }
  }

  // --- Individu: set status langsung (buat record jika belum ada) ---
  const setStatus = (muridId: number, materi: Materi, status: StatusProgress) => {
    const p = getProgress(muridId, materi.id)
    if (p) {
      if (p.status === status) return
      updateProgress({ id: p.id, status }, {
        onError: () => toast.error('Gagal memperbarui progress'),
      })
    } else if (status !== 'belum') {
      progressBulk(
        [{ materi_id: materi.id, murid_id: muridId, status }],
        { onError: () => toast.error('Gagal menyimpan progress') }
      )
    }
  }

  const toggleMurid = (id: number) =>
    setOpenMuridIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // Pilihan bulan urut tahun ajaran; filter aktif selalu ada di pilihan walau belum ada materinya
  const bulanUnik = BULAN_TAHUN_AJARAN.filter(
    (b) => b === filterBulan || materiList.some((m) => m.target_bulan === b)
  )

  // Group materi umum by bab
  const groupedByBab = filteredMateri.reduce<Record<number, { kode: string; nama: string; items: Materi[] }>>(
    (acc, m) => {
      const babId = m.bab_kurikulum_id
      if (!acc[babId]) {
        acc[babId] = { kode: m.bab?.kode ?? '?', nama: m.bab?.nama ?? `Bab ${babId}`, items: [] }
      }
      acc[babId].items.push(m)
      return acc
    },
    {}
  )

  // Ringkasan kedua jenis materi (mengikuti filter bulan & kelas), tampil di kedua sub-tab
  const sesuaiBulan = (list: Materi[]) => filterBulan ? list.filter((m) => m.target_bulan === filterBulan) : list
  const umumBulan = sesuaiBulan(data?.materi.umum ?? [])
  const individuBulan = sesuaiBulan(data?.materi.individu ?? [])

  // Umum: materi yang sudah disampaikan di kelas (penyampaian_materi), bukan per murid
  const tersampaikan = umumBulan.filter((m) => isUmumSelesai(m.id)).length
  const persenUmum = umumBulan.length > 0 ? Math.round((tersampaikan / umumBulan.length) * 100) : null

  // Individu: rata-rata persentase penyelesaian tiap murid
  const persenMurid = (muridId: number, materi: Materi[]) =>
    materi.length > 0
      ? (materi.filter((m) => getProgress(muridId, m.id)?.status === 'selesai').length / materi.length) * 100
      : 0
  const rataIndividu = individuBulan.length > 0 && muridList.length > 0
    ? Math.round(muridList.reduce((n, murid) => n + persenMurid(murid.id, individuBulan), 0) / muridList.length)
    : null

  return (
    <div className="space-y-4">
      {/* Sub-tab + filter */}
      <div className="flex items-center gap-3 flex-wrap">
        {perKelas && (
          <select
            value={kelasId}
            onChange={(e) => { setPilihKelasId(Number(e.target.value)); setOpenMuridIds(new Set()) }}
            className="h-8 border border-border rounded-lg px-2.5 text-sm bg-background outline-none focus:border-ring transition-colors"
          >
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>
        )}

        <div className="flex rounded-lg border border-border overflow-hidden text-sm">
          {(['umum', 'individu'] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setSubTab(t); setOpenMuridIds(new Set()) }}
              className={cn(
                'px-4 py-1.5 transition-colors',
                subTab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              )}
            >
              Materi {t === 'umum' ? 'Umum' : 'Individu'}
            </button>
          ))}
        </div>

        {materiList.length > 0 && (
          <select
            value={filterBulan}
            onChange={(e) => setFilterBulan(e.target.value)}
            className="h-8 border border-border rounded-lg px-2.5 text-sm bg-background outline-none focus:border-ring transition-colors"
          >
            <option value="">Semua Bulan</option>
            {bulanUnik.map((b) => (
              <option key={b} value={b}>{BULAN_LABEL[b] ?? b}</option>
            ))}
          </select>
        )}

        <span className="text-xs text-muted-foreground ml-auto">
          {filteredMateri.length} materi
          {subTab === 'individu' && ` · ${muridList.length} murid`}
        </span>
      </div>

      {/* Ringkasan rata-rata — klik untuk pindah sub-tab */}
      {!isLoading && data && (
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <RingkasanMateri
            judul="Materi Umum"
            persen={persenUmum}
            keterangan={umumBulan.length > 0
              ? `${tersampaikan} dari ${umumBulan.length} materi sudah disampaikan`
              : 'Belum ada materi umum'}
            aktif={subTab === 'umum'}
            onClick={() => { setSubTab('umum'); setOpenMuridIds(new Set()) }}
          />
          <RingkasanMateri
            judul="Materi Individu"
            persen={rataIndividu}
            labelPersen="rata-rata"
            keterangan={individuBulan.length === 0
              ? 'Belum ada materi individu'
              : muridList.length === 0
                ? 'Belum ada murid aktif'
                : `Rata-rata penyelesaian ${muridList.length} murid · ${individuBulan.length} materi`}
            aktif={subTab === 'individu'}
            onClick={() => { setSubTab('individu'); setOpenMuridIds(new Set()) }}
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredMateri.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Belum ada materi {subTab === 'umum' ? 'umum' : 'individu'}
          {filterBulan && ` untuk bulan ${BULAN_LABEL[filterBulan] ?? filterBulan}`}.
        </div>
      ) : subTab === 'umum' ? (

        /* ── MATERI UMUM: list berbasis metode ── */
        <div className="space-y-4">
          {/* Materi list grouped by bab */}
          {Object.entries(groupedByBab).map(([babId, group]) => (
            <div key={babId} className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2.5 bg-muted/30 border-b border-border">
                <span className="text-sm font-semibold">({group.kode}) {group.nama}</span>
              </div>
              <div className="divide-y divide-border">
                {group.items.map((m) => {
                  const sudahDisampaikan = isUmumSelesai(m.id)
                  const isMarking = markingSelesaiId === m.id
                  const isEditing = editingMetodeId === m.id
                  return (
                    <div key={m.id} className="flex items-start sm:items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                      {/* Status icon — klik untuk tandai selesai jika belum */}
                      <button
                        onClick={() => !sudahDisampaikan && setKonfirmasiMateri(m)}
                        disabled={sudahDisampaikan || isMarking || readOnly}
                        title={sudahDisampaikan ? 'Sudah disampaikan' : readOnly ? 'Belum disampaikan' : 'Klik untuk tandai sudah disampaikan'}
                        className={cn(
                          'size-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-colors mt-0.5 sm:mt-0',
                          sudahDisampaikan
                            ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400 cursor-default'
                            : readOnly
                              ? 'bg-muted text-muted-foreground cursor-default'
                              : 'bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary cursor-pointer'
                        )}
                      >
                        {isMarking ? '…' : sudahDisampaikan ? '✓' : '—'}
                      </button>

                      {/* Materi info + metode — metode turun ke bawah di mobile */}
                      <div className="flex-1 min-w-0 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{m.judul}</span>
                          {m.target_bulan && (
                            <span className="text-[10px] border border-border rounded-full px-1.5 py-0.5 text-muted-foreground">
                              {BULAN_LABEL[m.target_bulan] ?? m.target_bulan}
                            </span>
                          )}
                        </div>
                        {m.sub_bab && (
                          <p className="text-xs text-muted-foreground mt-0.5">{m.sub_bab}</p>
                        )}
                      </div>

                      {/* Metode inline edit */}
                      <div className="w-full -ml-2 sm:ml-0 sm:w-40 sm:shrink-0">
                        {readOnly ? (
                          getPenyampaian(m.id)?.metode && (
                            <span className="block px-2 text-xs truncate">{getPenyampaian(m.id)?.metode}</span>
                          )
                        ) : isEditing ? (
                          <input
                            autoFocus
                            value={metodeInput}
                            onChange={(e) => setMetodeInput(e.target.value)}
                            onBlur={() => saveMetode(m)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveMetode(m)
                              if (e.key === 'Escape') setEditingMetodeId(null)
                            }}
                            disabled={isSavingMetode}
                            placeholder="Isi metode..."
                            className="w-full h-7 border border-ring rounded-md px-2 text-xs bg-background outline-none disabled:opacity-50"
                          />
                        ) : (
                          <button
                            onClick={() => startEditMetode(m)}
                            className={cn(
                              'group/metode flex items-center gap-1.5 h-7 px-2 rounded-md text-xs w-full text-left hover:bg-muted transition-colors',
                              sudahDisampaikan ? 'text-foreground' : 'text-muted-foreground italic'
                            )}
                          >
                            <span className="flex-1 truncate">
                              {getPenyampaian(m.id)?.metode || 'Isi metode...'}
                            </span>
                            <Pencil className="size-3 opacity-0 group-hover/metode:opacity-60 transition-opacity shrink-0" />
                          </button>
                        )}
                      </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {!readOnly && <p className="text-xs text-muted-foreground">
            Klik ikon <span className="font-medium">—</span> untuk menandai materi selesai disampaikan ke seluruh murid.
            Isi kolom <span className="font-medium">metode</span> sebagai catatan cara penyampaian (opsional, contoh: Ceramah, Diskusi).
          </p>}
        </div>

      ) : muridList.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Belum ada murid aktif di kelas ini.
        </div>
      ) : (

        /* ── MATERI INDIVIDU: accordion per murid, isi mengikuti filter bulan ── */
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {muridList.filter((murid) => filteredMateri.every((m) => getProgress(murid.id, m.id)?.status === 'selesai')).length}
              {' '}dari {muridList.length} murid menyelesaikan semua materi
              {filterBulan ? ` bulan ${BULAN_LABEL[filterBulan] ?? filterBulan}` : ''}
            </span>
            <button
              onClick={() => setOpenMuridIds(
                openMuridIds.size === muridList.length ? new Set() : new Set(muridList.map((m) => m.id))
              )}
              className="text-primary hover:underline shrink-0 ml-2"
            >
              {openMuridIds.size === muridList.length ? 'Tutup semua' : 'Buka semua'}
            </button>
          </div>

          <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
            {muridList.map((murid) => {
              const selesai = filteredMateri.filter((m) => getProgress(murid.id, m.id)?.status === 'selesai').length
              const sedang = filteredMateri.filter((m) => getProgress(murid.id, m.id)?.status === 'sedang').length
              const persen = Math.round(persenMurid(murid.id, filteredMateri))
              const isOpen = openMuridIds.has(murid.id)

              return (
                <div key={murid.id}>
                  <button
                    onClick={() => toggleMurid(murid.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', !isOpen && '-rotate-90')} />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{murid.nama}</span>
                        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                          {selesai}/{filteredMateri.length}
                          <span className="font-medium text-foreground"> · {persen}%</span>
                          {sedang > 0 && <span className="text-yellow-600"> · {sedang} sedang</span>}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn('h-full rounded-full transition-all', persen === 100 ? 'bg-green-500' : 'bg-primary')}
                          style={{ width: `${persen}%` }}
                        />
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <ul className="border-t border-border bg-muted/10 divide-y divide-border">
                      {filteredMateri.map((m) => {
                        const status: StatusProgress = getProgress(murid.id, m.id)?.status ?? 'belum'
                        return (
                          <li key={m.id} className="flex flex-col gap-2 px-4 py-3 pl-11 sm:flex-row sm:items-center sm:gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm">{m.judul}</p>
                              <p className="text-xs text-muted-foreground">
                                ({m.bab?.kode ?? '?'}) {m.bab?.nama}
                                {m.sub_bab && ` · ${m.sub_bab}`}
                                {!filterBulan && m.target_bulan && ` · ${BULAN_LABEL[m.target_bulan]}`}
                              </p>
                            </div>
                            <StatusProgressToggle
                              value={status}
                              onChange={(st) => setStatus(murid.id, m, st)}
                              readOnly={readOnly}
                              className="self-start sm:self-center"
                            />
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!konfirmasiMateri}
        onOpenChange={(open) => { if (!open) setKonfirmasiMateri(null) }}
        title="Tandai materi selesai disampaikan?"
        description={`"${konfirmasiMateri?.judul}" akan dicatat sudah disampaikan${namaKelasAktif ? ` di ${namaKelasAktif}` : ''}.`}
        icon={CheckCircle}
        confirmLabel="Tandai Selesai"
        confirmLoadingLabel="Menyimpan..."
        onConfirm={() => konfirmasiMateri && handleTandaiSelesai(konfirmasiMateri.id)}
        isLoading={markingSelesaiId !== null}
      />
    </div>
  )
}

function RingkasanMateri({
  judul,
  persen,
  labelPersen,
  keterangan,
  aktif,
  onClick,
}: {
  judul: string
  persen: number | null
  labelPersen?: string
  keterangan: string
  aktif: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={cn(
        'text-left rounded-xl border bg-card p-3 sm:p-4 space-y-2 transition-colors',
        aktif ? 'border-primary/60 ring-1 ring-primary/20' : 'border-border hover:border-primary/40'
      )}
    >
      <div>
        <p className="text-xs sm:text-sm font-medium">{judul}</p>
        <p className="flex items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold tabular-nums">{persen === null ? '–' : `${persen}%`}</span>
          {labelPersen && persen !== null && <span className="text-[11px] text-muted-foreground">{labelPersen}</span>}
        </p>
      </div>
      <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-500', persen === 100 ? 'bg-green-500' : 'bg-primary')}
          style={{ width: `${persen ?? 0}%` }}
        />
      </div>
      <p className="text-[11px] sm:text-xs text-muted-foreground leading-snug">{keterangan}</p>
    </button>
  )
}
