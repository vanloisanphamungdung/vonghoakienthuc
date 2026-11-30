import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Timer,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  MediaAttachment,
  OrderingItem,
  QUESTION_TYPE_META,
  QuestionChoiceOption,
  QuestionItem,
  QuestionType,
  WheelSlot,
  createId,
} from '../types/wheel';
import {
  extractYouTubeEmbedUrl,
  getPopulatedSlotIds,
  isQuestionPopulated,
} from '../utils/formatters';
import { RichTextEditor } from './RichTextEditor';
import { WheelCanvas } from './WheelCanvas';

interface QuestionEditorPanelProps {
  slots: WheelSlot[];
  questions: Record<string, QuestionItem>;
  paletteId: string;
  onUpdateQuestion: (slotId: string, updated: QuestionItem | null) => void;
  onOpenBulkImport: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function createBlankMcqOptions(): QuestionChoiceOption[] {
  return OPTION_LETTERS.slice(0, 4).map((letter) => ({
    id: createId('opt'),
    label: letter,
    text: '',
  }));
}

function createBlankOrderingItems(): OrderingItem[] {
  return [
    { id: createId('ord'), text: '' },
    { id: createId('ord'), text: '' },
    { id: createId('ord'), text: '' },
  ];
}

export const QuestionEditorPanel: React.FC<QuestionEditorPanelProps> = ({
  slots,
  questions,
  paletteId,
  onUpdateQuestion,
  onOpenBulkImport,
}) => {
  const [selectedSlotId, setSelectedSlotId] = useState<string>(slots[0]?.id || '');
  const [slotSearch, setSlotSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'missing' | 'filled'>('all');
  const [copyTargetSlotId, setCopyTargetSlotId] = useState('');
  const [mediaUrlInputs, setMediaUrlInputs] = useState<{ image: string; audio: string; video: string }>({
    image: '',
    audio: '',
    video: '',
  });
  const [uploadError, setUploadError] = useState('');

  const activeSlot = useMemo(() => {
    return slots.find((s) => s.id === selectedSlotId) || slots[0] || null;
  }, [slots, selectedSlotId]);

  const activeQuestion: QuestionItem | null = useMemo(() => {
    if (!activeSlot) return null;
    return (
      questions[activeSlot.id] || {
        id: createId('q'),
        slotId: activeSlot.id,
        slotLabel: activeSlot.label,
        questionType: 'open',
        contentHtml: '',
        answerHtml: '',
        explanationHtml: '',
        image: null,
        audio: null,
        video: null,
        updatedAt: Date.now(),
      }
    );
  }, [activeSlot, questions]);

  const populatedSlotIds = useMemo(
    () => getPopulatedSlotIds(slots, questions),
    [slots, questions]
  );

  const missingCount = slots.length - populatedSlotIds.length;

  const filteredSlots = useMemo(() => {
    return slots.filter((slot) => {
      const q = questions[slot.id];
      const hasContent = isQuestionPopulated(q);
      if (filterStatus === 'missing' && hasContent) return false;
      if (filterStatus === 'filled' && !hasContent) return false;
      if (slotSearch.trim()) {
        return slot.label.toLowerCase().includes(slotSearch.trim().toLowerCase());
      }
      return true;
    });
  }, [slots, questions, filterStatus, slotSearch]);

  const patchActiveQuestion = (patch: Partial<QuestionItem>) => {
    if (!activeSlot || !activeQuestion) return;
    onUpdateQuestion(activeSlot.id, {
      ...activeQuestion,
      ...patch,
      slotId: activeSlot.id,
      slotLabel: activeSlot.label,
      updatedAt: Date.now(),
    });
  };

  const handleSelectQuestionType = (nextType: QuestionType) => {
    if (!activeQuestion) return;
    const patch: Partial<QuestionItem> = { questionType: nextType };

    if (nextType === 'multiple_choice' && (!activeQuestion.options || activeQuestion.options.length < 2)) {
      const freshOpts = createBlankMcqOptions();
      patch.options = freshOpts;
      patch.correctOptionId = freshOpts[0].id;
    } else if (nextType === 'true_false' && typeof activeQuestion.trueFalseAnswer !== 'boolean') {
      patch.trueFalseAnswer = true;
      if (!activeQuestion.answerHtml) {
        patch.answerHtml = '<p>Đúng</p>';
      }
    } else if (nextType === 'ordering' && (!activeQuestion.orderingItems || activeQuestion.orderingItems.length < 2)) {
      patch.orderingItems = createBlankOrderingItems();
    } else if (nextType === 'challenge' && typeof activeQuestion.challengeTimeSec !== 'number') {
      patch.challengeTimeSec = 30;
    }

    patchActiveQuestion(patch);
  };

  const handleOptionTextChange = (optId: string, text: string) => {
    if (!activeQuestion) return;
    const nextOptions = (activeQuestion.options || createBlankMcqOptions()).map((o) =>
      o.id === optId ? { ...o, text } : o
    );
    const chosen = nextOptions.find((o) => o.id === activeQuestion.correctOptionId);
    patchActiveQuestion({
      options: nextOptions,
      answerHtml: chosen && chosen.text.trim() ? `<p>${chosen.label}. ${chosen.text.trim()}</p>` : activeQuestion.answerHtml,
    });
  };

  const handleSelectCorrectOption = (optId: string) => {
    if (!activeQuestion) return;
    const opts = activeQuestion.options || [];
    const chosen = opts.find((o) => o.id === optId);
    patchActiveQuestion({
      correctOptionId: optId,
      answerHtml: chosen
        ? `<p>${chosen.label}${chosen.text.trim() ? `. ${chosen.text.trim()}` : ''}</p>`
        : activeQuestion.answerHtml,
    });
  };

  const handleAddOption = () => {
    if (!activeQuestion) return;
    const current = activeQuestion.options || createBlankMcqOptions();
    if (current.length >= OPTION_LETTERS.length) return;
    const nextOpts = [
      ...current,
      { id: createId('opt'), label: OPTION_LETTERS[current.length], text: '' },
    ];
    patchActiveQuestion({ options: nextOpts });
  };

  const handleRemoveOption = (optId: string) => {
    if (!activeQuestion) return;
    const current = activeQuestion.options || [];
    if (current.length <= 2) return;
    const reindexed = current
      .filter((o) => o.id !== optId)
      .map((o, idx) => ({ ...o, label: OPTION_LETTERS[idx] }));
    const nextCorrect =
      activeQuestion.correctOptionId === optId ? reindexed[0]?.id : activeQuestion.correctOptionId;
    patchActiveQuestion({ options: reindexed, correctOptionId: nextCorrect });
  };

  const handleOrderingItemChange = (itemId: string, text: string) => {
    if (!activeQuestion) return;
    const nextItems = (activeQuestion.orderingItems || createBlankOrderingItems()).map((item) =>
      item.id === itemId ? { ...item, text } : item
    );
    patchActiveQuestion({ orderingItems: nextItems });
  };

  const handleMoveOrderingItem = (index: number, direction: -1 | 1) => {
    if (!activeQuestion) return;
    const items = [...(activeQuestion.orderingItems || [])];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const [moved] = items.splice(index, 1);
    items.splice(targetIdx, 0, moved);
    patchActiveQuestion({ orderingItems: items });
  };

  const handleAddOrderingItem = () => {
    if (!activeQuestion) return;
    const items = activeQuestion.orderingItems || createBlankOrderingItems();
    if (items.length >= 8) return;
    patchActiveQuestion({ orderingItems: [...items, { id: createId('ord'), text: '' }] });
  };

  const handleRemoveOrderingItem = (itemId: string) => {
    if (!activeQuestion) return;
    const items = activeQuestion.orderingItems || [];
    if (items.length <= 2) return;
    patchActiveQuestion({ orderingItems: items.filter((i) => i.id !== itemId) });
  };

  const handleFileUpload = (type: 'image' | 'audio' | 'video', file: File) => {
    setUploadError('');
    if (file.size > 15 * 1024 * 1024) {
      setUploadError(
        `Tệp "${file.name}" lớn hơn 15MB. Để lưu trữ mượt mà trên trình duyệt, vui lòng nén tệp nhỏ hơn hoặc dán đường dẫn URL.`
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const media: MediaAttachment = { type, src: result, name: file.name };
      patchActiveQuestion({ [type]: media });
    };
    reader.readAsDataURL(file);
  };

  const handleAttachMediaUrl = (type: 'image' | 'audio' | 'video') => {
    const raw = mediaUrlInputs[type].trim();
    if (!raw) return;
    patchActiveQuestion({ [type]: { type, src: raw, name: raw } });
    setMediaUrlInputs((prev) => ({ ...prev, [type]: '' }));
  };

  const handleCopyToSlot = () => {
    if (!activeQuestion || !copyTargetSlotId || copyTargetSlotId === activeSlot?.id) return;
    const targetSlot = slots.find((s) => s.id === copyTargetSlotId);
    if (!targetSlot) return;
    onUpdateQuestion(targetSlot.id, {
      ...activeQuestion,
      id: createId('q'),
      slotId: targetSlot.id,
      slotLabel: targetSlot.label,
      updatedAt: Date.now(),
    });
    setCopyTargetSlotId('');
  };

  if (slots.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">Chưa có ô nào trên vòng quay</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Hãy chuyển sang mục <strong>Thiết lập các ô</strong> để tạo các số trên vòng quay trước, hoặc dùng tính năng nhập hàng loạt từ Excel.
        </p>
        <button
          type="button"
          onClick={onOpenBulkImport}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Nhập từ Excel / Dán nội dung
        </button>
      </div>
    );
  }

  const activeType: QuestionType = activeQuestion?.questionType || 'open';

  return (
    <div className="space-y-4">
      {/* Validation & Bulk Import Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {missingCount > 0 ? (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Còn <span className="tabular-nums">{missingCount}</span> /{' '}
                <span className="tabular-nums">{slots.length}</span> số chưa có nội dung câu hỏi
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Đã nhập đầy đủ câu hỏi cho toàn bộ <span className="tabular-nums">{slots.length}</span> ô
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBulkImport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Nhập hàng loạt / Excel
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Slot Selector List */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={slotSearch}
              onChange={(e) => setSlotSearch(e.target.value)}
              placeholder="Tìm nhanh theo số..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Tất cả ({slots.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('missing')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'missing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Chưa có ({missingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('filled')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'filled' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Đã có ({slots.length - missingCount})
            </button>
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
            {filteredSlots.map((slot) => {
              const q = questions[slot.id];
              const isFilled = isQuestionPopulated(q);
              const qType = q?.questionType || 'open';
              const isSelected = activeSlot?.id === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={`w-full text-left px-3 py-3 flex items-center justify-between gap-3 rounded-xl transition-colors ${
                    isSelected ? 'bg-blue-50 text-blue-950' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <span
                      className={`inline-flex items-center justify-center min-w-[2.25rem] h-9 px-2 rounded-lg font-display font-bold text-sm tabular-nums ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {slot.label}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">Số {slot.label}</div>
                      <div
                        className={`text-xs flex items-center gap-1 mt-0.5 truncate ${
                          isFilled ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isFilled ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              Đã có · {QUESTION_TYPE_META[qType].shortLabel}
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Chưa có nội dung</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredSlots.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                Không có số nào phù hợp bộ lọc.
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col items-center space-y-2">
            <div className="w-full flex items-center justify-between text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Xem trước cánh hoa</span>
              <span className="tabular-nums font-semibold text-emerald-700">
                {populatedSlotIds.length}/{slots.length} ô nở hoa
              </span>
            </div>
            <WheelCanvas
              slots={slots}
              paletteId={paletteId}
              spinDurationSec={5}
              spinSpeed="normal"
              spinSoundEnabled={false}
              spinSoundStyle="classic_tick"
              isSpinning={false}
              onSpinComplete={() => {}}
              size={240}
              interactive={false}
              showCenterButton={false}
              populatedSlotIds={populatedSlotIds}
            />
          </div>
        </div>

        {/* Right: Active Slot Question Form */}
        {activeSlot && activeQuestion && (
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center min-w-[3rem] h-12 px-3 rounded-xl bg-blue-600 text-white font-display font-extrabold text-xl tabular-nums">
                  {activeSlot.label}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Câu hỏi cho ô số {activeSlot.label}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mọi thay đổi được tự động lưu ngay lập tức
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {slots.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={copyTargetSlotId}
                      onChange={(e) => setCopyTargetSlotId(e.target.value)}
                      className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                    >
                      <option value="">Sao chép sang số...</option>
                      {slots
                        .filter((s) => s.id !== activeSlot.id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            Số {s.label}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={!copyTargetSlotId}
                      onClick={handleCopyToSlot}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Sao chép
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onUpdateQuestion(activeSlot.id, null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa câu hỏi
                </button>
              </div>
            </div>

            {/* Question Type Dropdown List */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="question-type-select"
                  className="text-xs font-bold text-slate-800 whitespace-nowrap"
                >
                  Dạng câu hỏi tương tác
                </label>
                <select
                  id="question-type-select"
                  value={activeType}
                  onChange={(e) => handleSelectQuestionType(e.target.value as QuestionType)}
                  className="flex-1 min-w-[220px] sm:max-w-sm rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:border-blue-500"
                >
                  {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((qType) => (
                    <option key={qType} value={qType}>
                      {QUESTION_TYPE_META[qType].label}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-600">{QUESTION_TYPE_META[activeType].description}</p>
            </div>

            <RichTextEditor
              label={
                activeType === 'challenge'
                  ? 'Nội dung thử thách / Nhiệm vụ học tập'
                  : 'Nội dung câu hỏi / Đề bài'
              }
              contentKey={`${activeSlot.id}_content`}
              value={activeQuestion.contentHtml}
              onChange={(html) => patchActiveQuestion({ contentHtml: html })}
              placeholder={
                activeType === 'fill_blank'
                  ? 'Ví dụ: Thủ đô của nước Việt Nam là _____.'
                  : activeType === 'ordering'
                  ? 'Ví dụ: Hãy sắp xếp các sự kiện sau theo đúng trình tự thời gian...'
                  : 'Nhập câu hỏi, yêu cầu thảo luận hoặc công thức toán học...'
              }
              minHeightClass="min-h-[130px]"
            />

            {/* Type-Specific Interactive Answer Builder */}
            {activeType === 'multiple_choice' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Các phương án lựa chọn (bấm chọn phương án Đúng)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Học sinh có thể bấm trực tiếp vào đáp án trên màn hình trò chơi để chấm điểm ngay
                    </p>
                  </div>
                  {(activeQuestion.options?.length || 0) < OPTION_LETTERS.length && (
                    <button
                      type="button"
                      onClick={handleAddOption}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm lựa chọn
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {(activeQuestion.options || createBlankMcqOptions()).map((opt) => {
                    const isCorrect = activeQuestion.correctOptionId === opt.id;
                    return (
                      <div key={opt.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectCorrectOption(opt.id)}
                          title="Đánh dấu là đáp án đúng"
                          className={`w-9 h-9 rounded-xl font-display font-bold text-sm border transition-colors shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => handleOptionTextChange(opt.id, e.target.value)}
                          placeholder={`Nhập nội dung phương án ${opt.label}...`}
                          className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleSelectCorrectOption(opt.id)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap ${
                            isCorrect
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                          }`}
                        >
                          {isCorrect ? 'Đáp án đúng' : 'Chọn đúng'}
                        </button>
                        {(activeQuestion.options?.length || 0) > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOption(opt.id)}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa lựa chọn"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeType === 'true_false' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">Đáp án chính xác của nhận định</div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      patchActiveQuestion({ trueFalseAnswer: true, answerHtml: '<p>Đúng</p>' })
                    }
                    className={`py-3 px-4 rounded-xl border text-sm font-bold transition-all ${
                      (activeQuestion.trueFalseAnswer ?? true) === true
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ĐÚNG
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchActiveQuestion({ trueFalseAnswer: false, answerHtml: '<p>Sai</p>' })
                    }
                    className={`py-3 px-4 rounded-xl border text-sm font-bold transition-all ${
                      activeQuestion.trueFalseAnswer === false
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    SAI
                  </button>
                </div>
              </div>
            )}

            {activeType === 'fill_blank' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Đáp án đúng chính thức
                  </label>
                  <input
                    type="text"
                    value={activeQuestion.acceptedAnswers?.[0] || ''}
                    onChange={(e) => {
                      const primary = e.target.value;
                      const rest = (activeQuestion.acceptedAnswers || []).slice(1);
                      patchActiveQuestion({
                        acceptedAnswers: [primary, ...rest],
                        answerHtml: primary.trim() ? `<p>${primary.trim()}</p>` : '',
                      });
                    }}
                    placeholder="Nhập từ hoặc số cần điền..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Các cách trả lời đồng nghĩa khác (cách nhau bằng dấu phẩy, không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={(activeQuestion.acceptedAnswers || []).slice(1).join(', ')}
                    onChange={(e) => {
                      const primary = activeQuestion.acceptedAnswers?.[0] || '';
                      const extras = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter((s) => s.length > 0);
                      patchActiveQuestion({ acceptedAnswers: [primary, ...extras] });
                    }}
                    placeholder="Ví dụ: Ha Noi, Thủ đô Hà Nội..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {activeType === 'ordering' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Thứ tự đúng từ trên xuống dưới
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Khi quay vào ô này, các mục sẽ tự động xáo trộn để học sinh sắp xếp lại đúng thứ tự
                    </p>
                  </div>
                  {(activeQuestion.orderingItems?.length || 0) < 8 && (
                    <button
                      type="button"
                      onClick={handleAddOrderingItem}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm bước
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {(activeQuestion.orderingItems || createBlankOrderingItems()).map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-lg bg-blue-600 text-white font-display font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) => handleOrderingItemChange(item.id, e.target.value)}
                        placeholder={`Nội dung mục thứ ${idx + 1}...`}
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveOrderingItem(idx, -1)}
                        className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                        title="Đưa lên"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === (activeQuestion.orderingItems?.length || 0) - 1}
                        onClick={() => handleMoveOrderingItem(idx, 1)}
                        className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                        title="Đưa xuống"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {(activeQuestion.orderingItems?.length || 0) > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOrderingItem(item.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Xóa bước"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeType === 'challenge' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Timer className="w-5 h-5 text-blue-600 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Đồng hồ đếm ngược thử thách
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Hiển thị bộ đếm thời gian trực tiếp trên cửa sổ nhiệm vụ
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 15, 30, 45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => patchActiveQuestion({ challengeTimeSec: sec })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap tabular-nums ${
                        (activeQuestion.challengeTimeSec ?? 30) === sec
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sec === 0 ? 'Không giới hạn' : `${sec} giây`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(activeType === 'open' || activeType === 'challenge') && (
                <RichTextEditor
                  label="Đáp án / Kết quả mẫu (không bắt buộc)"
                  contentKey={`${activeSlot.id}_answer`}
                  value={activeQuestion.answerHtml || ''}
                  onChange={(html) => patchActiveQuestion({ answerHtml: html })}
                  placeholder="Nhập đáp án đúng hoặc tiêu chí hoàn thành..."
                  minHeightClass="min-h-[96px]"
                />
              )}

              <div className={activeType === 'open' || activeType === 'challenge' ? '' : 'md:col-span-2'}>
                <RichTextEditor
                  label="Giải thích đáp án (không bắt buộc)"
                  contentKey={`${activeSlot.id}_explanation`}
                  value={activeQuestion.explanationHtml || ''}
                  onChange={(html) => patchActiveQuestion({ explanationHtml: html })}
                  placeholder="Nhập phần gợi ý hoặc giải thích chi tiết..."
                  minHeightClass="min-h-[96px]"
                />
              </div>
            </div>

            {/* Multimedia attachments */}
            <div className="pt-4 border-t border-slate-100 space-y-4">
              <h4 className="text-sm font-bold text-slate-900">Tư liệu đa phương tiện (không bắt buộc)</h4>

              {uploadError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Image attachment */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <ImageIcon className="w-4 h-4 text-blue-600" />
                      Hình ảnh minh họa
                    </span>
                    {activeQuestion.image && (
                      <button
                        type="button"
                        onClick={() => patchActiveQuestion({ image: null })}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Gỡ bỏ
                      </button>
                    )}
                  </div>

                  {activeQuestion.image ? (
                    <img
                      src={activeQuestion.image.src}
                      alt={`Minh họa câu ${activeSlot.label}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-32 object-contain rounded-lg bg-slate-50 border border-slate-100"
                    />
                  ) : (
                    <div className="space-y-2">
                      <label className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Tải ảnh từ máy
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload('image', f);
                          }}
                        />
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="url"
                          value={mediaUrlInputs.image}
                          onChange={(e) =>
                            setMediaUrlInputs((p) => ({ ...p, image: e.target.value }))
                          }
                          placeholder="Hoặc dán URL ảnh..."
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAttachMediaUrl('image')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          Thêm
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Audio attachment */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Music className="w-4 h-4 text-emerald-600" />
                      Âm thanh
                    </span>
                    {activeQuestion.audio && (
                      <button
                        type="button"
                        onClick={() => patchActiveQuestion({ audio: null })}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Gỡ bỏ
                      </button>
                    )}
                  </div>

                  {activeQuestion.audio ? (
                    <div className="space-y-2">
                      <audio controls src={activeQuestion.audio.src} className="w-full h-9" />
                      {activeQuestion.audio.name && (
                        <p className="text-xs text-slate-500 truncate">{activeQuestion.audio.name}</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Tải tệp âm thanh
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload('audio', f);
                          }}
                        />
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="url"
                          value={mediaUrlInputs.audio}
                          onChange={(e) =>
                            setMediaUrlInputs((p) => ({ ...p, audio: e.target.value }))
                          }
                          placeholder="Hoặc dán URL audio..."
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAttachMediaUrl('audio')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          Thêm
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Video attachment */}
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Video className="w-4 h-4 text-violet-600" />
                      Video
                    </span>
                    {activeQuestion.video && (
                      <button
                        type="button"
                        onClick={() => patchActiveQuestion({ video: null })}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Gỡ bỏ
                      </button>
                    )}
                  </div>

                  {activeQuestion.video ? (
                    (() => {
                      const yt = extractYouTubeEmbedUrl(activeQuestion.video.src);
                      if (yt) {
                        return (
                          <iframe
                            src={yt}
                            title={`Video câu ${activeSlot.label}`}
                            className="w-full h-32 rounded-lg border border-slate-100"
                            allowFullScreen
                          />
                        );
                      }
                      return (
                        <video
                          controls
                          src={activeQuestion.video.src}
                          className="w-full h-32 rounded-lg bg-slate-900"
                        />
                      );
                    })()
                  ) : (
                    <div className="space-y-2">
                      <label className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Tải video từ máy
                        <input
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload('video', f);
                          }}
                        />
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="url"
                          value={mediaUrlInputs.video}
                          onChange={(e) =>
                            setMediaUrlInputs((p) => ({ ...p, video: e.target.value }))
                          }
                          placeholder="URL video / YouTube..."
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAttachMediaUrl('video')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          Thêm
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
