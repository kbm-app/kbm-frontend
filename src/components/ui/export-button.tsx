'use client'

import { useState, useRef, useEffect } from 'react'
import { FileSpreadsheet, FileText, Download, ChevronDown, Loader2, Check } from 'lucide-react'
import api from '@/lib/axios'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'

export interface ExportColumn {
  key: string
  label: string
}

interface ExportButtonProps {
  /** Jika diisi, memilih Excel/PDF membuka modal pemilih kolom (dikirim sebagai kolom[]) */
  columns?: ExportColumn[]
  excelUrl?: string
  pdfUrl?: string
  filePrefix?: string
  disabled?: boolean
  label?: string
  className?: string
}

export function ExportButton({ columns, excelUrl, pdfUrl, filePrefix, disabled, label = 'Export', className }: ExportButtonProps) {
  const [open, setOpen]       = useState(false)
  const [loading, setLoading] = useState<'excel' | 'pdf' | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  // Modal pemilih kolom: jenis export yang menunggu konfirmasi + kolom terpilih
  const [pending, setPending]       = useState<{ url: string; type: 'excel' | 'pdf' } | null>(null)
  const [checkedCols, setCheckedCols] = useState<string[]>([])

  const toggleCol = (key: string) =>
    setCheckedCols((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))

  const withColumns = (url: string, cols: string[]) => {
    if (!columns) return url
    const qs = columns.filter((c) => cols.includes(c.key)).map((c) => `kolom[]=${encodeURIComponent(c.key)}`).join('&')
    return qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url
  }

  // Dengan kolom: klik opsi → buka modal, semua kolom terpilih secara default
  const startExport = (url: string, type: 'excel' | 'pdf') => {
    setOpen(false)
    if (columns) {
      setCheckedCols(columns.map((c) => c.key))
      setPending({ url, type })
    } else {
      triggerDownload(url, type)
    }
  }

  const hasDropdown = !!(excelUrl && pdfUrl)
  const singleUrl   = excelUrl ?? pdfUrl
  const singleType  = excelUrl ? 'excel' : 'pdf'

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const triggerDownload = async (url: string, type: 'excel' | 'pdf', cols: string[] = []) => {
    setOpen(false)
    setLoading(type)
    try {
      const response = await api.get(withColumns(url, cols), { responseType: 'blob' })

      const blob = response.data as Blob
      const disposition = (response.headers['content-disposition'] as string) ?? ''
      const match = disposition.match(/filename="?([^";\n]+)"?/)
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const ext = type === 'pdf' ? 'pdf' : 'xlsx'
      const fallback = filePrefix ? `${filePrefix}-${today}.${ext}` : `export.${ext}`
      const filename = match?.[1] ?? fallback

      const link = document.createElement('a')
      link.href     = URL.createObjectURL(blob)
      link.download = filename
      link.click()
      URL.revokeObjectURL(link.href)
    } catch {
      // silent
    } finally {
      setLoading(null)
    }
  }

  if (!excelUrl && !pdfUrl) return null

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        disabled={disabled || loading !== null}
        onClick={() => {
          if (hasDropdown) {
            setOpen((v) => !v)
          } else if (singleUrl) {
            startExport(singleUrl, singleType)
          }
        }}
        className="inline-flex items-center gap-1.5 h-9 px-3 text-sm border border-border rounded-lg bg-background whitespace-nowrap hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          <Download className="size-4 text-muted-foreground" />
        )}
        <span>{label}</span>
        {hasDropdown && <ChevronDown className="size-3.5 text-muted-foreground" />}
      </button>

      {hasDropdown && open && (
        <div className="absolute right-0 mt-1 w-44 bg-popover border border-border rounded-lg shadow-lg z-50 py-1 text-sm">
          {excelUrl && (
            <button
              onClick={() => startExport(excelUrl, 'excel')}
              className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-muted/50 transition-colors text-left"
            >
              <FileSpreadsheet className="size-4 text-green-600 shrink-0" />
              Export Excel
            </button>
          )}
          {pdfUrl && (
            <button
              onClick={() => startExport(pdfUrl, 'pdf')}
              className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-muted/50 transition-colors text-left"
            >
              <FileText className="size-4 text-red-500 shrink-0" />
              Export PDF
            </button>
          )}
        </div>
      )}

      {columns && (
        <ConfirmDialog
          open={pending !== null}
          onOpenChange={(v) => { if (!v) setPending(null) }}
          icon={pending?.type === 'pdf' ? FileText : FileSpreadsheet}
          title={`Export ${pending?.type === 'pdf' ? 'PDF' : 'Excel'}`}
          description="Pilih kolom yang ingin ditampilkan."
          confirmLabel="Export"
          onConfirm={() => {
            if (!pending || checkedCols.length === 0) return
            const { url, type } = pending
            setPending(null)
            triggerDownload(url, type, checkedCols)
          }}
        >
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="text-muted-foreground">{checkedCols.length} dari {columns.length} kolom dipilih</span>
            <span className="flex gap-3">
              <button type="button" className="text-primary hover:underline" onClick={() => setCheckedCols(columns.map((c) => c.key))}>Pilih semua</button>
              <button type="button" className="text-muted-foreground hover:underline" onClick={() => setCheckedCols([])}>Kosongkan</button>
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto grid grid-cols-1 gap-0.5">
            {columns.map((c) => {
              const on = checkedCols.includes(c.key)
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggleCol(c.key)}
                  className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-left hover:bg-muted/50"
                >
                  <span className={cn('size-4 rounded border flex items-center justify-center shrink-0', on ? 'bg-primary border-primary text-primary-foreground' : 'border-border')}>
                    {on && <Check className="size-3" />}
                  </span>
                  {c.label}
                </button>
              )
            })}
          </div>
          {checkedCols.length === 0 && <p className="text-xs text-destructive mt-2">Pilih minimal satu kolom.</p>}
        </ConfirmDialog>
      )}
    </div>
  )
}
