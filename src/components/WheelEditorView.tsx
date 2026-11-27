import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  QuestionItem,
  WHEEL_PALETTES,
  WheelProject,
  WheelSlot,
  createId,
} from '../types/wheel';
import { getPopulatedSlotIds } from '../utils/formatters';
import { BulkImportModal } from './BulkImportModal';
import { EducationSelector } from './EducationSelector';
import { QuestionEditorPanel } from './QuestionEditorPanel';
import { WheelCanvas } from './WheelCanvas';

interface WheelEditorViewProps {
  wheel: WheelProject;
  onUpdateWheel: (updated: WheelProject) => void;
  onBackToList: () => void;
  onGoToPlay: () => void;
}

type EditorTab = 'info' | 'slots' | 'questions';

export const WheelEditorView: React.FC<WheelEditorViewProps> = ({
  wheel,
  onUpdateWheel,
  onBackToList,
  onGoToPlay,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>(
    wheel.slots.length < 2 && wheel.name.trim().length > 0 ? 'slots' : 'info'
  );
  const [bulkSlotCountInput, setBulkSlotCountInput] = useState<string>(
    wheel.slots.length > 0 ? String(wheel.slots.length) : ''
  );
  const [bulkStartNumber, setBulkStartNumber] = useState<string>('1');
  const [newSlotLabel, setNewSlotLabel] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);

  const populatedSlotIds = useMemo(
    () => getPopulatedSlotIds(wheel.slots, wheel.questions),
    [wheel.slots, wheel.questions]
  );

  // Detect duplicate or empty slot labels
  const duplicateLabels = useMemo(() => {
    const counts = new Map<string, number>();
    wheel.slots.forEach((s) => {
      const k = s.label.trim().toLowerCase();
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    });
    const dupes = new Set<string>();
    counts.forEach((cnt, key) => {
      if (cnt > 1) dupes.add(key);
    });
    return dupes;
  }, [wheel.slots]);

  const emptyLabelCount = useMemo(
    () => wheel.slots.filter((s) => s.label.trim().length === 0).length,
    [wheel.slots]
  );

  const handlePatchInfo = (patch: Partial<WheelProject>) => {
    onUpdateWheel({ ...wheel, ...patch, updatedAt: Date.now() });
  };

  const handleGenerateBulkSlots = () => {
    const count = parseInt(bulkSlotCountInput, 10);
    if (isNaN(count) || count < 2) return;
    const startNum = parseInt(bulkStartNumber, 10);
    const useNumericStart = !isNaN(startNum);

    const nextSlots: WheelSlot[] = [];
    const nextQuestions: Record<string, QuestionItem> = { ...wheel.questions };

    for (let i = 0; i < count; i++) {
      const existing = wheel.slots[i];
      const label = existing
        ? existing.label
        : useNumericStart
        ? String(startNum + i)
        : String(i + 1);
      const id = existing ? existing.id : createId('slot');
      nextSlots.push({
        id,
        label,
        color: existing?.color,
        order: i,
      });
    }

    // Remove orphaned questions if count shrank
    const validIds = new Set(nextSlots.map((s) => s.id));
    Object.keys(nextQuestions).forEach((qSlotId) => {
      if (!validIds.has(qSlotId)) delete nextQuestions[qSlotId];
    });

    onUpdateWheel({
      ...wheel,
      slots: nextSlots,
      questions: nextQuestions,
      usedSlotIds: wheel.usedSlotIds.filter((id) => validIds.has(id)),
      updatedAt: Date.now(),
    });
  };

  const handleResetSequentialNumbers = () => {
    if (wheel.slots.length === 0) return;
    const startNum = parseInt(bulkStartNumber, 10);
    const base = isNaN(startNum) ? 1 : startNum;
    const nextSlots = wheel.slots.map((s, idx) => ({
      ...s,
      label: String(base + idx),
      order: idx,
    }));
    const nextQuestions = { ...wheel.questions };
    nextSlots.forEach((s) => {
      if (nextQuestions[s.id]) {
        nextQuestions[s.id] = { ...nextQuestions[s.id], slotLabel: s.label };
      }
    });
    onUpdateWheel({ ...wheel, slots: nextSlots, questions: nextQuestions, updatedAt: Date.now() });
  };

  const handleAddSingleSlot = () => {
    const label = newSlotLabel.trim() || String(wheel.slots.length + 1);
    const nextSlot: WheelSlot = {
      id: createId('slot'),
      label,
      order: wheel.slots.length,
    };
    const nextSlots = [...wheel.slots, nextSlot];
    setBulkSlotCountInput(String(nextSlots.length));
    setNewSlotLabel('');
    onUpdateWheel({ ...wheel, slots: nextSlots, updatedAt: Date.now() });
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<WheelSlot>) => {
    const nextSlots = wheel.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s));
    const nextQuestions = { ...wheel.questions };
    if (patch.label !== undefined && nextQuestions[slotId]) {
      nextQuestions[slotId] = { ...nextQuestions[slotId], slotLabel: patch.label };
    }
    onUpdateWheel({ ...wheel, slots: nextSlots, questions: nextQuestions, updatedAt: Date.now() });
  };

  const handleDeleteSlot = (slotId: string) => {
    const nextSlots = wheel.slots
      .filter((s) => s.id !== slotId)
      .map((s, idx) => ({ ...s, order: idx }));
    const nextQuestions = { ...wheel.questions };
    delete nextQuestions[slotId];
    setBulkSlotCountInput(nextSlots.length > 0 ? String(nextSlots.length) : '');
    onUpdateWheel({
      ...wheel,
      slots: nextSlots,
      questions: nextQuestions,
      usedSlotIds: wheel.usedSlotIds.filter((id) => id !== slotId),
      updatedAt: Date.now(),
    });
  };

  const handleMoveSlot = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= wheel.slots.length) return;
    const copy = [...wheel.slots];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    const reindexed = copy.map((s, idx) => ({ ...s, order: idx }));
    onUpdateWheel({ ...wheel, slots: reindexed, updatedAt: Date.now() });
  };

  const handleUpdateQuestion = (slotId: string, updated: QuestionItem | null) => {
    const nextQuestions = { ...wheel.questions };
    if (updated === null) {
      delete nextQuestions[slotId];
    } else {
      nextQuestions[slotId] = updated;
    }
    onUpdateWheel({ ...wheel, questions: nextQuestions, updatedAt: Date.now() });
  };

  const handleApplyBulkImport = (
    mode: 'merge' | 'replace',
    importedSlots: WheelSlot[],
    importedQuestions: Record<string, QuestionItem>
  ) => {
    const nextQuestions =
      mode === 'merge' ? { ...wheel.questions, ...importedQuestions } : importedQuestions;
    setBulkSlotCountInput(String(importedSlots.length));
    onUpdateWheel({
      ...wheel,
      slots: importedSlots,
      questions: nextQuestions,
      usedSlotIds: mode === 'replace' ? [] : wheel.usedSlotIds,
      updatedAt: Date.now(),
    });
  };

  const canPlay = wheel.slots.length >= 2 && duplicateLabels.size === 0 && emptyLabelCount === 0;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Danh sách
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
              {wheel.name.trim() || 'Vòng quay chưa đặt tên'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>{wheel.educationLevel || 'Chưa chọn cấp học'}</span>
              {wheel.grade && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{wheel.grade}</span>
                </>
              )}
              {wheel.subject && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{wheel.subject}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold text-slate-700">
                {wheel.slots.length} ô
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={!canPlay}
          onClick={onGoToPlay}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current" />
          Tổ chức trò chơi
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'info' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          1. Thông tin vòng quay
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('slots')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'slots' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          2. Thiết lập các ô ({wheel.slots.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('questions')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'questions'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          3. Soạn câu hỏi ({Object.keys(wheel.questions).length})
        </button>
      </div>

      {/* Tab 1: General Info */}
      {activeTab === 'info' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Thông tin chung của vòng quay</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động lưu trên thiết bị ngay khi bạn nhập liệu
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-sm font-semibold text-slate-800">
                Tên vòng quay <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={wheel.name}
                onChange={(e) => handlePatchInfo({ name: e.target.value })}
                placeholder="Nhập tên vòng quay kiến thức..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <EducationSelector
                educationLevel={wheel.educationLevel}
                grade={wheel.grade}
                subject={wheel.subject}
                onChange={(patch) => handlePatchInfo(patch)}
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-sm font-semibold text-slate-800">Chủ đề / Tên bài học</label>
              <input
                type="text"
                value={wheel.topic}
                onChange={(e) => handlePatchInfo({ topic: e.target.value })}
                placeholder="Nhập chủ đề hoặc tên bài học..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-sm font-semibold text-slate-800">
                Mô tả vòng quay (không bắt buộc)
              </label>
              <textarea
                rows={3}
                value={wheel.description || ''}
                onChange={(e) => handlePatchInfo({ description: e.target.value })}
                placeholder="Ghi chú mục tiêu bài học, luật chơi hoặc đối tượng học sinh..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setActiveTab('slots')}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Tiếp tục: Thiết lập các ô →
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Slot Configuration + Live Preview */}
      {activeTab === 'slots' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Slot Builder */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Thiết lập các ô trên vòng quay</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tạo từ 2 ô trở lên, hỗ trợ số nguyên, ký hiệu hoặc mã tùy chỉnh (không bắt buộc liên tiếp).
              </p>
            </div>

            {/* Quick Bulk Generator */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800">Khởi tạo nhanh số lượng ô</div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-slate-600">Số lượng ô (≥ 2)</label>
                  <input
                    type="number"
                    min={2}
                    value={bulkSlotCountInput}
                    onChange={(e) => setBulkSlotCountInput(e.target.value)}
                    placeholder="VD: 10"
                    className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-600">Bắt đầu từ số</label>
                  <input
                    type="number"
                    value={bulkStartNumber}
                    onChange={(e) => setBulkStartNumber(e.target.value)}
                    className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleGenerateBulkSlots}
                  disabled={!bulkSlotCountInput || parseInt(bulkSlotCountInput, 10) < 2}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-45 whitespace-nowrap"
                >
                  Áp dụng số ô
                </button>
                {wheel.slots.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetSequentialNumbers}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đánh lại số liên tiếp
                  </button>
                )}
              </div>
            </div>

            {/* Add single custom slot */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newSlotLabel}
                onChange={(e) => setNewSlotLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSingleSlot();
                  }
                }}
                placeholder="Nhập số, ký hiệu hoặc mã mới (để trống để tự tăng)..."
                className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleAddSingleSlot}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Thêm ô
              </button>
            </div>

            {/* Validation Alerts */}
            {wheel.slots.length < 2 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Vòng quay cần có ít nhất 2 ô để có thể tổ chức quay.</span>
              </div>
            )}
            {duplicateLabels.size > 0 && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Cảnh báo: Có số hoặc mã bị trùng lặp ({Array.from(duplicateLabels).join(', ')}). Mỗi ô cần có giá trị riêng biệt để liên kết đúng câu hỏi.
                </span>
              </div>
            )}
            {emptyLabelCount > 0 && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Có {emptyLabelCount} ô đang để trống nhãn. Vui lòng nhập số hoặc ký hiệu cho từng ô.</span>
              </div>
            )}

            {/* Slot rows */}
            {wheel.slots.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-[420px] overflow-y-auto">
                {wheel.slots.map((slot, index) => {
                  const clean = slot.label.trim().toLowerCase();
                  const isDupe = clean.length > 0 && duplicateLabels.has(clean);
                  const isEmpty = clean.length === 0;
                  return (
                    <div
                      key={slot.id}
                      className={`flex items-center gap-2.5 px-3 py-2.5 ${
                        isDupe || isEmpty ? 'bg-red-50/60' : 'bg-white'
                      }`}
                    >
                      <span className="text-xs font-mono text-slate-400 w-7 text-right tabular-nums">
                        {index + 1}.
                      </span>
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) => handleUpdateSlot(slot.id, { label: e.target.value })}
                        aria-label={`Nhãn ô ${index + 1}`}
                        className={`flex-1 min-w-0 rounded-lg border px-3 py-1.5 text-sm font-semibold tabular-nums focus:outline-none ${
                          isDupe || isEmpty
                            ? 'border-red-400 text-red-700 bg-white'
                            : 'border-slate-200 text-slate-900 focus:border-blue-500'
                        }`}
                      />
                      <input
                        type="color"
                        value={
                          slot.color ||
                          (WHEEL_PALETTES.find((p) => p.id === wheel.settings.paletteId)?.colors[
                            index % 8
                          ] || '#2563EB')
                        }
                        onChange={(e) => handleUpdateSlot(slot.id, { color: e.target.value })}
                        title="Tùy chỉnh màu ô này"
                        className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5 bg-white"
                      />
                      {slot.color && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSlot(slot.id, { color: undefined })}
                          className="text-xs text-slate-500 hover:text-slate-800 px-1.5"
                          title="Dùng lại màu theo bảng màu"
                        >
                          Mặc định
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveSlot(index, -1)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        title="Di chuyển lên"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === wheel.slots.length - 1}
                        onClick={() => handleMoveSlot(index, 1)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        title="Di chuyển xuống"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                        title="Xóa ô này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('questions')}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Tiếp tục: Soạn câu hỏi →
              </button>
            </div>
          </div>

          {/* Right: Live Wheel Preview + Palette selector */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Xem trước vòng quay</h3>
              {canPlay && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Sẵn sàng
                </span>
              )}
            </div>

            <div className="flex flex-col items-center py-2 gap-2">
              <WheelCanvas
                slots={wheel.slots}
                paletteId={wheel.settings.paletteId}
                spinDurationSec={wheel.settings.spinDurationSec}
                spinSpeed={wheel.settings.spinSpeed}
                spinSoundEnabled={false}
                spinSoundStyle={wheel.settings.spinSoundStyle}
                isSpinning={false}
                onSpinComplete={() => {}}
                size={340}
                interactive={false}
                showCenterButton={false}
                populatedSlotIds={populatedSlotIds}
              />
              {wheel.slots.length > 0 && (
                <p className="text-xs text-slate-500 text-center tabular-nums">
                  Cánh hoa nở trang trí (đã gắn câu hỏi): {populatedSlotIds.length}/{wheel.slots.length} ô
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-700">Bảng màu vòng quay</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {WHEEL_PALETTES.map((pal) => {
                  const selected = wheel.settings.paletteId === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() =>
                        handlePatchInfo({
                          settings: { ...wheel.settings, paletteId: pal.id },
                        })
                      }
                      className={`text-left p-2.5 rounded-xl border transition-all ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-800 mb-1.5">{pal.name}</div>
                      <div className="flex items-center gap-1">
                        {pal.colors.slice(0, 6).map((c) => (
                          <span
                            key={c}
                            className="w-4 h-4 rounded-full border border-white shadow-xs"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Questions */}
      {activeTab === 'questions' && (
        <QuestionEditorPanel
          slots={wheel.slots}
          questions={wheel.questions}
          paletteId={wheel.settings.paletteId}
          onUpdateQuestion={handleUpdateQuestion}
          onOpenBulkImport={() => setShowBulkModal(true)}
        />
      )}

      <BulkImportModal
        isOpen={showBulkModal}
        existingSlots={wheel.slots}
        onClose={() => setShowBulkModal(false)}
        onApplyImport={handleApplyBulkImport}
      />
    </div>
  );
};
