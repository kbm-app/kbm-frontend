'use client'

import { useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { useMuridList, useCreateMurid, useUpdateMurid, useDeleteMurid, useMuridDetail, useMuridDeleteImpact, cekDampakTanggalMasuk, DampakTanggalMasuk } from '@/hooks/useMurid'
import { useKelasList } from '@/hooks/useKelas'
import { Murid, MuridStatus } from '@/types/murid'
import MuridForm from '@/components/murid/MuridForm'
import { MuridDetail } from '@/components/murid/MuridDetail'
import { getMuridColumns, STATUS_LABEL, STATUS_CLASS } from '@/components/murid/muridColumns'
import { DeleteDialog } from '@/components/ui/delete-dialog'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Pagination } from '@/components/ui/pagination'
import { ExportButton, ExportColumn } from '@/components/ui/export-button'
import { ImportButton } from '@/components/ui/import-button'
import { MultiSelect } from '@/components/ui/multi-select'
import { Tab, Mode } from '@/types/common'
import { getMuridFotoUrl, toFormData } from '@/lib/murid-utils'
import { cn, formatDate } from '@/lib/utils'
import { toast } from 'sonner'
import { MuridFormData } from '@/lib/schemas/murid'
import { Calendar, CalendarX, MapPin } from 'lucide-react'
import { useIsSuperAdmin } from '@/hooks/useAuth'

const EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'nama', label: 'Nama' },
  { key: 'tempat_lahir', label: 'Tempat Lahir' },
  { key: 'jenis_kelamin', label: 'Jenis Kelamin' },
  { key: 'tanggal_lahir', label: 'Tanggal Lahir' },
  { key: 'tanggal_masuk', label: 'Tanggal Masuk' },
  { key: 'kelas', label: 'Kelas' },
  { key: 'status', label: 'Status' },
  { key: 'nama_wali', label: 'Nama Wali' },
  { key: 'hp_wali', label: 'No. HP Wali' },
  { key: 'pekerjaan_wali', label: 'Pekerjaan Wali' },
  { key: 'alamat', label: 'Alamat' },
]

export default function MuridPage() {
  const isSuperAdmin = useIsSuperAdmin()
  const [tab, setTab] = useState<Tab>('daftar')
  const [mode, setMode] = useState<Mode>('tambah')
  const [selected, setSelected] = useState<Murid | null>(null)
  const [editDariDetail, setEditDariDetail] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Murid | null>(null)
  // Konfirmasi saat tanggal bergabung diubah & ada absensi sebelum tanggal itu
  const [konfirmasiTanggal, setKonfirmasiTanggal] = useState<{ data: MuridFormData; dampak: DampakTanggalMasuk } | null>(null)
  const [isCekDampak, setIsCekDampak] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<MuridStatus | ''>('')
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P' | ''>('')
  const [kelasIds, setKelasIds] = useState<number[]>([])
  const [usiaMin, setUsiaMin] = useState('')
  const [usiaMax, setUsiaMax] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useMuridList({
    search,
    status: status || undefined,
    jenis_kelamin: jenisKelamin || undefined,
    kelas_id: kelasIds.length ? kelasIds : undefined,
    usia_min: usiaMin ? Number(usiaMin) : undefined,
    usia_max: usiaMax ? Number(usiaMax) : undefined,
    page,
  })
  const { data: kelasData } = useKelasList({ is_aktif: true })
  const { mutate: createMurid, isPending: isCreating } = useCreateMurid()
  const { mutate: updateMurid, isPending: isUpdating } = useUpdateMurid(selected?.id ?? 0)
  const { mutate: deleteMurid, isPending: isDeleting } = useDeleteMurid()
  const { data: muridDetail, isLoading: isLoadingDetail } = useMuridDetail(
    selected?.id ?? 0,
    { enabled: tab === 'form' && (mode === 'detail' || mode === 'edit') }
  )
  const { data: deleteImpact, isLoading: isLoadingImpact } = useMuridDeleteImpact(
    deleteTarget?.id ?? 0,
    { enabled: deleteTarget !== null }
  )

  const buildExportParams = () => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (status) params.set('status', status)
    if (jenisKelamin) params.set('jenis_kelamin', jenisKelamin)
    kelasIds.forEach((id) => params.append('kelas_id[]', String(id)))
    if (usiaMin) params.set('usia_min', usiaMin)
    if (usiaMax) params.set('usia_max', usiaMax)
    return params.toString()
  }

  const openCreate = () => { setMode('tambah'); setSelected(null); setTab('form') }
  const openEdit = (m: Murid) => { setEditDariDetail(tab === 'form' && mode === 'detail'); setMode('edit'); setSelected(m); setTab('form') }
  const openDetail = (m: Murid) => { setMode('detail'); setSelected(m); setTab('form') }
  const goBack = () => { setTab('daftar'); setSelected(null) }
  // Batal atau simpan: kembali ke tempat form edit dibuka (detail atau daftar)
  const selesaiEdit = (terbaru?: Murid) => {
    if (!editDariDetail || !selected) return goBack()
    setSelected({ ...selected, ...terbaru })
    setMode('detail')
  }

  const tabLabel = tab === 'form'
    ? mode === 'tambah' ? 'Tambah Murid'
      : mode === 'edit' ? 'Edit Murid'
      : 'Detail Murid'
    : null

  const handleCreate = (formData: MuridFormData) => {
    createMurid(toFormData(formData), {
      onSuccess: () => { toast.success('Murid berhasil ditambahkan'); goBack(); setPage(1) },
      onError: () => toast.error('Gagal menambahkan murid, coba lagi'),
    })
  }

  const simpanUpdate = (formData: MuridFormData, hapusAbsensi = false) => {
    const fd = toFormData(formData, 'PUT')
    if (hapusAbsensi) fd.append('hapus_absensi_sebelum_masuk', '1')
    updateMurid(fd, {
      onSuccess: (res) => { toast.success('Murid berhasil diperbarui'); setKonfirmasiTanggal(null); selesaiEdit(res.data.murid) },
      onError: () => toast.error('Gagal memperbarui murid, coba lagi'),
    })
  }

  const handleUpdate = async (formData: MuridFormData) => {
    const lama = selected?.tanggal_masuk?.split('T')[0] ?? ''
    const baru = formData.tanggal_masuk ?? ''
    if (selected && baru && baru !== lama) {
      setIsCekDampak(true)
      try {
        const dampak = await cekDampakTanggalMasuk(selected.id, baru)
        if (dampak.jumlah > 0) {
          setKonfirmasiTanggal({ data: formData, dampak })
          return
        }
      } catch {
        toast.error('Gagal memeriksa absensi murid, coba lagi')
        return
      } finally {
        setIsCekDampak(false)
      }
    }
    simpanUpdate(formData)
  }

  const handleDelete = (m: Murid) => setDeleteTarget(m)

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteMurid(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Murid berhasil dihapus')
        setDeleteTarget(null)
        if (tab === 'form') goBack()
      },
      onError: () => {
        toast.error('Gagal menghapus murid')
        setDeleteTarget(null)
      },
    })
  }

  const columns = getMuridColumns({
    onDetail: openDetail,
    onEdit: openEdit,
    onDelete: handleDelete,
    canManage: isSuperAdmin,
  })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Murid</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Kelola data murid dan wali murid
        </p>
      </div>

      <div className="flex border-b border-border overflow-x-auto">
        <button
          onClick={goBack}
          className={cn(
            'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0',
            tab === 'daftar'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Daftar Murid
        </button>
        {(isSuperAdmin || tab === 'form') && (
          <button
            onClick={isSuperAdmin ? openCreate : undefined}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0',
              tab === 'form'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tabLabel ?? 'Tambah Murid'}
          </button>
        )}
      </div>

      {tab === 'daftar' && (
        <div className="space-y-4">
          {/* Filter bar */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Cari nama murid..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="h-9 border border-border rounded-lg px-3 text-sm bg-background flex-1 min-w-40 outline-none focus:border-ring transition-colors"
              />
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value as MuridStatus | ''); setPage(1) }}
                className="h-9 border border-border rounded-lg px-3 text-sm bg-background outline-none focus:border-ring transition-colors"
              >
                <option value="">Semua status</option>
                {(Object.entries(STATUS_LABEL) as [MuridStatus, string][]).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <select
                value={jenisKelamin}
                onChange={(e) => { setJenisKelamin(e.target.value as 'L' | 'P' | ''); setPage(1) }}
                className="h-9 border border-border rounded-lg px-3 text-sm bg-background outline-none focus:border-ring transition-colors"
              >
                <option value="">Semua jenis kelamin</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
              <MultiSelect
                options={(kelasData?.data ?? []).map((k) => ({ value: k.id, label: k.nama }))}
                selected={kelasIds}
                onChange={(values) => { setKelasIds(values); setPage(1) }}
                placeholder="Semua kelas"
                allLabel="Semua kelas"
                className="w-full sm:w-auto"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  placeholder="Usia min"
                  value={usiaMin}
                  onChange={(e) => { setUsiaMin(e.target.value); setPage(1) }}
                  className="h-9 w-24 border border-border rounded-lg px-3 text-sm bg-background outline-none focus:border-ring transition-colors"
                />
                <span className="text-sm text-muted-foreground">–</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Usia maks"
                  value={usiaMax}
                  onChange={(e) => { setUsiaMax(e.target.value); setPage(1) }}
                  className="h-9 w-24 border border-border rounded-lg px-3 text-sm bg-background outline-none focus:border-ring transition-colors"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {data?.total ?? 0} murid
                {!!data?.total && (
                  <span className="text-muted-foreground/70">
                    {' '}· {data.jenis_kelamin_summary.laki_laki} laki-laki · {data.jenis_kelamin_summary.perempuan} perempuan
                  </span>
                )}
              </span>
              <div className="ml-auto flex items-center gap-2">
                {isSuperAdmin && (
                  <ImportButton
                    templateUrl="/api/export/murid/template"
                    uploadUrl="/api/import/murid"
                    label="Import"
                    onSuccess={() => { setPage(1) }}
                  />
                )}
                <ExportButton
                  columns={EXPORT_COLUMNS}
                  excelUrl={`/api/export/murid?${buildExportParams()}`}
                  pdfUrl={`/api/export/murid/pdf?${buildExportParams()}`}
                  filePrefix="data-murid"
                />
              </div>
            </div>
          </div>

          {/* Desktop — Tabel */}
          <div className="hidden lg:block">
            <DataTable columns={columns} data={data?.data ?? []} isLoading={isLoading} />
          </div>

          {/* Mobile/Tablet — Card Grid */}
          <div className="lg:hidden">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-32 rounded-xl border border-border bg-muted/30 animate-pulse" />
                ))}
              </div>
            ) : !data?.data.length ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Belum ada murid.{' '}
                {isSuperAdmin && (
                  <button onClick={openCreate} className="text-primary hover:underline">
                    Tambah murid pertama
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {data.data.map((m) => {
                  const kelasNama = m.kelas_aktif?.[0]?.kelas?.nama
                  return (
                    <button
                      key={m.id}
                      onClick={() => openDetail(m)}
                      className="text-left rounded-xl border border-border bg-card p-4 hover:border-primary/50 hover:shadow-sm transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.foto_url ? (
                            <img src={m.foto_url} alt={m.nama} className="size-8 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="size-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold shrink-0">
                              {m.nama[0]?.toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{m.nama}</p>
                            {kelasNama && <p className="text-xs text-muted-foreground">{kelasNama}</p>}
                          </div>
                        </div>
                        <span className={cn('shrink-0 text-xs font-medium px-2 py-0.5 rounded-full', STATUS_CLASS[m.status])}>
                          {STATUS_LABEL[m.status]}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5 text-xs text-muted-foreground pt-1 border-t border-border">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="size-3.5 shrink-0" />
                          {m.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · {formatDate(m.tanggal_lahir)}
                        </span>
                        {m.alamat && (
                          <span className="flex items-center gap-1.5">
                            <MapPin className="size-3.5 shrink-0" />
                            <span className="truncate">{m.alamat}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <Pagination page={page} lastPage={data?.last_page ?? 1} onPageChange={setPage} />
        </div>
      )}

      {tab === 'form' && mode === 'tambah' && (
        <MuridForm onSubmit={handleCreate} isLoading={isCreating} onCancel={goBack} />
      )}

      {tab === 'form' && mode === 'edit' && selected && (
        isLoadingDetail ? (
          <div className="flex items-center justify-center py-12">
            <div className="size-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <MuridForm
            fotoUrl={getMuridFotoUrl(muridDetail) ?? getMuridFotoUrl(selected)}
            defaultValues={{
              nama: selected.nama,
              tempat_lahir: selected.tempat_lahir ?? '',
              jenis_kelamin: selected.jenis_kelamin,
              tanggal_lahir: selected.tanggal_lahir.split('T')[0],
              alamat: selected.alamat ?? '',
              tanggal_masuk: selected.tanggal_masuk?.split('T')[0] ?? '',
              status: selected.status,
              wali: muridDetail?.wali_murid?.map((w) => ({
                nama: w.nama,
                hubungan: w.hubungan,
                phones: w.phones,
                pekerjaan: w.pekerjaan ?? '',
                is_primary: w.is_primary,
              })) ?? [],
            }}
            onSubmit={handleUpdate}
            isLoading={isUpdating || isCekDampak}
            onCancel={() => selesaiEdit()}
          />
        )
      )}

      {tab === 'form' && mode === 'detail' && selected && (
        <MuridDetail
          selected={selected}
          muridDetail={muridDetail}
          isLoadingDetail={isLoadingDetail}
          onEdit={openEdit}
          onDelete={handleDelete}
          canManage={isSuperAdmin}
        />
      )}

      <ConfirmDialog
        open={konfirmasiTanggal !== null}
        onOpenChange={(open) => { if (!open) setKonfirmasiTanggal(null) }}
        icon={CalendarX}
        variant="destructive"
        title="Absensi sebelum tanggal bergabung akan dihapus"
        description={konfirmasiTanggal
          ? `Tanggal bergabung ${selected?.nama ?? 'murid'} diubah menjadi ${formatDate(konfirmasiTanggal.data.tanggal_masuk)}. Absensi sebelum tanggal itu dianggap tidak berlaku.`
          : undefined}
        confirmLabel="Hapus absensi & simpan"
        confirmLoadingLabel="Menyimpan..."
        isLoading={isUpdating}
        onConfirm={() => konfirmasiTanggal && simpanUpdate(konfirmasiTanggal.data, true)}
      >
        {konfirmasiTanggal && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-muted-foreground space-y-1">
            <p>
              <span className="font-medium text-foreground">{konfirmasiTanggal.dampak.jumlah} absensi</span>{' '}
              dari {formatDate(konfirmasiTanggal.dampak.dari)} s/d {formatDate(konfirmasiTanggal.dampak.sampai)}
              {konfirmasiTanggal.dampak.kelas.length > 0 && ` (${konfirmasiTanggal.dampak.kelas.join(', ')})`}
            </p>
            <p>
              {Object.entries(konfirmasiTanggal.dampak.per_status)
                .map(([status, n]) => `${n} ${status}`)
                .join(', ')}
            </p>
          </div>
        )}
      </ConfirmDialog>

      <DeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={`Hapus murid "${deleteTarget?.nama}"?`}
        description="Murid akan disembunyikan dan dikeluarkan dari kelas. Riwayat absensi, progress, kas, dan data wali tetap tersimpan."
        onConfirm={confirmDelete}
        isLoading={isDeleting}
      >
        {isLoadingImpact ? (
          <p className="text-xs text-muted-foreground text-center">Memeriksa data terkait...</p>
        ) : deleteImpact && (
          deleteImpact.kelas_aktif.length > 0 ||
          deleteImpact.riwayat_kelas > 0 ||
          deleteImpact.wali_murid > 0 ||
          deleteImpact.absensi > 0 ||
          deleteImpact.progress_materi > 0 ||
          deleteImpact.transaksi_kas > 0
        ) && (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
            {deleteImpact.kelas_aktif.length > 0 && (
              <p>
                <span className="font-medium text-foreground">Dikeluarkan dari kelas aktif:</span>{' '}
                {deleteImpact.kelas_aktif.join(', ')}
              </p>
            )}
            <p className="font-medium text-foreground">Tetap tersimpan:</p>
            <ul className="list-disc list-inside space-y-0.5">
              {deleteImpact.riwayat_kelas > 0 && <li>{deleteImpact.riwayat_kelas} riwayat kelas</li>}
              {deleteImpact.wali_murid > 0 && <li>{deleteImpact.wali_murid} data wali murid</li>}
              {deleteImpact.absensi > 0 && <li>{deleteImpact.absensi} riwayat absensi</li>}
              {deleteImpact.progress_materi > 0 && <li>{deleteImpact.progress_materi} progress materi</li>}
              {deleteImpact.transaksi_kas > 0 && <li>{deleteImpact.transaksi_kas} transaksi kas</li>}
            </ul>
          </div>
        )}
      </DeleteDialog>
    </div>
  )
}
