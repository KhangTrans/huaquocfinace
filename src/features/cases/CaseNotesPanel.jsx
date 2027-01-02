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
  Search,
} from 'lucide-react';
import api, {
  buildCacheKey,
  cachedGet,
  getCachedEntry,
  resolveMediaUrl,
} from '@/services/api';
import { formatDateTimeVN, formatVND, todayVN } from '@/utils/formatters';
import { CameraCaptureModal } from '@/components/media';
import { ConfirmModal, LuxuryLoader, LuxurySelect, ToastBanner } from '@/components/ui';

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
  const [searchQuery, setSearchQuery] = useState('');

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
  const [updatingId, setUpdatingId] = useState(null);

  const canModify = isManager || (Boolean(openSession) && canNoteServer);

  const loadNotes = useCallback(
    async (force = false) => {
      const params = {};
      if (!allDates && selectedDate) params.date = selectedDate;
      if (filterTab === 'PENDING') params.status = 'PENDING';
      else if (filterTab === 'APPROVED') {
        params.status = 'APPROVED';
        params.collected = 'false';
      } else if (filterTab === 'COLLECTED') {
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
    if (form.status === 'APPROVED' && form.isCollected) {
      const amt = Number(form.collectedAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setErrorMsg('Vui lòng nhập số tiền đã thu lớn hơn 0');
        return;
      }
      if (!form.billPhoto) {
        setErrorMsg('Vui lòng chụp hoặc tải ảnh bill chuyển khoản');
        return;
      }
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

  async function handleQuickStatus(note, targetStage) {
    if (!canModify) {
      setErrorMsg('Bạn đang ngoài phiên làm việc. Vui lòng Check-in trước khi cập nhật trạng thái.');
      return;
    }

    // Nếu chọn "Đã thu tiền" -> luôn mở modal để điền số tiền thu & ảnh bill chuyển khoản
    if (targetStage === 'COLLECTED') {
      openEditModal(note, { status: 'APPROVED', isCollected: true });
      return;
    }

    const nextPayload =
      targetStage === 'PENDING'
        ? { status: 'PENDING', isCollected: false }
        : { status: 'APPROVED', isCollected: false };

    setUpdatingId(note.id);
    setErrorMsg('');
    setNotice('');
    try {
      await api.patch(`/case-notes/${note.id}`, nextPayload);
      setNotice(
        targetStage === 'PENDING'
          ? 'Đã chuyển trạng thái: Đã lên hồ sơ'
          : 'Đã chuyển trạng thái: Đã duyệt'
      );
      await loadNotes(true);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setUpdatingId(null);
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

  const filteredNotes = notes.filter((note) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (note.customerName || '').toLowerCase().includes(q) ||
      (note.customerPhone || '').toLowerCase().includes(q) ||
      (note.content || '').toLowerCase().includes(q) ||
      (note.employee?.fullName || '').toLowerCase().includes(q)
    );
  });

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

      {/* Header + Date Filter + Search & Status Filter */}
      <section className="luxury-card rounded-3xl p-4 space-y-3">
        {/* Hàng 1: Tiêu đề + Nút thêm gọn 1 hàng */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-[#F9E498]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#F5F2EB] truncate">
                {isManager ? 'Quản lý Note hồ sơ' : 'Note hồ sơ trong ngày'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Đã lên hồ sơ • Đã duyệt • Đã thu tiền
              </p>
            </div>
          </div>

          {!isManager && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={!canModify}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {canModify ? <Plus className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
              Thêm hồ sơ
            </button>
          )}
        </div>

        {/* Hàng 2: Chọn ngày gọn 1 hàng (không trùng icon lịch) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAllDates(false);
              setSelectedDate((d) => shiftDateYMD(d || today, -1));
            }}
            className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer shrink-0"
            title="Ngày trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setAllDates(false);
              setSelectedDate(e.target.value);
            }}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl luxury-input text-xs font-medium tabular-nums"
          />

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
            className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer disabled:opacity-30 shrink-0"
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
            className={`px-2.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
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
            className={`px-2.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
              allDates
                ? 'bg-[#D4AF37]/20 text-[#F9E498] border-[#D4AF37]/45'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            Tất cả
          </button>
        </div>

        {/* Hàng 3: Tìm kiếm hồ sơ + Lọc trạng thái + (Lọc nhân viên cho Manager) */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className={`relative ${isManager ? 'sm:col-span-5' : 'sm:col-span-7'}`}>
            <Search className="w-4 h-4 text-[#C2B094] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên khách, SĐT, nội dung..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl luxury-input text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className={isManager ? 'sm:col-span-4' : 'sm:col-span-5'}>
            <LuxurySelect
              value={filterTab}
              onChange={setFilterTab}
              options={[
                { value: 'ALL', label: `Tất cả trạng thái (${summary.total})` },
                { value: 'PENDING', label: `Đã lên hồ sơ (${summary.pendingCount})` },
                { value: 'APPROVED', label: `Đã duyệt (${summary.approvedCount})` },
                { value: 'COLLECTED', label: `Đã thu tiền (${summary.collectedCount})` },
              ]}
            />
          </div>

          {isManager && (
            <div className="sm:col-span-3">
              <LuxurySelect
                value={filterEmpId}
                onChange={setFilterEmpId}
                placeholder="Tất cả NV"
                options={[
                  { value: '', label: 'Tất cả nhân viên' },
                  ...employees.map((e) => ({ value: e.id, label: e.fullName })),
                ]}
              />
            </div>
          )}
        </div>

        {/* Hàng 4: 4 thẻ KPI gọn 2x2 / 4 cột */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'ALL', label: 'Tất cả', count: summary.total, tone: 'text-[#F5F2EB]' },
            { id: 'PENDING', label: 'Đã lên HS', count: summary.pendingCount, tone: 'text-amber-300' },
            { id: 'APPROVED', label: 'Đã duyệt', count: summary.approvedCount, tone: 'text-emerald-400' },
            {
              id: 'COLLECTED',
              label: 'Đã thu tiền',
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
                className={`rounded-2xl px-3 py-2.5 text-left border transition cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37]/16 border-[#D4AF37]/50'
                    : 'bg-[#090B10]/80 border-white/8 hover:border-white/20'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-[11px] text-slate-400 truncate">{item.label}</span>
                  <span className={`text-base font-bold tabular-nums ${item.tone}`}>
                    {item.count}
                  </span>
                </div>
                {item.sub && (
                  <div className="text-[11px] font-semibold text-[#F3D57A] tabular-nums truncate mt-0.5">
                    {item.sub}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Notes List */}
      {loading ? (
        <LuxuryLoader subtext="Đang tải danh sách hồ sơ" />
      ) : filteredNotes.length === 0 ? (
        <div className="luxury-card rounded-2xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-400">
            {searchQuery.trim()
              ? `Không tìm thấy hồ sơ nào khớp "${searchQuery.trim()}"`
              : `Chưa có ghi chú hồ sơ nào ${allDates ? '' : `trong ngày ${selectedDate}`}`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotes.map((note) => {
            const isPending = note.status === 'PENDING';
            const isCollected = note.status === 'APPROVED' && note.isCollected;

            return (
              <article
                key={note.id}
                className="luxury-card rounded-2xl p-3.5 sm:p-4 space-y-2.5"
              >
                {/* Header gọn 1 khối: Thông tin khách (trái) + Trạng thái & Sửa/Xóa (phải) */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="font-bold text-sm sm:text-[15px] text-[#FAF4E6] leading-snug truncate max-w-full">
                        {note.customerName}
                      </h3>
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/35 shrink-0">
                          <Clock className="w-3 h-3" />
                          Đã lên hồ sơ
                        </span>
                      ) : isCollected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#D4AF37]/20 text-[#F3D57A] border border-[#D4AF37]/45 tabular-nums shrink-0">
                          <Receipt className="w-3 h-3" />
                          {note.collectedAmount ? formatVND(note.collectedAmount) : 'Đã thu tiền'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Đã duyệt
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                      {isManager && note.employee?.fullName && (
                        <span className="text-[#F3D57A] font-medium">
                          {note.employee.fullName}
                        </span>
                      )}
                      {note.customerPhone && (
                        <span className="inline-flex items-center gap-1 text-slate-300 tabular-nums">
                          <Phone className="w-3 h-3 text-[#D4AF37]" />
                          {note.customerPhone}
                        </span>
                      )}
                      <span className="tabular-nums">{formatDateTimeVN(note.createdAt)}</span>
                    </div>
                  </div>

                  {/* Nút Sửa / Xóa gọn ở góc trên phải */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!canModify}
                      onClick={() => openEditModal(note)}
                      title="Sửa hồ sơ"
                      aria-label="Sửa hồ sơ"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canModify}
                      onClick={() => handleDelete(note)}
                      title="Xóa hồ sơ"
                      aria-label="Xóa hồ sơ"
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/22 text-rose-300 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Nội dung ghi chú */}
                <p className="text-[13px] text-slate-200 whitespace-pre-wrap leading-relaxed bg-[#090B10]/70 rounded-xl px-3 py-2 border border-white/[0.06]">
                  {note.content}
                </p>

                {/* Hàng ảnh gọn: Minh chứng + Bill CK trên cùng 1 hàng */}
                {((Array.isArray(note.proofPhotos) && note.proofPhotos.length > 0) ||
                  note.billPhoto) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {Array.isArray(note.proofPhotos) &&
                      note.proofPhotos.map((url, idx) => (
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
                          className="relative w-14 h-14 rounded-xl overflow-hidden border border-white/15 hover:border-[#D4AF37] transition cursor-pointer bg-black shrink-0 group"
                        >
                          <img
                            src={resolveMediaUrl(url)}
                            alt={`Minh chứng ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[9px] text-slate-200 font-medium text-center py-0.5 leading-none">
                            HS #{idx + 1}
                          </span>
                        </button>
                      ))}

                    {note.billPhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewPhoto?.({
                            photo: resolveMediaUrl(note.billPhoto),
                            title: `Bill chuyển khoản — ${note.customerName}`,
                            subtitle: note.collectedAmount
                              ? `Đã thu: ${formatVND(note.collectedAmount)} • Ngày ${note.workDate}`
                              : `Ngày ${note.workDate}`,
                          })
                        }
                        className="relative w-14 h-14 rounded-xl overflow-hidden border-2 border-[#D4AF37]/75 hover:border-[#F9E498] transition cursor-pointer bg-black shrink-0 shadow-[0_0_12px_rgba(212,175,55,0.25)]"
                      >
                        <img
                          src={resolveMediaUrl(note.billPhoto)}
                          alt="Bill chuyển khoản"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-[#D4AF37]/90 text-[#160F08] text-[9px] font-bold text-center py-0.5 leading-none">
                          Bill CK
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Thanh chuyển nhanh 3 trạng thái dạng Segmented Control gọn 1 hàng */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090B10]/75 border border-white/[0.08]">
                  {[
                    {
                      id: 'PENDING',
                      label: 'Đã lên HS',
                      fullLabel: 'Đã lên hồ sơ',
                      active: isPending,
                      activeCls: 'bg-amber-500/22 text-amber-300 border-amber-400/45 shadow-sm',
                      icon: Clock,
                    },
                    {
                      id: 'APPROVED',
                      label: 'Đã duyệt',
                      fullLabel: 'Đã duyệt',
                      active: !isPending && !isCollected,
                      activeCls: 'bg-emerald-500/22 text-emerald-300 border-emerald-400/45 shadow-sm',
                      icon: CheckCircle2,
                    },
                    {
                      id: 'COLLECTED',
                      label: 'Đã thu tiền',
                      fullLabel: 'Đã thu tiền',
                      active: isCollected,
                      activeCls: 'bg-[#D4AF37]/25 text-[#F3D57A] border-[#D4AF37]/50 shadow-sm',
                      icon: Banknote,
                    },
                  ].map((st) => {
                    const StIcon = st.icon;
                    const isRowBusy = updatingId === note.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!canModify || isRowBusy || (st.active && st.id !== 'COLLECTED')}
                        onClick={() => handleQuickStatus(note, st.id)}
                        className={`inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                          st.active
                            ? st.activeCls
                            : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] disabled:opacity-40'
                        }`}
                      >
                        <StIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="sm:hidden truncate">{isRowBusy && !st.active ? '...' : st.label}</span>
                        <span className="hidden sm:inline truncate">{isRowBusy && !st.active ? '...' : st.fullLabel}</span>
                      </button>
                    );
                  })}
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

              {/* Trạng thái hồ sơ: Đã lên hồ sơ / Đã duyệt / Đã thu tiền */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Trạng thái hồ sơ *</label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#090B10] border border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: 'PENDING', isCollected: false }))
                    }
                    className={`py-2.5 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      form.status === 'PENDING'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Đã lên hồ sơ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: 'APPROVED', isCollected: false }))
                    }
                    className={`py-2.5 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      form.status === 'APPROVED' && !form.isCollected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Đã duyệt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: 'APPROVED', isCollected: true }))
                    }
                    className={`py-2.5 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      form.status === 'APPROVED' && form.isCollected
                        ? 'bg-[#D4AF37]/25 text-[#F9E498] border border-[#D4AF37]/50'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Đã thu tiền</span>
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
              <div className="rounded-2xl bg-[#090B10]/80 border border-white/10 p-3.5 space-y-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#F5F2EB]">
                    Ảnh minh chứng hồ sơ * ({form.proofPhotos.length}/5)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Bắt buộc có ít nhất 1 ảnh chụp minh chứng
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={form.proofPhotos.length >= 5}
                    onClick={() => setCameraTarget('proof')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#D4AF37]/18 hover:bg-[#D4AF37]/28 border border-[#D4AF37]/40 text-xs font-semibold text-[#F9E498] whitespace-nowrap cursor-pointer disabled:opacity-40"
                  >
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    Chụp ảnh
                  </button>
                  <label
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer ${
                      form.proofPhotos.length >= 5 ? 'opacity-40 pointer-events-none' : ''
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    Chọn ảnh
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'proof')}
                    />
                  </label>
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

              {/* Phần Số tiền thu & Bill chuyển khoản (bắt buộc khi chọn Đã thu tiền) */}
              {form.status === 'APPROVED' && form.isCollected && (
                <div className="rounded-2xl bg-[#D4AF37]/[0.08] border border-[#D4AF37]/40 p-3.5 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#F9E498]">
                      Thông tin thu tiền & Bill chuyển khoản *
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Bắt buộc nhập số tiền đã thu và đính kèm ảnh bill chuyển khoản
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#D4AF37]/20">
                    <div>
                      <label className="text-xs text-slate-300">Số tiền thu (VNĐ) *</label>
                      <input
                        type="number"
                        required
                        min="1000"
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
                      <span className="block text-xs font-semibold text-[#F9E498]">
                        Ảnh bill chuyển khoản *
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraTarget('bill')}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl gold-btn text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          Chụp bill
                        </button>
                        <label className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer">
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          Chọn bill
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileSelect(e, 'bill')}
                          />
                        </label>
                      </div>

                      {form.billPhoto ? (
                        <div className="relative w-32 h-32 rounded-xl overflow-hidden border-2 border-[#D4AF37]/60 bg-black">
                          <img
                            src={resolveMediaUrl(form.billPhoto)}
                            alt="Bill chuyển khoản"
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
                          Chưa có ảnh bill — vui lòng chụp hoặc chọn ảnh bill chuyển khoản
                        </div>
                      )}
                    </div>
                  </div>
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

      <ToastBanner
        toast={
          notice
            ? { type: 'success', text: notice }
            : errorMsg && !modalOpen
            ? { type: 'error', text: errorMsg }
            : null
        }
        onClose={() => {
          setNotice('');
          setErrorMsg('');
        }}
      />
    </div>
  );
}
