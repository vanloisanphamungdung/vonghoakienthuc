import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  RotateCw,
  Send,
  Square,
  Timer,
  Trash2,
  Undo2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  GameMode,
  OrderingItem,
  QUESTION_TYPE_META,
  QuestionItem,
  QuestionType,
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
  buildAnswerSpeechText,
  buildQuestionSpeechText,
  extractYouTubeEmbedUrl,
  getContrastTextColor,
  hasMeaningfulQuestionContent,
  isQuestionPopulated,
  normalizeAnswerCompare,
  prepareTextForSpeech,
  stripHtmlToText,
} from '../utils/formatters';
import { soundEngine } from '../utils/sound';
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

function shuffleOrderingItems(items: OrderingItem[]): OrderingItem[] {
  if (items.length <= 1) return [...items];
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const sameOrder = copy.every((item, idx) => item.id === items[idx].id);
  if (sameOrder && copy.length >= 2) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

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
  const [draftType, setDraftType] = useState<QuestionType>('open');
  const [draftContent, setDraftContent] = useState('');
  const [draftAnswer, setDraftAnswer] = useState('');

  // Interactive Question States
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedTrueFalse, setSelectedTrueFalse] = useState<boolean | null>(null);
  const [fillInput, setFillInput] = useState('');
  const [fillChecked, setFillChecked] = useState<boolean | null>(null);
  const [orderingDraft, setOrderingDraft] = useState<OrderingItem[]>([]);
  const [orderingChecked, setOrderingChecked] = useState<boolean | null>(null);

  // Challenge Countdown Timer State
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);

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

  // Smoothly duck background music when AI voice is active
  useEffect(() => {
    soundEngine.setBgmDucking(ttsStatus !== 'idle');
    return () => {
      soundEngine.setBgmDucking(false);
    };
  }, [ttsStatus]);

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

  const handleSpeakQuestion = useCallback(
    async (q: QuestionItem, overrideVoiceId?: string, allowToggleStop = true) => {
      if (!slot) return;
      const formatted = buildQuestionSpeechText(slot.label, q);
      if (!formatted.trim()) {
        setTtsError('Không có nội dung chữ để đọc.');
        return;
      }
      const voiceToUse = overrideVoiceId || selectedVoiceId;
      await speakRawText('question', formatted, voiceToUse, allowToggleStop);
    },
    [selectedVoiceId, slot, speakRawText]
  );

  const handleSpeakAnswer = useCallback(
    async (q: QuestionItem, overrideVoiceId?: string, allowToggleStop = true) => {
      const spokenText = buildAnswerSpeechText(q);
      if (!spokenText) {
        setTtsError('Không có nội dung đáp án để đọc.');
        return;
      }
      const voiceToUse = overrideVoiceId || selectedAnswerVoiceId;
      await speakRawText('answer', `Đáp án đúng là: ${spokenText}`, voiceToUse, allowToggleStop);
    },
    [selectedAnswerVoiceId, speakRawText]
  );

  const handleSpeakExplanation = useCallback(
    async (htmlToRead: string) => {
      const spokenText = prepareTextForSpeech(htmlToRead);
      if (!spokenText) {
        setTtsError('Không có nội dung giải thích để đọc.');
        return;
      }
      await speakRawText('explanation', `Giải thích: ${spokenText}`, selectedAnswerVoiceId, true);
    },
    [selectedAnswerVoiceId, speakRawText]
  );

  useEffect(() => {
    if (isOpen) {
      setShowAnswer(false);
      setShowExplanation(false);
      setMarkedOutcome(null);
      setFeedbackText('');
      setIsQuickEditing(false);
      setDraftType(question?.questionType || 'open');
      setDraftContent(question?.contentHtml || '');
      setDraftAnswer(question?.answerHtml || '');
      setSelectedOptionId(null);
      setSelectedTrueFalse(null);
      setFillInput('');
      setFillChecked(null);
      const validOrderItems = (question?.orderingItems || []).filter((i) => i.text.trim().length > 0);
      setOrderingDraft(shuffleOrderingItems(validOrderItems));
      setOrderingChecked(null);
      setTimerSecondsLeft(question?.challengeTimeSec || 0);
      setTimerRunning(false);
      setTtsError('');
      setTtsStatus('idle');
      setTtsTarget(null);
    } else {
      stopAiSpeech();
      setTimerRunning(false);
    }
    return () => {
      stopAiSpeech();
    };
  }, [isOpen, slot?.id, question]);

  // Challenge countdown tick
  useEffect(() => {
    if (!isOpen || !timerRunning) return;
    if (timerSecondsLeft <= 0) {
      setTimerRunning(false);
      soundEngine.playTimerDone();
      return;
    }
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        if (next > 0 && next <= 5) {
          soundEngine.playTimerTick();
        } else if (next === 0) {
          soundEngine.playTimerDone();
          setTimerRunning(false);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, timerRunning, timerSecondsLeft]);

  // Auto-read question when modal opens if enabled
  useEffect(() => {
    if (
      isOpen &&
      (settings.aiVoiceEnabled ?? true) &&
      settings.autoReadQuestion &&
      question &&
      isQuestionPopulated(question)
    ) {
      void handleSpeakQuestion(question, settings.aiVoiceId || 'nu_mai', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, slot?.id]);

  if (!isOpen || !slot) return null;

  const badgeTextColor = getContrastTextColor(sliceColor);
  const hasQuestion = isQuestionPopulated(question);
  const questionType: QuestionType = question?.questionType || 'open';
  const computedAnswerSpeech = question ? buildAnswerSpeechText(question) : '';
  const hasAnswer = hasMeaningfulQuestionContent(question?.answerHtml) || computedAnswerSpeech.length > 0;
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
      question
    ) {
      void handleSpeakAnswer(question, activeAnswerVoice.id, false);
    }
  };

  const handleMark = (outcome: 'correct' | 'wrong', forceIncludeAnswer = false) => {
    if (markedOutcome !== null) return;
    setMarkedOutcome(outcome);
    onMarkOutcome(outcome);

    const spokenAns = question ? buildAnswerSpeechText(question) : '';
    const message = buildAnswerFeedbackText({
      outcome,
      teamName: gameMode === 'teams' ? activeTeam?.name : null,
      spokenAnswer: spokenAns,
      includeAnswer: (showAnswer || forceIncludeAnswer) && spokenAns.length > 0,
    });
    setFeedbackText(message);

    if (aiVoiceAllowed && (settings.autoReadFeedback ?? true)) {
      void speakRawText('feedback', message, activeAnswerVoice.id, false);
    }
  };

  const handleChooseMcqOption = (optId: string) => {
    if (!question || selectedOptionId !== null) return;
    setSelectedOptionId(optId);
    const isCorrect = optId === question.correctOptionId;
    setShowAnswer(true);
    handleMark(isCorrect ? 'correct' : 'wrong', true);
  };

  const handleChooseTrueFalse = (choice: boolean) => {
    if (!question || selectedTrueFalse !== null) return;
    setSelectedTrueFalse(choice);
    const expected = question.trueFalseAnswer ?? true;
    const isCorrect = choice === expected;
    setShowAnswer(true);
    handleMark(isCorrect ? 'correct' : 'wrong', true);
  };

  const handleCheckFillBlank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || fillChecked !== null || !fillInput.trim()) return;
    const normalizedUser = normalizeAnswerCompare(fillInput);
    const validPool = [
      ...(question.acceptedAnswers || []),
      stripHtmlToText(question.answerHtml || ''),
    ]
      .map(normalizeAnswerCompare)
      .filter((s) => s.length > 0);
    const isCorrect = validPool.includes(normalizedUser);
    setFillChecked(isCorrect);
    setShowAnswer(true);
    handleMark(isCorrect ? 'correct' : 'wrong', true);
  };

  const handleMoveOrderItem = (index: number, dir: -1 | 1) => {
    if (orderingChecked !== null) return;
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= orderingDraft.length) return;
    const next = [...orderingDraft];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setOrderingDraft(next);
  };

  const handleCheckOrdering = () => {
    if (!question || orderingChecked !== null) return;
    const expectedOrder = (question.orderingItems || []).filter((i) => i.text.trim().length > 0);
    const isCorrect =
      orderingDraft.length === expectedOrder.length &&
      orderingDraft.every((item, idx) => item.id === expectedOrder[idx]?.id);
    setOrderingChecked(isCorrect);
    setShowAnswer(true);
    handleMark(isCorrect ? 'correct' : 'wrong', true);
  };

  const handleSaveQuickQuestion = () => {
    const newQuestion: QuestionItem = {
      id: question?.id || createId('q'),
      slotId: slot.id,
      slotLabel: slot.label,
      questionType: draftType,
      contentHtml: draftContent,
      answerHtml: draftAnswer,
      explanationHtml: question?.explanationHtml || '',
      acceptedAnswers:
        draftType === 'fill_blank' && stripHtmlToText(draftAnswer)
          ? [stripHtmlToText(draftAnswer)]
          : question?.acceptedAnswers,
      trueFalseAnswer:
        draftType === 'true_false'
          ? !stripHtmlToText(draftAnswer).toLowerCase().includes('sai')
          : question?.trueFalseAnswer,
      challengeTimeSec: draftType === 'challenge' ? 30 : question?.challengeTimeSec,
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

  const validMcqOptions = (question?.options || []).filter((o) => o.text.trim().length > 0);
  const validOrderingExpected = (question?.orderingItems || []).filter(
    (i) => i.text.trim().length > 0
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
                <div className="text-xs font-semibold opacity-90">
                  {hasQuestion
                    ? `${QUESTION_TYPE_META[questionType].label} · Vòng hoa kiến thức`
                    : 'Kết quả vòng hoa kiến thức'}
                </div>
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
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Dạng câu hỏi
                  </label>
                  <select
                    value={draftType}
                    onChange={(e) => setDraftType(e.target.value as QuestionType)}
                    className="w-full sm:w-auto rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
                  >
                    {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((qt) => (
                      <option key={qt} value={qt}>
                        {QUESTION_TYPE_META[qt].label}
                      </option>
                    ))}
                  </select>
                </div>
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
                      onClick={() => void handleSpeakQuestion(question)}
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

                {hasMeaningfulQuestionContent(question.contentHtml) && (
                  <div className="text-lg sm:text-xl text-slate-900 font-medium leading-relaxed">
                    <RichContentRenderer html={question.contentHtml} />
                  </div>
                )}

                {/* Interactive Controls for Multiple Choice */}
                {questionType === 'multiple_choice' && validMcqOptions.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {validMcqOptions.map((opt) => {
                      const isChosen = selectedOptionId === opt.id;
                      const isCorrectOption = opt.id === question.correctOptionId;
                      const revealed = selectedOptionId !== null || showAnswer;

                      let cardStyle =
                        'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-slate-900';
                      let badgeStyle = 'bg-slate-100 text-slate-700';

                      if (revealed && isCorrectOption) {
                        cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                        badgeStyle = 'bg-emerald-600 text-white';
                      } else if (isChosen && !isCorrectOption) {
                        cardStyle = 'border-red-400 bg-red-50 text-red-950';
                        badgeStyle = 'bg-red-600 text-white';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedOptionId !== null}
                          onClick={() => handleChooseMcqOption(opt.id)}
                          className={`rounded-2xl border-2 p-3.5 text-left flex items-center gap-3 transition-all ${cardStyle}`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl font-display font-extrabold text-sm flex items-center justify-center shrink-0 ${badgeStyle}`}
                          >
                            {opt.label}
                          </span>
                          <span className="flex-1 text-sm sm:text-base font-semibold leading-snug">
                            {opt.text}
                          </span>
                          {revealed && isCorrectOption && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                          {isChosen && !isCorrectOption && (
                            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Interactive Controls for True / False */}
                {questionType === 'true_false' && (
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { val: true, label: 'ĐÚNG' },
                      { val: false, label: 'SAI' },
                    ].map((btn) => {
                      const expected = question.trueFalseAnswer ?? true;
                      const isChosen = selectedTrueFalse === btn.val;
                      const revealed = selectedTrueFalse !== null || showAnswer;
                      const isCorrectChoice = btn.val === expected;

                      let cls =
                        'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-slate-900';
                      if (revealed && isCorrectChoice) {
                        cls = 'border-emerald-500 bg-emerald-600 text-white';
                      } else if (isChosen && !isCorrectChoice) {
                        cls = 'border-red-500 bg-red-600 text-white';
                      }

                      return (
                        <button
                          key={String(btn.val)}
                          type="button"
                          disabled={selectedTrueFalse !== null}
                          onClick={() => handleChooseTrueFalse(btn.val)}
                          className={`rounded-2xl border-2 py-4 px-5 font-display text-lg font-extrabold flex items-center justify-center gap-2 transition-all ${cls}`}
                        >
                          {btn.val ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            <XCircle className="w-5 h-5" />
                          )}
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Interactive Controls for Fill in the Blank */}
                {questionType === 'fill_blank' && (
                  <form onSubmit={handleCheckFillBlank} className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        disabled={fillChecked !== null}
                        value={fillInput}
                        onChange={(e) => setFillInput(e.target.value)}
                        placeholder="Nhập đáp án của học sinh..."
                        className={`flex-1 min-w-[200px] rounded-xl border-2 px-4 py-3 text-base font-semibold focus:outline-none ${
                          fillChecked === true
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : fillChecked === false
                            ? 'border-red-400 bg-red-50 text-red-950'
                            : 'border-slate-200 bg-white focus:border-blue-500'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={fillChecked !== null || !fillInput.trim()}
                        className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-45 whitespace-nowrap"
                      >
                        <Send className="w-4 h-4" />
                        Kiểm tra đáp án
                      </button>
                    </div>
                  </form>
                )}

                {/* Interactive Controls for Ordering */}
                {questionType === 'ordering' && orderingDraft.length > 0 && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        Sắp xếp các bước theo thứ tự đúng (dùng nút mũi tên để di chuyển):
                      </span>
                      <button
                        type="button"
                        disabled={orderingChecked !== null}
                        onClick={handleCheckOrdering}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-45 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Kiểm tra thứ tự
                      </button>
                    </div>

                    <div className="space-y-2">
                      {orderingDraft.map((item, idx) => {
                        const expectedId = validOrderingExpected[idx]?.id;
                        const isPositionRight = orderingChecked !== null && item.id === expectedId;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                              orderingChecked === null
                                ? 'bg-white border-slate-200'
                                : isPositionRight
                                ? 'bg-emerald-50 border-emerald-300'
                                : 'bg-red-50 border-red-300'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg font-display font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                                  orderingChecked === null
                                    ? 'bg-slate-800 text-white'
                                    : isPositionRight
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {item.text}
                              </span>
                            </div>

                            {orderingChecked === null && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveOrderItem(idx, -1)}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                                  title="Chuyển lên"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === orderingDraft.length - 1}
                                  onClick={() => handleMoveOrderItem(idx, 1)}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                                  title="Chuyển xuống"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Countdown Timer for Challenge Type */}
                {questionType === 'challenge' && (question.challengeTimeSec ?? 0) > 0 && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Timer
                        className={`w-6 h-6 ${
                          timerSecondsLeft <= 5 && timerRunning ? 'text-red-600' : 'text-amber-700'
                        }`}
                      />
                      <div>
                        <div className="text-xs font-bold text-amber-900">
                          Thời gian thực hiện thử thách
                        </div>
                        <div
                          className={`text-3xl font-display font-extrabold tabular-nums ${
                            timerSecondsLeft === 0
                              ? 'text-red-600'
                              : timerSecondsLeft <= 5
                              ? 'text-red-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0')}:
                          {String(timerSecondsLeft % 60).padStart(2, '0')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={timerSecondsLeft === 0}
                        onClick={() => setTimerRunning((r) => !r)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors whitespace-nowrap disabled:opacity-45 ${
                          timerRunning
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        {timerRunning ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            Tạm dừng
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            Bắt đầu đếm ngược
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerSecondsLeft(question.challengeTimeSec || 0);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Đặt lại
                      </button>
                    </div>
                  </div>
                )}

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
                            onClick={() => void handleSpeakAnswer(question)}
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
                    {questionType === 'ordering' && validOrderingExpected.length > 0 ? (
                      <ol className="list-decimal list-inside space-y-1 text-sm sm:text-base font-semibold text-emerald-950">
                        {validOrderingExpected.map((step) => (
                          <li key={step.id}>{step.text}</li>
                        ))}
                      </ol>
                    ) : hasMeaningfulQuestionContent(question.answerHtml) ? (
                      <RichContentRenderer
                        html={question.answerHtml || ''}
                        className="text-base font-semibold text-emerald-950"
                      />
                    ) : computedAnswerSpeech ? (
                      <p className="text-base font-semibold text-emerald-950">
                        {computedAnswerSpeech}
                      </p>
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
                            void handleSpeakExplanation(question.explanationHtml || '')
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
