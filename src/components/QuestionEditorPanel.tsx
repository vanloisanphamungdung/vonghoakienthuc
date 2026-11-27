import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Image as ImageIcon,
  Music,
  Search,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  MediaAttachment,
  QuestionItem,
  WheelSlot,
  createId,
} from '../types/wheel';
import {
  extractYouTubeEmbedUrl,
  getPopulatedSlotIds,
  hasMeaningfulQuestionContent,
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
      const hasContent =
        hasMeaningfulQuestionContent(q?.contentHtml) ||
        Boolean(q?.image || q?.audio || q?.video);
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
              const isFilled =
                hasMeaningfulQuestionContent(q?.contentHtml) ||
                Boolean(q?.image || q?.audio || q?.video);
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
                        className={`text-xs flex items-center gap-1 mt-0.5 ${
                          isFilled ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isFilled ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Đã có câu hỏi</span>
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Sao chép
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onUpdateQuestion(activeSlot.id, null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa câu hỏi
                </button>
              </div>
            </div>

            <RichTextEditor
              label="Nội dung câu hỏi / Nhiệm vụ học tập"
              contentKey={`${activeSlot.id}_content`}
              value={activeQuestion.contentHtml}
              onChange={(html) => patchActiveQuestion({ contentHtml: html })}
              placeholder="Nhập câu hỏi, yêu cầu thảo luận hoặc công thức toán học..."
              minHeightClass="min-h-[140px]"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <RichTextEditor
                label="Đáp án (không bắt buộc)"
                contentKey={`${activeSlot.id}_answer`}
                value={activeQuestion.answerHtml || ''}
                onChange={(html) => patchActiveQuestion({ answerHtml: html })}
                placeholder="Nhập đáp án đúng..."
                minHeightClass="min-h-[96px]"
              />

              <RichTextEditor
                label="Giải thích đáp án (không bắt buộc)"
                contentKey={`${activeSlot.id}_explanation`}
                value={activeQuestion.explanationHtml || ''}
                onChange={(html) => patchActiveQuestion({ explanationHtml: html })}
                placeholder="Nhập phần gợi ý hoặc giải thích chi tiết..."
                minHeightClass="min-h-[96px]"
              />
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
