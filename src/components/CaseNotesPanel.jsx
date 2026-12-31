import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Plus,
  Camera,
  Upload,
  CheckCircle2,
  Clock,
  Receipt,
  Lock,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  X,
  Phone,
  Image as ImageIcon,
  Banknote,
  ShieldAlert,
} from 'lucide-react';
import api, {
  buildCacheKey,
  cachedGet,
  formatDateTimeVN,
  formatVND,
  getCachedEntry,
  resolveMediaUrl,
  todayVN,
} from '../api/client';
import CameraCaptureModal from './CameraCaptureModal';
import LuxurySelect from './LuxurySelect';
import LuxuryLoader from './LuxuryLoader';
import ConfirmModal from './ConfirmModal';

function shiftDateYMD(ymd, delta) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Đọc file ảnh từ thiết bị & nén gọn <= 1280px JPEG */
function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File không phải là ảnh hợp lệ'));
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const EMPTY_FORM = {
  customerName: '',
  customerPhone: '',
  content: '',
  status: 'PENDING',
  isCollected: false,
  collectedAmount: '',
  proofPhotos: [],
  billPhoto: null,
};

export default function CaseNotesPanel({
  isManager = false,
  employees = [],
  openSession = null,
  onGoCheckIn,
  onPreviewPhoto,
}) {
  const today = todayVN();
  const [selectedDate, setSelectedDate] = useState(today);
  const [allDates, setAllDates] = useState(false);
  const [filterTab, setFilterTab] = useState('ALL'); // ALL | PENDING | APPROVED | COLLECTED
  const [filterEmpId, setFilterEmpId] = useState('');

  const [notes, setNotes] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pendingCount: 0,
    approvedCount: 0,
    collectedCount: 0,
    totalCollectedAmount: 0,
  });
  const [canNoteServer, setCanNoteServer] = useState(isManager ? true : Boolean(openSession));
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Modal tạo / cập nhật note
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [cameraTarget, setCameraTarget] = useState(null); // 'proof' | 'bill' | null
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canModify = isManager || (Boolean(openSession) && canNoteServer);

  const loadNotes = useCallback(
    async (force = false) => {
      const params = {};
      if (!allDates && selectedDate) params.date = selectedDate;
      if (filterTab === 'PENDING') params.status = 'PENDING';
      else if (filterTab === 'APPROVED') params.status = 'APPROVED';
      else if (filterTab === 'COLLECTED') {
        params.status = 'APPROVED';
        params.collected = 'true';
      }
      if (isManager && filterEmpId) params.employeeId = filterEmpId;

      const key = buildCacheKey('/case-notes', params);
      const cached = !force ? getCachedEntry(key, 60_000) : null;
      if (cached?.data) {
        setNotes(cached.data.notes || []);
        setSummary(
          cached.data.summary || {
            total: 0,
            pendingCount: 0,
            approvedCount: 0,
            collectedCount: 0,
            totalCollectedAmount: 0,
          }
        );
        setCanNoteServer(Boolean(cached.data.canNote));
        if (cached.isFresh) {
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setErrorMsg('');
      try {
        const res = await cachedGet('/case-notes', { params, ttlMs: 60_000, force });
        setNotes(res.data.notes || []);
        setSummary(
          res.data.summary || {
            total: 0,
            pendingCount: 0,
            approvedCount: 0,
            collectedCount: 0,
            totalCollectedAmount: 0,
          }
        );
        setCanNoteServer(Boolean(res.data.canNote));
      } catch (err) {
        setErrorMsg(err.response?.data?.message || 'Không thể tải danh sách hồ sơ');
      } finally {
        setLoading(false);
      }
    },
    [allDates, selectedDate, filterTab, filterEmpId, isManager]
  );

  useEffect(() => {
    loadNotes();
  }, [loadNotes, openSession]);

  useEffect(() => {
    if (!modalOpen && !cameraTarget) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving && !cameraTarget) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen, cameraTarget, saving]);

  function openCreateModal() {
    if (!canModify) {
      setErrorMsg('Bạn đang ngoài phiên làm việc. Vui lòng Check-in trước khi tạo note hồ sơ.');
      return;
    }
    setEditingNote(null);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setModalOpen(true);
  }

  function openEditModal(note, presetOverrides = {}) {
    if (!canModify) {
      setErrorMsg('Bạn đang ngoài phiên làm việc. Vui lòng Check-in trước khi cập nhật hồ sơ.');
      return;
    }
    setEditingNote(note);
    setForm({
      customerName: note.customerName || '',
      customerPhone: note.customerPhone || '',
      content: note.content || '',
      status: presetOverrides.status ?? note.status,
      isCollected: presetOverrides.isCollected ?? Boolean(note.isCollected),
      collectedAmount:
        note.collectedAmount !== null && note.collectedAmount !== undefined
          ? String(note.collectedAmount)
          : '',
      proofPhotos: Array.isArray(note.proofPhotos) ? [...note.proofPhotos] : [],
      billPhoto: note.billPhoto || null,
    });
    setErrorMsg('');
    setModalOpen(true);
  }

  async function handleFileSelect(e, target) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    try {
      if (target === 'bill') {
        const dataUrl = await compressImageFile(files[0]);
        setForm((prev) => ({ ...prev, billPhoto: dataUrl }));
      } else {
        const remaining = Math.max(0, 5 - form.proofPhotos.length);
        const picked = files.slice(0, remaining);
        const compressed = await Promise.all(picked.map((f) => compressImageFile(f)));
        setForm((prev) => ({
          ...prev,
          proofPhotos: [...prev.proofPhotos, ...compressed],
        }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể xử lý ảnh đã chọn');
    }
  }

  function handleCameraCaptured(dataUrl) {
    if (cameraTarget === 'bill') {
      setForm((prev) => ({ ...prev, billPhoto: dataUrl }));
    } else if (cameraTarget === 'proof') {
      setForm((prev) => ({
        ...prev,
        proofPhotos: [...prev.proofPhotos, dataUrl].slice(0, 5),
      }));
    }
    setCameraTarget(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');

    if (!form.customerName.trim()) {
      setErrorMsg('Vui lòng nhập tên khách hàng / tên hồ sơ');
      return;
    }
    if (!form.content.trim()) {
      setErrorMsg('Vui lòng nhập nội dung ghi chú hồ sơ');
      return;
    }
    if (form.proofPhotos.length === 0) {
      setErrorMsg('Vui lòng chụp hoặc chọn ít nhất 1 ảnh minh chứng');
      return;
    }
    if (form.status === 'APPROVED' && form.isCollected && !form.billPhoto) {
      setErrorMsg('Hồ sơ đã duyệt và đã thu tiền bắt buộc phải có ảnh bill thu tiền');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim() || null,
        content: form.content.trim(),
        status: form.status,
        isCollected: form.status === 'APPROVED' ? form.isCollected : false,
        collectedAmount:
          form.status === 'APPROVED' && form.isCollected && form.collectedAmount !== ''
            ? Number(form.collectedAmount)
            : null,
        proofPhotos: form.proofPhotos,
        billPhoto: form.status === 'APPROVED' && form.isCollected ? form.billPhoto : null,
      };

      if (editingNote) {
        await api.patch(`/case-notes/${editingNote.id}`, payload);
        setNotice('Đã cập nhật hồ sơ thành công!');
      } else {
        await api.post('/case-notes', payload);
        setNotice('Đã tạo note hồ sơ thành công!');
        setAllDates(false);
        setSelectedDate(today);
      }

      setModalOpen(false);
      setEditingNote(null);
      await loadNotes();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Lưu hồ sơ thất bại');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(note) {
    if (!canModify) {
      setErrorMsg('Bạn đang ngoài phiên làm việc. Vui lòng Check-in để thao tác.');
      return;
    }
    setDeleteTarget(note);
  }

  async function confirmDeleteNote() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/case-notes/${deleteTarget.id}`);
      setNotice('Đã xóa hồ sơ');
      setDeleteTarget(null);
      await loadNotes(true);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Không thể xóa hồ sơ');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Check-in Gate Banner (chỉ hiện cho Nhân viên) */}
      {!isManager && !canModify && (
        <section className="rounded-2xl bg-rose-500/10 border border-rose-400/35 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-rose-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-rose-200">
                Đang ngoài phiên làm việc — Khóa chức năng Note
              </h3>
              <p className="text-xs text-rose-200/80 mt-0.5 leading-relaxed">
                Bạn phải <strong>Check-in</strong> vào ca trước mới có thể tạo ghi chú hồ sơ, cập
                nhật duyệt hoặc chụp bill thu tiền.
              </p>
            </div>
          </div>
          {onGoCheckIn && (
            <button
              type="button"
              onClick={onGoCheckIn}
              className="px-4 py-2.5 rounded-xl gold-btn text-xs font-bold shrink-0 cursor-pointer"
            >
              Check-in ngay
            </button>
          )}
        </section>
      )}

      {/* Header + Date Filter + Create CTA */}
      <section className="luxury-card rounded-3xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center">
              <FileText className="w-4 h-4 text-[#F9E498]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#F5F2EB]">
                {isManager ? 'Quản lý Note hồ sơ nhân viên' : 'Note hồ sơ trong ngày'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Phân loại hồ sơ chờ duyệt, đã duyệt kèm ảnh minh chứng & bill thu tiền
              </p>
            </div>
          </div>

          {!isManager && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={!canModify}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl gold-btn text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {canModify ? <Plus className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
              Thêm hồ sơ
            </button>
          )}
        </div>

        {/* Date Filter Bar + Manager Employee Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAllDates(false);
                setSelectedDate((d) => shiftDateYMD(d || today, -1));
              }}
              className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
              title="Ngày trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="relative flex items-center">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37] absolute left-3 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setAllDates(false);
                  setSelectedDate(e.target.value);
                }}
                className="pl-8 pr-3 py-1.5 rounded-xl luxury-input text-xs font-medium tabular-nums"
              />
            </div>

            <button
              type="button"
              disabled={!allDates && selectedDate >= today}
              onClick={() => {
                setAllDates(false);
                setSelectedDate((d) => {
                  const next = shiftDateYMD(d || today, 1);
                  return next > today ? today : next;
                });
              }}
              className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer disabled:opacity-30"
              title="Ngày sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAllDates(false);
                setSelectedDate(today);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                !allDates && selectedDate === today
                  ? 'bg-[#D4AF37]/20 text-[#F9E498] border-[#D4AF37]/45'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              Hôm nay
            </button>

            <button
              type="button"
              onClick={() => setAllDates((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                allDates
                  ? 'bg-[#D4AF37]/20 text-[#F9E498] border-[#D4AF37]/45'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              Tất cả ngày
            </button>
          </div>

          {isManager && (
            <div className="sm:w-52">
              <LuxurySelect
                value={filterEmpId}
                onChange={setFilterEmpId}
                placeholder="Tất cả nhân viên"
                options={[
                  { value: '', label: 'Tất cả nhân viên' },
                  ...employees.map((e) => ({ value: e.id, label: e.fullName })),
                ]}
              />
            </div>
          )}
        </div>

        {/* Status Summary Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {[
            { id: 'ALL', label: 'Tất cả hồ sơ', count: summary.total, tone: 'text-[#F5F2EB]' },
            { id: 'PENDING', label: 'Chờ duyệt', count: summary.pendingCount, tone: 'text-amber-300' },
            { id: 'APPROVED', label: 'Đã duyệt', count: summary.approvedCount, tone: 'text-emerald-400' },
            {
              id: 'COLLECTED',
              label: 'Đã thu (có bill)',
              count: summary.collectedCount,
              tone: 'text-[#F9E498]',
              sub:
                summary.totalCollectedAmount > 0
                  ? formatVND(summary.totalCollectedAmount)
                  : null,
            },
          ].map((item) => {
            const active = filterTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilterTab(item.id)}
                className={`rounded-2xl p-3 text-left border transition cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37]/14 border-[#D4AF37]/50'
                    : 'bg-[#090B10]/80 border-white/8 hover:border-white/20'
                }`}
              >
                <div className="text-[11px] text-slate-400">{item.label}</div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 ${item.tone}`}>
                  {item.count}
                </div>
                {item.sub && (
                  <div className="text-[10px] text-[#F3D57A] tabular-nums truncate">
                    {item.sub}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {notice && (
        <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/35 px-4 py-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}
      {errorMsg && !modalOpen && (
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 px-4 py-3 text-sm text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Notes List */}
      {loading ? (
        <LuxuryLoader subtext="Đang tải danh sách hồ sơ" />
      ) : notes.length === 0 ? (
        <div className="luxury-card rounded-2xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-400">
            Chưa có ghi chú hồ sơ nào {allDates ? '' : `trong ngày ${selectedDate}`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => {
            const isPending = note.status === 'PENDING';
            const isCollected = note.status === 'APPROVED' && note.isCollected;

            return (
              <article
                key={note.id}
                className="luxury-card rounded-2xl p-4 space-y-3"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm sm:text-base text-[#F5F2EB]">
                        {note.customerName}
                      </h3>
                      {note.customerPhone && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Phone className="w-3 h-3 text-[#D4AF37]" />
                          {note.customerPhone}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isManager && note.employee?.fullName ? (
                        <span className="text-[#F3D57A] font-medium">
                          {note.employee.fullName} •{' '}
                        </span>
                      ) : null}
                      Ngày {note.workDate} • {formatDateTimeVN(note.createdAt)}
                    </p>
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPending ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/35">
                        <Clock className="w-3.5 h-3.5" />
                        Chờ duyệt
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Đã duyệt
                      </span>
                    )}

                    {isCollected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#D4AF37]/20 text-[#F9E498] border border-[#D4AF37]/45 tabular-nums">
                        <Receipt className="w-3.5 h-3.5" />
                        Đã thu tiền
                        {note.collectedAmount ? ` • ${formatVND(note.collectedAmount)}` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* Content */}
                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed bg-[#090B10]/70 rounded-xl px-3.5 py-2.5 border border-white/[0.06]">
                  {note.content}
                </p>

                {/* Proof Photos & Bill Photo */}
                <div className="flex flex-wrap gap-3 items-start">
                  {/* Ảnh minh chứng */}
                  {Array.isArray(note.proofPhotos) && note.proofPhotos.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                        Ảnh minh chứng ({note.proofPhotos.length})
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {note.proofPhotos.map((url, idx) => (
                          <button
                            key={`${note.id}-p-${idx}`}
                            type="button"
                            onClick={() =>
                              onPreviewPhoto?.({
                                photo: resolveMediaUrl(url),
                                title: `Minh chứng #${idx + 1} — ${note.customerName}`,
                                subtitle: `Ngày ${note.workDate}`,
                              })
                            }
                            className="w-16 h-16 rounded-xl overflow-hidden border border-white/15 hover:border-[#D4AF37] transition cursor-pointer bg-black"
                          >
                            <img
                              src={resolveMediaUrl(url)}
                              alt={`Minh chứng ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Ảnh Bill thu tiền */}
                  {note.billPhoto && (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#F9E498] font-medium">
                        <Receipt className="w-3.5 h-3.5" />
                        Bill thu tiền
                      </span>
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewPhoto?.({
                              photo: resolveMediaUrl(note.billPhoto),
                              title: `Bill thu tiền — ${note.customerName}`,
                              subtitle: note.collectedAmount
                                ? `Đã thu: ${formatVND(note.collectedAmount)} • Ngày ${note.workDate}`
                                : `Ngày ${note.workDate}`,
                            })
                          }
                          className="w-16 h-16 rounded-xl overflow-hidden border-2 border-[#D4AF37]/70 hover:border-[#F9E498] transition cursor-pointer bg-black shadow-[0_0_14px_rgba(212,175,55,0.28)]"
                        >
                          <img
                            src={resolveMediaUrl(note.billPhoto)}
                            alt="Bill thu tiền"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Bar */}
                <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPending && (
                      <button
                        type="button"
                        disabled={!canModify}
                        onClick={() => openEditModal(note, { status: 'APPROVED' })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Chuyển Đã duyệt
                      </button>
                    )}

                    {!isPending && !isCollected && (
                      <button
                        type="button"
                        disabled={!canModify}
                        onClick={() =>
                          openEditModal(note, { status: 'APPROVED', isCollected: true })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF37]/18 hover:bg-[#D4AF37]/28 border border-[#D4AF37]/45 text-xs font-semibold text-[#F9E498] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        Thu tiền & Chụp bill
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canModify}
                      onClick={() => openEditModal(note)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      disabled={!canModify}
                      onClick={() => handleDelete(note)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal (Portal ra document.body để luôn căn giữa khung hình) */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-backdrop"
            onClick={() => {
              if (!saving) setModalOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="app-light-surface w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-[#B8860B]/35 shadow-2xl overflow-hidden animate-modal-pop"
            >
              <div className="shrink-0 bg-[#10141F] px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-[#F9E498]">
                    {editingNote ? 'Cập nhật ghi chú hồ sơ' : 'Thêm note hồ sơ mới'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Ngày ghi nhận: {editingNote?.workDate || today}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              {errorMsg && (
                <div className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Trạng thái hồ sơ: Chờ duyệt / Đã duyệt */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Phân loại hồ sơ *</label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#090B10] border border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: 'PENDING', isCollected: false }))
                    }
                    className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      form.status === 'PENDING'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    Hồ sơ chờ duyệt
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, status: 'APPROVED' }))}
                    className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      form.status === 'APPROVED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Hồ sơ đã duyệt
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400">Tên khách hàng / Hồ sơ *</label>
                  <input
                    required
                    placeholder="VD: Nguyễn Văn B - Vay tín chấp"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Số điện thoại khách</label>
                  <input
                    placeholder="VD: 0901234567"
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400">Nội dung ghi chú *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ghi chú chi tiết tình trạng hồ sơ, giấy tờ đã bổ sung..."
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input text-sm"
                />
              </div>

              {/* Ảnh minh chứng (bắt buộc >= 1) */}
              <div className="rounded-2xl bg-[#090B10]/80 border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#F5F2EB]">
                      Ảnh minh chứng hồ sơ * ({form.proofPhotos.length}/5)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Bắt buộc có ít nhất 1 ảnh chụp minh chứng
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={form.proofPhotos.length >= 5}
                      onClick={() => setCameraTarget('proof')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#D4AF37]/18 hover:bg-[#D4AF37]/28 border border-[#D4AF37]/40 text-xs font-semibold text-[#F9E498] cursor-pointer disabled:opacity-40"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Chụp
                    </button>
                    <label
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer ${
                        form.proofPhotos.length >= 5 ? 'opacity-40 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Chọn
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFileSelect(e, 'proof')}
                      />
                    </label>
                  </div>
                </div>

                {form.proofPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.proofPhotos.map((src, idx) => (
                      <div
                        key={`fp-${idx}`}
                        className="relative w-18 h-18 rounded-xl overflow-hidden border border-white/15 bg-black"
                      >
                        <img
                          src={resolveMediaUrl(src)}
                          alt={`Minh chứng ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              proofPhotos: prev.proofPhotos.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Phần Thu tiền & Chụp Bill (chỉ hiện khi Hồ sơ đã duyệt) */}
              {form.status === 'APPROVED' && (
                <div className="rounded-2xl bg-[#D4AF37]/[0.06] border border-[#D4AF37]/35 p-3.5 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-[#F9E498]">Đã thu tiền khách hàng</p>
                      <p className="text-[11px] text-slate-400">
                        Bật mục này nếu đã thu tiền — bắt buộc chụp kèm ảnh bill
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.isCollected}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isCollected: e.target.checked }))
                      }
                      className="w-5 h-5 accent-[#D4AF37] rounded cursor-pointer"
                    />
                  </label>

                  {form.isCollected && (
                    <div className="space-y-3 pt-2 border-t border-[#D4AF37]/20">
                      <div>
                        <label className="text-xs text-slate-300">Số tiền đã thu (VNĐ)</label>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="VD: 500000"
                          value={form.collectedAmount}
                          onChange={(e) =>
                            setForm({ ...form, collectedAmount: e.target.value })
                          }
                          className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input text-sm tabular-nums"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F9E498]">
                            Ảnh bill thu tiền *
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCameraTarget('bill')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl gold-btn text-xs font-bold cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              Chụp bill
                            </button>
                            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              Chọn bill
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleFileSelect(e, 'bill')}
                              />
                            </label>
                          </div>
                        </div>

                        {form.billPhoto ? (
                          <div className="relative w-32 h-32 rounded-xl overflow-hidden border-2 border-[#D4AF37]/60 bg-black">
                            <img
                              src={resolveMediaUrl(form.billPhoto)}
                              alt="Bill thu tiền"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setForm((prev) => ({ ...prev, billPhoto: null }))}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-[#D4AF37]/40 p-4 text-center text-[11px] text-amber-200/80">
                            Chưa có ảnh bill — vui lòng chụp hoặc chọn ảnh bill thu tiền
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <LuxuryLoader compact />
                  ) : editingNote ? (
                    'Lưu thay đổi'
                  ) : (
                    'Lưu note hồ sơ'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Camera Modal */}
      {cameraTarget &&
        createPortal(
          <CameraCaptureModal
            title={cameraTarget === 'bill' ? 'Chụp ảnh Bill thu tiền' : 'Chụp ảnh minh chứng hồ sơ'}
            subtitle={
              cameraTarget === 'bill'
                ? 'Chụp rõ thông tin bill / chuyển khoản đã thu tiền khách'
                : 'Chụp rõ chứng từ, màn hình hoặc ảnh minh chứng hồ sơ'
            }
            onCancel={() => setCameraTarget(null)}
            onCapture={handleCameraCaptured}
          />,
          document.body
        )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Xóa hồ sơ "${deleteTarget?.customerName || ''}"?`}
        description="Hồ sơ cùng ảnh minh chứng và bill gắn kèm sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa hồ sơ"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDeleteNote}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
