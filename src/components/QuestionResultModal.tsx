import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  PlusCircle,
  RotateCw,
  Square,
  Trash2,
  Undo2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  GameMode,
  QuestionItem,
  TeamItem,
  WheelSettings,
  WheelSlot,
  createId,
} from '../types/wheel';
import {
  SOUTHERN_VIETNAMESE_VOICES,
  buildAnswerFeedbackText,
  getVoiceById,
} from '../types/voices';
import {
  extractYouTubeEmbedUrl,
  getContrastTextColor,
  hasMeaningfulQuestionContent,
  prepareTextForSpeech,
} from '../utils/formatters';
import { speakWithAiVoice, stopAiSpeech } from '../utils/ttsClient';
import { RichContentRenderer } from './RichContentRenderer';
import { RichTextEditor } from './RichTextEditor';

interface QuestionResultModalProps {
  isOpen: boolean;
  slot: WheelSlot | null;
  sliceColor: string;
  question: QuestionItem | null;
  settings: WheelSettings;
  gameMode: GameMode;
  activeTeam: TeamItem | null;
  canSpinNext: boolean;
  isSlotRemoved?: boolean;
  onToggleSlotRemoved?: (slotId: string) => void;
  onClose: () => void;
  onSpinNext: () => void;
  onMarkOutcome: (outcome: 'correct' | 'wrong') => void;
  onQuickSaveQuestion: (question: QuestionItem) => void;
  onChangeVoice?: (voiceId: string) => void;
  onChangeAnswerVoice?: (voiceId: string) => void;
}

type TtsTarget = 'question' | 'answer' | 'explanation' | 'feedback';

export const QuestionResultModal: React.FC<QuestionResultModalProps> = ({
  isOpen,
  slot,
  sliceColor,
  question,
  settings,
  gameMode,
  activeTeam,
  canSpinNext,
  isSlotRemoved = false,
  onToggleSlotRemoved,
  onClose,
  onSpinNext,
  onMarkOutcome,
  onQuickSaveQuestion,
  onChangeVoice,
  onChangeAnswerVoice,
}) => {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [markedOutcome, setMarkedOutcome] = useState<'correct' | 'wrong' | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [isQuickEditing, setIsQuickEditing] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [draftAnswer, setDraftAnswer] = useState('');

  // AI Voice TTS State
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(settings.aiVoiceId || 'nu_mai');
  const [selectedAnswerVoiceId, setSelectedAnswerVoiceId] = useState<string>(
    settings.aiAnswerVoiceId || settings.aiVoiceId || 'nu_thao'
  );
  const [ttsTarget, setTtsTarget] = useState<TtsTarget | null>(null);
  const [ttsStatus, setTtsStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [ttsError, setTtsError] = useState('');

  useEffect(() => {
    setSelectedVoiceId(settings.aiVoiceId || 'nu_mai');
  }, [settings.aiVoiceId]);

  useEffect(() => {
    setSelectedAnswerVoiceId(settings.aiAnswerVoiceId || settings.aiVoiceId || 'nu_thao');
  }, [settings.aiAnswerVoiceId, settings.aiVoiceId]);

  const speakRawText = useCallback(
    async (target: TtsTarget, textToSpeak: string, voiceId: string, allowToggleStop = true) => {
      if (allowToggleStop && ttsStatus !== 'idle' && ttsTarget === target) {
        stopAiSpeech();
        setTtsStatus('idle');
        setTtsTarget(null);
        return;
      }

      const cleanText = textToSpeak.trim();
      if (!cleanText) {
        setTtsError('Không có nội dung chữ để đọc.');
        return;
      }

      setTtsError('');
      setTtsTarget(target);
      setTtsStatus('loading');
      try {
        await speakWithAiVoice({
          text: cleanText,
          voiceId,
          onStartPlay: () => setTtsStatus('playing'),
          onEnded: () => {
            setTtsStatus('idle');
            setTtsTarget(null);
          },
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setTtsStatus('idle');
        setTtsTarget(null);
        setTtsError(err instanceof Error ? err.message : 'Không thể đọc bằng giọng AI.');
      }
    },
    [ttsStatus, ttsTarget]
  );

  const handleSpeakHtml = useCallback(
    async (
      target: 'question' | 'answer' | 'explanation',
      htmlToRead: string,
      overrideVoiceId?: string,
      allowToggleStop = true
    ) => {
      const spokenText = prepareTextForSpeech(htmlToRead);
      if (!spokenText) {
        setTtsError('Không có nội dung chữ để đọc.');
        return;
      }

      const voiceToUse =
        overrideVoiceId || (target === 'question' ? selectedVoiceId : selectedAnswerVoiceId);

      const formatted =
        target === 'question' && slot
          ? `Câu hỏi số ${slot.label}. ${spokenText}`
          : target === 'answer'
          ? `Đáp án đúng là: ${spokenText}`
          : `Giải thích: ${spokenText}`;

      await speakRawText(target, formatted, voiceToUse, allowToggleStop);
    },
    [selectedVoiceId, selectedAnswerVoiceId, slot, speakRawText]
  );

  useEffect(() => {
    if (isOpen) {
      setShowAnswer(false);
      setShowExplanation(false);
      setMarkedOutcome(null);
      setFeedbackText('');
      setIsQuickEditing(false);
      setDraftContent(question?.contentHtml || '');
      setDraftAnswer(question?.answerHtml || '');
      setTtsError('');
      setTtsStatus('idle');
      setTtsTarget(null);
    } else {
      stopAiSpeech();
    }
    return () => {
      stopAiSpeech();
    };
  }, [isOpen, slot?.id, question]);

  // Auto-read question when modal opens if enabled
  useEffect(() => {
    if (
      isOpen &&
      (settings.aiVoiceEnabled ?? true) &&
      settings.autoReadQuestion &&
      question &&
      hasMeaningfulQuestionContent(question.contentHtml)
    ) {
      void handleSpeakHtml('question', question.contentHtml, settings.aiVoiceId || 'nu_mai', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, slot?.id]);

  if (!isOpen || !slot) return null;

  const badgeTextColor = getContrastTextColor(sliceColor);
  const hasQuestion = hasMeaningfulQuestionContent(question?.contentHtml);
  const hasAnswer = hasMeaningfulQuestionContent(question?.answerHtml);
  const hasExplanation = hasMeaningfulQuestionContent(question?.explanationHtml);
  const aiVoiceAllowed = settings.aiVoiceEnabled ?? true;
  const activeQuestionVoice = getVoiceById(selectedVoiceId);
  const activeAnswerVoice = getVoiceById(selectedAnswerVoiceId);
  const femaleVoices = SOUTHERN_VIETNAMESE_VOICES.filter((v) => v.gender === 'female');
  const maleVoices = SOUTHERN_VIETNAMESE_VOICES.filter((v) => v.gender === 'male');

  const handleToggleShowAnswer = () => {
    const nextShow = !showAnswer;
    setShowAnswer(nextShow);

    if (
      nextShow &&
      aiVoiceAllowed &&
      (settings.autoReadAnswer ?? true) &&
      hasAnswer &&
      question?.answerHtml
    ) {
      void handleSpeakHtml('answer', question.answerHtml, activeAnswerVoice.id, false);
    }
  };

  const handleMark = (outcome: 'correct' | 'wrong') => {
    if (markedOutcome !== null) return;
    setMarkedOutcome(outcome);
    onMarkOutcome(outcome);

    const spokenAns = hasAnswer ? prepareTextForSpeech(question?.answerHtml || '') : '';
    const message = buildAnswerFeedbackText({
      outcome,
      teamName: gameMode === 'teams' ? activeTeam?.name : null,
      spokenAnswer: spokenAns,
      includeAnswer: showAnswer && hasAnswer,
    });
    setFeedbackText(message);

    if (aiVoiceAllowed && (settings.autoReadFeedback ?? true)) {
      void speakRawText('feedback', message, activeAnswerVoice.id, false);
    }
  };

  const handleSaveQuickQuestion = () => {
    const newQuestion: QuestionItem = {
      id: question?.id || createId('q'),
      slotId: slot.id,
      slotLabel: slot.label,
      contentHtml: draftContent,
      answerHtml: draftAnswer,
      explanationHtml: question?.explanationHtml || '',
      image: question?.image || null,
      audio: question?.audio || null,
      video: question?.video || null,
      updatedAt: Date.now(),
    };
    onQuickSaveQuestion(newQuestion);
    setIsQuickEditing(false);
  };

  const renderVoiceOptions = () => (
    <>
      <optgroup label="Giọng Nữ (Miền Nam)">
        {femaleVoices.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="Giọng Nam (Miền Nam)">
        {maleVoices.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </optgroup>
    </>
  );

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden my-auto"
        >
          {/* Winning Number Hero Header */}
          <div
            className="px-6 py-5 flex items-center justify-between gap-4"
            style={{ backgroundColor: sliceColor, color: badgeTextColor }}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="bg-white/20 backdrop-blur-xs rounded-2xl px-5 py-2.5 text-center border border-white/30 shrink-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider opacity-90">
                  Số được chọn
                </div>
                <div className="text-4xl sm:text-5xl font-display font-extrabold tabular-nums leading-tight">
                  {slot.label}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-xs font-semibold opacity-90">Kết quả vòng hoa kiến thức</div>
                <h2 className="text-xl sm:text-2xl font-display font-bold truncate">
                  Câu hỏi ô số {slot.label}
                </h2>
                {gameMode === 'teams' && activeTeam && (
                  <div className="text-xs font-semibold mt-1 opacity-95">
                    Lượt của: {activeTeam.name}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-black/15 hover:bg-black/25 transition-colors shrink-0"
              aria-label="Đóng cửa sổ câu hỏi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Question Body */}
          <div className="p-6 sm:p-7 space-y-5 max-h-[65vh] overflow-y-auto">
            {isQuickEditing ? (
              <div className="space-y-4">
                <RichTextEditor
                  label={`Bổ sung câu hỏi cho số ${slot.label}`}
                  contentKey={`quick_${slot.id}`}
                  value={draftContent}
                  onChange={setDraftContent}
                  placeholder="Nhập nội dung câu hỏi..."
                />
                <RichTextEditor
                  label="Đáp án (không bắt buộc)"
                  contentKey={`quick_ans_${slot.id}`}
                  value={draftAnswer}
                  onChange={setDraftAnswer}
                  placeholder="Nhập đáp án..."
                  minHeightClass="min-h-[84px]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsQuickEditing(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveQuickQuestion}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    <Check className="w-4 h-4" />
                    Lưu câu hỏi
                  </button>
                </div>
              </div>
            ) : hasQuestion && question ? (
              <div className="space-y-5">
                {/* AI Southern Vietnamese Voice Reader Bar */}
                {aiVoiceAllowed && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
                        Giọng đọc câu hỏi:
                      </span>
                      <select
                        value={activeQuestionVoice.id}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSelectedVoiceId(nextId);
                          onChangeVoice?.(nextId);
                        }}
                        aria-label="Chọn giọng đọc câu hỏi miền Nam"
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
                      >
                        {renderVoiceOptions()}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSpeakHtml('question', question.contentHtml)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        ttsTarget === 'question' && ttsStatus === 'playing'
                          ? 'bg-red-600 text-white hover:bg-red-700'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {ttsTarget === 'question' && ttsStatus === 'loading' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Đang tạo giọng đọc...
                        </>
                      ) : ttsTarget === 'question' && ttsStatus === 'playing' ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Dừng đọc
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Đọc câu hỏi
                        </>
                      )}
                    </button>
                  </div>
                )}

                {ttsError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700">
                    {ttsError}
                  </div>
                )}

                <div className="text-lg sm:text-xl text-slate-900 font-medium leading-relaxed">
                  <RichContentRenderer html={question.contentHtml} />
                </div>

                {/* Media attachments */}
                {question.image && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 p-2 flex justify-center">
                    <img
                      src={question.image.src}
                      alt={`Hình minh họa số ${slot.label}`}
                      referrerPolicy="no-referrer"
                      className="max-h-72 rounded-xl object-contain"
                    />
                  </div>
                )}

                {question.audio && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="text-xs font-semibold text-slate-600 mb-2">
                      Âm thanh đính kèm {question.audio.name ? `· ${question.audio.name}` : ''}
                    </div>
                    <audio controls src={question.audio.src} className="w-full" />
                  </div>
                )}

                {question.video && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950">
                    {(() => {
                      const yt = extractYouTubeEmbedUrl(question.video.src);
                      if (yt) {
                        return (
                          <iframe
                            src={yt}
                            title={`Video câu ${slot.label}`}
                            className="w-full aspect-video"
                            allowFullScreen
                          />
                        );
                      }
                      return (
                        <video
                          controls
                          src={question.video.src}
                          className="w-full max-h-80 mx-auto"
                        />
                      );
                    })()}
                  </div>
                )}

                {/* Answer Reveal + Southern Vietnamese AI Feedback Voice */}
                {showAnswer && settings.showAnswerButton && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đáp án</span>
                      </div>
                      {hasAnswer && aiVoiceAllowed && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={activeAnswerVoice.id}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setSelectedAnswerVoiceId(nextId);
                              onChangeAnswerVoice?.(nextId);
                            }}
                            aria-label="Chọn giọng phản hồi đáp án miền Nam"
                            className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs font-semibold text-emerald-900 focus:outline-none focus:border-emerald-500"
                          >
                            {renderVoiceOptions()}
                          </select>

                          <button
                            type="button"
                            onClick={() => void handleSpeakHtml('answer', question.answerHtml || '')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            {ttsTarget === 'answer' && ttsStatus === 'loading' ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Đang tải...
                              </>
                            ) : ttsTarget === 'answer' && ttsStatus === 'playing' ? (
                              <>
                                <Square className="w-3 h-3 fill-current text-red-600" />
                                Dừng đọc
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" />
                                Đọc đáp án
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                    {hasAnswer ? (
                      <RichContentRenderer
                        html={question.answerHtml || ''}
                        className="text-base font-semibold text-emerald-950"
                      />
                    ) : (
                      <p className="text-sm text-emerald-800 italic">
                        Giáo viên chưa nhập đáp án cho câu hỏi này.
                      </p>
                    )}
                  </motion.div>
                )}

                {/* Explanation Reveal */}
                {showExplanation && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-blue-50 border border-blue-200 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-blue-800">
                        <BookOpen className="w-4 h-4" />
                        <span>Giải thích</span>
                      </div>
                      {hasExplanation && aiVoiceAllowed && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSpeakHtml('explanation', question.explanationHtml || '')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                        >
                          {ttsTarget === 'explanation' && ttsStatus === 'loading' ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Đang tải...
                            </>
                          ) : ttsTarget === 'explanation' && ttsStatus === 'playing' ? (
                            <>
                              <Square className="w-3 h-3 fill-current text-red-600" />
                              Dừng đọc
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" />
                              Đọc giải thích
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {hasExplanation ? (
                      <RichContentRenderer
                        html={question.explanationHtml || ''}
                        className="text-sm sm:text-base text-blue-950"
                      />
                    ) : (
                      <p className="text-sm text-blue-800 italic">
                        Không có phần giải thích chi tiết cho câu hỏi này.
                      </p>
                    )}
                  </motion.div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">
                  Số {slot.label} chưa có nội dung câu hỏi
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Giáo viên có thể đặt câu hỏi trực tiếp bằng lời hoặc bổ sung nội dung ngay cho ô số này.
                </p>
                <button
                  type="button"
                  onClick={() => setIsQuickEditing(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700"
                >
                  <PlusCircle className="w-4 h-4" />
                  Bổ sung câu hỏi ngay
                </button>
              </div>
            )}

            {/* AI Answer Evaluation Feedback Card */}
            {markedOutcome !== null && feedbackText && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  markedOutcome === 'correct'
                    ? 'bg-emerald-50/90 border-emerald-200'
                    : 'bg-amber-50/90 border-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-1.5 text-xs font-bold ${
                      markedOutcome === 'correct' ? 'text-emerald-800' : 'text-amber-900'
                    }`}
                  >
                    <MessageSquareHeart className="w-4 h-4" />
                    <span>Phản hồi Đáp án ({activeAnswerVoice.label})</span>
                  </div>

                  {aiVoiceAllowed && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={activeAnswerVoice.id}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSelectedAnswerVoiceId(nextId);
                          onChangeAnswerVoice?.(nextId);
                        }}
                        aria-label="Đổi giọng AI phản hồi đáp án"
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                      >
                        {renderVoiceOptions()}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          void speakRawText('feedback', feedbackText, activeAnswerVoice.id)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                      >
                        {ttsTarget === 'feedback' && ttsStatus === 'loading' ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                            Đang tải...
                          </>
                        ) : ttsTarget === 'feedback' && ttsStatus === 'playing' ? (
                          <>
                            <Square className="w-3 h-3 fill-current text-red-600" />
                            Dừng đọc
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3 text-blue-600" />
                            Đọc phản hồi
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-sm font-medium text-slate-800 leading-relaxed">{feedbackText}</p>
              </motion.div>
            )}
          </div>

          {/* Footer Action Controls */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {/* Reveal & Score Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {hasQuestion && settings.showAnswerButton && (
                <button
                  type="button"
                  onClick={handleToggleShowAnswer}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                    showAnswer
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {showAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {showAnswer ? 'ẨN ĐÁP ÁN' : 'HIỆN ĐÁP ÁN'}
                </button>
              )}

              {hasQuestion && hasExplanation && (
                <button
                  type="button"
                  onClick={() => setShowExplanation((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                    showExplanation
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                  GIẢI THÍCH
                </button>
              )}

              {/* Scoring & Answer Feedback buttons */}
              {(gameMode === 'teams' ||
                gameMode === 'quick_quiz' ||
                gameMode === 'individual' ||
                gameMode === 'class') && (
                <div className="flex items-center gap-1.5 pl-1">
                  <button
                    type="button"
                    disabled={markedOutcome !== null}
                    onClick={() => handleMark('correct')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      markedOutcome === 'correct'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-45'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Đúng
                    {gameMode === 'teams' ? ` (+${settings.pointsPerCorrect})` : ''}
                  </button>
                  <button
                    type="button"
                    disabled={markedOutcome !== null}
                    onClick={() => handleMark('wrong')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      markedOutcome === 'wrong'
                        ? 'bg-red-600 text-white'
                        : 'bg-red-50 text-red-800 border border-red-200 hover:bg-red-100 disabled:opacity-45'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    Chưa đúng
                    {gameMode === 'teams' && settings.enablePenalty
                      ? ` (-${settings.pointsPenalty})`
                      : ''}
                  </button>
                </div>
              )}
            </div>

            {/* Keep/Remove Toggle, Close & Spin Next */}
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {onToggleSlotRemoved && (
                <button
                  type="button"
                  onClick={() => onToggleSlotRemoved(slot.id)}
                  title={
                    isSlotRemoved
                      ? 'Câu này đang được loại bỏ khỏi vòng hoa. Bấm để giữ lại.'
                      : 'Câu này đang được giữ lại trên vòng hoa. Bấm để loại bỏ.'
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSlotRemoved
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isSlotRemoved ? (
                    <>
                      <Undo2 className="w-3.5 h-3.5" />
                      Giữ lại câu này
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5 text-slate-500" />
                      Loại bỏ câu này
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                ĐÓNG
              </button>
              {canSpinNext && (
                <button
                  type="button"
                  onClick={onSpinNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-bold hover:bg-blue-700 whitespace-nowrap"
                >
                  <RotateCw className="w-4 h-4" />
                  QUAY TIẾP
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
