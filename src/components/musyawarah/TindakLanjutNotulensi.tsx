'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { ClipboardCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Field, formSelectClass } from '@/components/ui/field'
import { NotulensiMusyawarah, KategoriNotulensi, StatusTindakLanjut } from '@/types/musyawarah'
import { useUpdateTindakLanjutNotulensi } from '@/hooks/useMusyawarah'
import { cn } from '@/lib/utils'

const KATEGORI_LABEL: Record<KategoriNotulensi, string> = {
  usulan:    'Usulan',
  keputusan: 'Keputusan',
  problem:   'Problem',
  lainnya:   'Lainnya',
}

const KATEGORI_COLOR: Record<KategoriNotulensi, string> = {
  usulan:    'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  keputusan: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  problem:   'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  lainnya:   'bg-muted text-muted-foreground',
}

const STATUS_LABEL: Record<StatusTindakLanjut, string> = {
  open:    'Open (belum selesai)',
  selesai: 'Selesai',
  ditunda: 'Ditunda',
}

interface ItemProps {
  musyawarahId: number
  item: NotulensiMusyawarah
  isSelesai: boolean
}

function TindakLanjutItem({ musyawarahId, item, isSelesai }: ItemProps) {
  const [tindakLanjut, setTindakLanjut] = useState(item.tindak_lanjut ?? '')
  const [status, setStatus]             = useState<StatusTindakLanjut>(item.status_tindak_lanjut)
  const { mutate, isPending }           = useUpdateTindakLanjutNotulensi(musyawarahId)

  const isDirty = tindakLanjut !== (item.tindak_lanjut ?? '') || status !== item.status_tindak_lanjut

  const handleSave = () => {
    mutate(
      { notulensiId: item.id, tindak_lanjut: tindakLanjut.trim() || null, status_tindak_lanjut: status },
      {
        onSuccess: () => toast.success('Tindak lanjut disimpan'),
        onError:   () => toast.error('Gagal menyimpan tindak lanjut'),
      }
    )
  }

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-3">
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', KATEGORI_COLOR[item.kategori])}>
            {KATEGORI_LABEL[item.kategori]}
          </span>
          {item.penanggung_jawab && (
            <span className="text-xs text-muted-foreground">PJ: {item.penanggung_jawab}</span>
          )}
        </div>
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{item.isi}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <Field label="Tindak lanjut">
          <Textarea
            value={tindakLanjut}
            onChange={(e) => setTindakLanjut(e.target.value)}
            placeholder="Apa yang sudah/akan dilakukan untuk poin ini..."
            className="min-h-20 resize-none"
            disabled={isSelesai}
          />
        </Field>
        <Field label="Status">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusTindakLanjut)}
            className={cn(formSelectClass, 'w-full')}
            disabled={isSelesai}
          >
            {(Object.keys(STATUS_LABEL) as StatusTindakLanjut[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </Field>
      </div>

      {!isSelesai && (
        <div className="flex justify-end">
          <Button size="sm" onClick={handleSave} disabled={!isDirty || isPending}>
            {isPending ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
          </Button>
        </div>
      )}
    </div>
  )
}

interface Props {
  musyawarahId: number
  items: NotulensiMusyawarah[]
  isSelesai: boolean
}

export function TindakLanjutNotulensi({ musyawarahId, items, isSelesai }: Props) {
  if (items.length === 0) return null

  const jumlahOpen = items.filter((n) => n.status_tindak_lanjut === 'open').length

  return (
    <div className="pt-2">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Tindak Lanjut Notulensi Bulan Lalu
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="flex items-center gap-2 mb-3 text-sm text-amber-700 dark:text-amber-400">
        <ClipboardCheck className="size-4 shrink-0" />
        {jumlahOpen > 0
          ? `${jumlahOpen} dari ${items.length} poin bulan lalu masih open dan perlu ditindaklanjuti`
          : `Semua ${items.length} poin bulan lalu sudah ditindaklanjuti`}
      </div>

      <div className="space-y-2">
        {items.map((n) => (
          // key memuat updated_at agar isian ter-reset ke data server setelah disimpan
          <TindakLanjutItem key={`${n.id}-${n.updated_at}`} musyawarahId={musyawarahId} item={n} isSelesai={isSelesai} />
        ))}
      </div>
    </div>
  )
}
