import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Edit3,
  Maximize2,
  Minimize2,
  Music,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BGM_STYLE_OPTIONS,
  BgmStyle,
  GAME_MODE_LABELS,
  GameMode,
  QuestionItem,
  STAGE_BACKGROUNDS,
  SpinHistoryRecord,
  TEAM_COLORS,
  TeamItem,
  WheelProject,
  WheelSettings,
  WheelSlot,
  createId,
} from '../types/wheel';
import { getPopulatedSlotIds, stripHtmlToText } from '../utils/formatters';
import { soundEngine } from '../utils/sound';
import { QuestionResultModal } from './QuestionResultModal';
import { WheelCanvas } from './WheelCanvas';
import { WheelSettingsModal } from './WheelSettingsModal';

interface PlayStageViewProps {
  wheels: WheelProject[];
  activeWheel: WheelProject;
  onSelectWheel: (wheelId: string) => void;
  onUpdateWheel: (updated: WheelProject) => void;
  onAddHistory: (record: SpinHistoryRecord) => void;
  onUpdateHistoryOutcome: (
    historyId: string,
    outcome: 'correct' | 'wrong',
    pointsDelta: number
  ) => void;
  onGoToEditor: () => void;
  onGoToHistory: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const PlayStageView: React.FC<PlayStageViewProps> = ({
  wheels,
  activeWheel,
  onSelectWheel,
  onUpdateWheel,
  onAddHistory,
  onUpdateHistoryOutcome,
  onGoToEditor,
  onGoToHistory,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const [gameMode, setGameMode] = useState<GameMode>('class');
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Result modal state
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [winningSlot, setWinningSlot] = useState<WheelSlot | null>(null);
  const [winningColor, setWinningColor] = useState<string>('#2563EB');
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);

  // Team management state
  const [activeTeamId, setActiveTeamId] = useState<string>(activeWheel.teams[0]?.id || '');
  const [newTeamName, setNewTeamName] = useState('');

  const spinTimeoutTriggerRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeWheel.teams.length > 0 && !activeWheel.teams.some((t) => t.id === activeTeamId)) {
      setActiveTeamId(activeWheel.teams[0].id);
    }
  }, [activeWheel.teams, activeTeamId]);

  // Background music lifecycle
  useEffect(() => {
    if (activeWheel.settings.bgmEnabled) {
      soundEngine.startBgm(activeWheel.settings.bgmStyle, activeWheel.settings.bgmVolume ?? 0.7);
    } else {
      soundEngine.stopBgm();
    }
    return () => {
      soundEngine.stopBgm();
    };
  }, [activeWheel.settings.bgmEnabled, activeWheel.settings.bgmStyle, activeWheel.settings.bgmVolume]);

  useEffect(() => {
    return () => {
      if (spinTimeoutTriggerRef.current !== null) {
        window.clearTimeout(spinTimeoutTriggerRef.current);
      }
    };
  }, []);

  const stageTheme = useMemo(
    () =>
      STAGE_BACKGROUNDS.find((b) => b.id === activeWheel.settings.backgroundId) ||
      STAGE_BACKGROUNDS[0],
    [activeWheel.settings.backgroundId]
  );

  // Filter out removed/hidden slots
  const availableSlots = useMemo(() => {
    const usedSet = new Set(activeWheel.usedSlotIds);
    return activeWheel.slots.filter((s) => !usedSet.has(s.id));
  }, [activeWheel.slots, activeWheel.usedSlotIds]);

  const populatedSlotIds = useMemo(
    () => getPopulatedSlotIds(availableSlots, activeWheel.questions),
    [availableSlots, activeWheel.questions]
  );

  const activeTeam = useMemo(() => {
    if (gameMode !== 'teams') return null;
    return activeWheel.teams.find((t) => t.id === activeTeamId) || activeWheel.teams[0] || null;
  }, [gameMode, activeWheel.teams, activeTeamId]);

  const fireCelebration = () => {
    const effect = activeWheel.settings.celebrationEffect;
    if (effect === 'none') return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    if (effect === 'confetti') {
      void confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.6 },
      });
    } else if (effect === 'fireworks') {
      void confetti({ particleCount: 55, angle: 60, spread: 55, origin: { x: 0.1, y: 0.65 } });
      void confetti({ particleCount: 55, angle: 120, spread: 55, origin: { x: 0.9, y: 0.65 } });
    } else if (effect === 'stars') {
      void confetti({
        particleCount: 60,
        spread: 90,
        shapes: ['star'],
        colors: ['#F59E0B', '#FBBF24', '#3B82F6', '#10B981'],
        origin: { y: 0.55 },
      });
    }
  };

  const handleSpinStart = () => {
    if (isSpinning || availableSlots.length === 0) return false;
    if (activeWheel.settings.bgmEnabled) {
      soundEngine.startBgm(activeWheel.settings.bgmStyle, activeWheel.settings.bgmVolume ?? 0.7);
    }
    setIsSpinning(true);
    return true;
  };

  const handleSpinComplete = (winner: WheelSlot, color: string) => {
    setIsSpinning(false);
    if (activeWheel.settings.stopSoundEnabled) {
      soundEngine.playStopWin(activeWheel.settings.stopSoundStyle);
    }
    fireCelebration();

    // Remove slot automatically only when "Loại bỏ câu hỏi đã chọn" mode is active
    const shouldAutoRemove = !activeWheel.settings.allowRepeatNumbers;
    const nextUsed =
      shouldAutoRemove && !activeWheel.usedSlotIds.includes(winner.id)
        ? [...activeWheel.usedSlotIds, winner.id]
        : activeWheel.usedSlotIds;

    const matchedQ = activeWheel.questions[winner.id] || null;
    const historyId = createId('hist');

    const record: SpinHistoryRecord = {
      id: historyId,
      wheelId: activeWheel.id,
      wheelName: activeWheel.name.trim() || 'Vòng quay chưa đặt tên',
      timestamp: Date.now(),
      slotId: winner.id,
      slotLabel: winner.label,
      questionSnippet: matchedQ
        ? stripHtmlToText(matchedQ.contentHtml) || '(Câu hỏi đa phương tiện)'
        : '(Chưa có câu hỏi)',
      gameMode,
      teamId: activeTeam?.id,
      teamName: activeTeam?.name,
      outcome: 'unmarked',
      pointsDelta: 0,
    };

    onUpdateWheel({
      ...activeWheel,
      usedSlotIds: nextUsed,
      quickQuizStats:
        gameMode === 'quick_quiz'
          ? {
              ...activeWheel.quickQuizStats,
              totalSpins: activeWheel.quickQuizStats.totalSpins + 1,
            }
          : activeWheel.quickQuizStats,
      updatedAt: Date.now(),
    });
    onAddHistory(record);

    setWinningSlot(winner);
    setWinningColor(color);
    setCurrentHistoryId(historyId);
    setResultModalOpen(true);
  };

  const handleTriggerSpinButton = () => {
    if (isSpinning || availableSlots.length === 0) return;
    if (activeWheel.settings.bgmEnabled) {
      soundEngine.startBgm(activeWheel.settings.bgmStyle, activeWheel.settings.bgmVolume ?? 0.7);
    }
    setSpinTrigger((n) => n + 1);
  };

  const handleSpinNextFromModal = () => {
    setResultModalOpen(false);
    if (availableSlots.length === 0) return;
    spinTimeoutTriggerRef.current = window.setTimeout(() => {
      setSpinTrigger((n) => n + 1);
    }, 240);
  };

  const handleResetWheelSession = () => {
    onUpdateWheel({
      ...activeWheel,
      usedSlotIds: [],
      quickQuizStats: { totalSpins: 0, correct: 0, wrong: 0 },
      updatedAt: Date.now(),
    });
  };

  const handleResetTeamScores = () => {
    onUpdateWheel({
      ...activeWheel,
      teams: activeWheel.teams.map((t) => ({
        ...t,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
      })),
      updatedAt: Date.now(),
    });
  };

  const handleAddTeam = () => {
    const trimmed = newTeamName.trim();
    if (!trimmed) return;
    const newTeam: TeamItem = {
      id: createId('team'),
      name: trimmed,
      color: TEAM_COLORS[activeWheel.teams.length % TEAM_COLORS.length],
      score: 0,
      correctCount: 0,
      wrongCount: 0,
    };
    const nextTeams = [...activeWheel.teams, newTeam];
    onUpdateWheel({ ...activeWheel, teams: nextTeams, updatedAt: Date.now() });
    setActiveTeamId(newTeam.id);
    setNewTeamName('');
  };

  const handleAdjustTeamScore = (teamId: string, delta: number, outcome?: 'correct' | 'wrong') => {
    const nextTeams = activeWheel.teams.map((t) => {
      if (t.id !== teamId) return t;
      return {
        ...t,
        score: t.score + delta,
        correctCount: outcome === 'correct' ? t.correctCount + 1 : t.correctCount,
        wrongCount: outcome === 'wrong' ? t.wrongCount + 1 : t.wrongCount,
      };
    });
    onUpdateWheel({ ...activeWheel, teams: nextTeams, updatedAt: Date.now() });
  };

  const handleDeleteTeam = (teamId: string) => {
    const nextTeams = activeWheel.teams.filter((t) => t.id !== teamId);
    onUpdateWheel({ ...activeWheel, teams: nextTeams, updatedAt: Date.now() });
  };

  const handleMarkOutcomeInModal = (outcome: 'correct' | 'wrong') => {
    if (outcome === 'correct') {
      soundEngine.playCorrect();
    } else {
      soundEngine.playWrong();
    }

    let delta = 0;
    if (gameMode === 'teams' && activeTeam) {
      delta =
        outcome === 'correct'
          ? activeWheel.settings.pointsPerCorrect
          : activeWheel.settings.enablePenalty
          ? -activeWheel.settings.pointsPenalty
          : 0;
      handleAdjustTeamScore(activeTeam.id, delta, outcome);
    } else if (gameMode === 'quick_quiz') {
      onUpdateWheel({
        ...activeWheel,
        quickQuizStats: {
          ...activeWheel.quickQuizStats,
          correct:
            outcome === 'correct'
              ? activeWheel.quickQuizStats.correct + 1
              : activeWheel.quickQuizStats.correct,
          wrong:
            outcome === 'wrong'
              ? activeWheel.quickQuizStats.wrong + 1
              : activeWheel.quickQuizStats.wrong,
        },
        updatedAt: Date.now(),
      });
    }

    if (currentHistoryId) {
      onUpdateHistoryOutcome(currentHistoryId, outcome, delta);
    }
  };

  const handleQuickSaveQuestion = (newQ: QuestionItem) => {
    onUpdateWheel({
      ...activeWheel,
      questions: { ...activeWheel.questions, [newQ.slotId]: newQ },
      updatedAt: Date.now(),
    });
  };

  const handleSettingsChange = (nextSettings: WheelSettings) => {
    const switchingToKeepAll =
      !activeWheel.settings.allowRepeatNumbers && nextSettings.allowRepeatNumbers;
    onUpdateWheel({
      ...activeWheel,
      settings: nextSettings,
      usedSlotIds: switchingToKeepAll ? [] : activeWheel.usedSlotIds,
      updatedAt: Date.now(),
    });
  };

  const handleSetRetentionMode = (keepSelected: boolean) => {
    onUpdateWheel({
      ...activeWheel,
      settings: { ...activeWheel.settings, allowRepeatNumbers: keepSelected },
      usedSlotIds: keepSelected ? [] : activeWheel.usedSlotIds,
      updatedAt: Date.now(),
    });
  };

  const handleToggleSlotRemoved = (slotId: string) => {
    const isRemoved = activeWheel.usedSlotIds.includes(slotId);
    const nextUsed = isRemoved
      ? activeWheel.usedSlotIds.filter((id) => id !== slotId)
      : [...activeWheel.usedSlotIds, slotId];
    onUpdateWheel({
      ...activeWheel,
      usedSlotIds: nextUsed,
      updatedAt: Date.now(),
    });
  };

  const isDarkStage = stageTheme.isDark;
  const headingColor = isDarkStage ? 'text-white' : 'text-slate-900';
  const subTextColor = isDarkStage ? 'text-slate-300' : 'text-slate-600';

  const hasValidSlots = activeWheel.slots.length >= 2;

  return (
    <div
      className={`bg-stage-${stageTheme.id} rounded-3xl transition-colors duration-300 ${
        isFullscreen ? 'min-h-screen p-4 sm:p-6 lg:p-8' : 'p-4 sm:p-6 border border-slate-200/80'
      }`}
    >
      {/* Stage Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          {wheels.length > 1 && (
            <select
              value={activeWheel.id}
              onChange={(e) => onSelectWheel(e.target.value)}
              disabled={isSpinning}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 shadow-xs"
            >
              {wheels.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name.trim() || 'Vòng quay chưa đặt tên'} ({w.slots.length} ô)
                </option>
              ))}
            </select>
          )}

          {/* Game Mode Segmented Control */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white/90 border border-slate-200 rounded-xl shadow-xs">
            {(Object.keys(GAME_MODE_LABELS) as GameMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={isSpinning}
                onClick={() => setGameMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  gameMode === mode
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {GAME_MODE_LABELS[mode].label}
              </button>
            ))}
          </div>

          {/* Keep vs Remove Selected Question Segmented Control */}
          <div
            className="flex items-center gap-1 p-1 bg-white/90 border border-slate-200 rounded-xl shadow-xs"
            role="group"
            aria-label="Chế độ giữ lại hoặc loại bỏ câu hỏi đã chọn"
          >
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => handleSetRetentionMode(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeWheel.settings.allowRepeatNumbers
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Giữ lại câu đã chọn
            </button>
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => handleSetRetentionMode(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                !activeWheel.settings.allowRepeatNumbers
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Loại bỏ câu đã chọn
            </button>
          </div>
        </div>

        {/* Utility buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !activeWheel.settings.bgmEnabled;
                if (nextEnabled) {
                  soundEngine.startBgm(
                    activeWheel.settings.bgmStyle,
                    activeWheel.settings.bgmVolume ?? 0.7
                  );
                } else {
                  soundEngine.stopBgm();
                }
                handleSettingsChange({
                  ...activeWheel.settings,
                  bgmEnabled: nextEnabled,
                });
              }}
              title="Bật/Tắt nhạc nền trò chơi"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {activeWheel.settings.bgmEnabled ? (
                <Music className="w-4 h-4 text-blue-600" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              <span className="hidden sm:inline">Nhạc nền</span>
            </button>
            <select
              value={activeWheel.settings.bgmStyle}
              onChange={(e) => {
                const nextStyle = e.target.value as BgmStyle;
                soundEngine.startBgm(nextStyle, activeWheel.settings.bgmVolume ?? 0.7);
                handleSettingsChange({
                  ...activeWheel.settings,
                  bgmEnabled: true,
                  bgmStyle: nextStyle,
                });
              }}
              aria-label="Chọn điệu nhạc nền"
              className="border-l border-slate-200 bg-slate-50/70 px-2 py-2 text-xs font-medium text-slate-700 focus:outline-none max-w-[140px]"
            >
              {BGM_STYLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              handleSettingsChange({
                ...activeWheel.settings,
                spinSoundEnabled: !activeWheel.settings.spinSoundEnabled,
                stopSoundEnabled: !activeWheel.settings.spinSoundEnabled,
              })
            }
            title="Bật/Tắt hiệu ứng âm thanh"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {activeWheel.settings.spinSoundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span className="hidden sm:inline">Âm thanh</span>
          </button>

          <button
            type="button"
            disabled={isSpinning}
            onClick={handleResetWheelSession}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Đặt lại vòng quay
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Settings className="w-4 h-4" />
            Tùy biến
          </button>

          {!isFullscreen && (
            <button
              type="button"
              onClick={onGoToEditor}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Edit3 className="w-4 h-4" />
              Sửa ô & Câu hỏi
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                Thoát trình chiếu
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                Toàn màn hình
              </>
            )}
          </button>
        </div>
      </div>

      {/* Wheel Title & Metadata */}
      <div className="text-center mb-6 space-y-1">
        <h1 className={`text-2xl sm:text-3xl font-display font-extrabold tracking-tight ${headingColor}`}>
          {activeWheel.name.trim() || 'Vòng quay chưa đặt tên'}
        </h1>
        <div className={`flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm ${subTextColor}`}>
          <span>{GAME_MODE_LABELS[gameMode].label}</span>
          {activeWheel.educationLevel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{activeWheel.educationLevel}</span>
            </>
          )}
          {activeWheel.grade && (
            <>
              <span aria-hidden="true">·</span>
              <span>{activeWheel.grade}</span>
            </>
          )}
          {activeWheel.subject && (
            <>
              <span aria-hidden="true">·</span>
              <span>{activeWheel.subject}</span>
            </>
          )}
          {activeWheel.topic && (
            <>
              <span aria-hidden="true">·</span>
              <span>{activeWheel.topic}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums font-semibold">
            {activeWheel.settings.allowRepeatNumbers
              ? activeWheel.usedSlotIds.length > 0
                ? `Giữ lại câu đã chọn · Còn ${availableSlots.length}/${activeWheel.slots.length} câu`
                : `${activeWheel.slots.length} câu (giữ lại câu đã chọn)`
              : `Loại bỏ câu đã chọn · Còn ${availableSlots.length}/${activeWheel.slots.length} câu`}
          </span>
        </div>
      </div>

      {/* Main Arena: Wheel Centerpiece + Side HUD */}
      {!hasValidSlots ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-lg mx-auto space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Vòng quay chưa đủ ô để bắt đầu</h2>
          <p className="text-sm text-slate-600">
            Vòng quay hiện có {activeWheel.slots.length} ô. Vui lòng thiết lập ít nhất 2 ô để tổ chức trò chơi.
          </p>
          <button
            type="button"
            onClick={onGoToEditor}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Thiết lập ô ngay
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Centerpiece Wheel Column */}
          <div
            className={`${
              activeWheel.settings.showScoreboard ? 'lg:col-span-8' : 'lg:col-span-12'
            } flex flex-col items-center justify-center space-y-6`}
          >
            {availableSlots.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center max-w-md space-y-4 shadow-lg">
                <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
                <h2 className="text-xl font-bold text-slate-900">
                  Đã quay hết tất cả {activeWheel.slots.length} số!
                </h2>
                <p className="text-sm text-slate-600">
                  Chế độ không lặp lại đã hoàn thành toàn bộ các số trong vòng quay này.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetWheelSession}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Đặt lại vòng quay
                  </button>
                  <button
                    type="button"
                    onClick={onGoToHistory}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Xem lịch sử kết quả
                  </button>
                </div>
              </div>
            ) : (
              <>
                <WheelCanvas
                  slots={availableSlots}
                  paletteId={activeWheel.settings.paletteId}
                  spinDurationSec={activeWheel.settings.spinDurationSec}
                  spinSpeed={activeWheel.settings.spinSpeed}
                  spinSoundEnabled={activeWheel.settings.spinSoundEnabled}
                  spinSoundStyle={activeWheel.settings.spinSoundStyle}
                  isSpinning={isSpinning}
                  onSpinStart={handleSpinStart}
                  onSpinComplete={handleSpinComplete}
                  size={isFullscreen ? 580 : 510}
                  externalSpinTrigger={spinTrigger}
                  populatedSlotIds={populatedSlotIds}
                />

                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={handleTriggerSpinButton}
                  className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-blue-600 text-white font-display text-lg font-extrabold tracking-wide shadow-lg shadow-blue-600/30 ring-2 ring-amber-300/60 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed transition-all"
                >
                  <Sparkles className="w-5 h-5 text-amber-300" />
                  {isSpinning ? 'VÒNG QUAY ĐANG CHẠY...' : 'QUAY NGAY'}
                </button>
              </>
            )}
          </div>

          {/* Right HUD Panel (Mode-specific controls & scoreboard) */}
          {activeWheel.settings.showScoreboard && (
            <div className="lg:col-span-4 space-y-4">
              {/* Mode Explanation Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Chế độ: {GAME_MODE_LABELS[gameMode].label}
                  </h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {GAME_MODE_LABELS[gameMode].description}
                </p>

                {/* Quick Quiz Stats */}
                {gameMode === 'quick_quiz' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">Đã quay</div>
                      <div className="text-2xl font-display font-bold text-slate-900 tabular-nums">
                        {activeWheel.quickQuizStats.totalSpins}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">Số chưa mở</div>
                      <div className="text-2xl font-display font-bold text-slate-900 tabular-nums">
                        {Math.max(0, activeWheel.slots.length - activeWheel.usedSlotIds.length)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3">
                      <div className="text-xs text-emerald-700 font-medium">Trả lời đúng</div>
                      <div className="text-2xl font-display font-bold text-emerald-700 tabular-nums">
                        {activeWheel.quickQuizStats.correct}
                      </div>
                    </div>
                    <div className="rounded-xl bg-red-50 p-3">
                      <div className="text-xs text-red-700 font-medium">Chưa đúng</div>
                      <div className="text-2xl font-display font-bold text-red-700 tabular-nums">
                        {activeWheel.quickQuizStats.wrong}
                      </div>
                    </div>
                  </div>
                )}

                {/* Team Mode Controls */}
                {gameMode === 'teams' && (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newTeamName}
                        onChange={(e) => setNewTeamName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTeam();
                          }
                        }}
                        placeholder="Nhập tên đội mới..."
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddTeam}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        Thêm đội
                      </button>
                    </div>

                    {activeWheel.teams.length === 0 ? (
                      <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 space-y-1">
                        <Users className="w-6 h-6 text-slate-400 mx-auto" />
                        <p>Chưa có đội nào. Hãy thêm tên các đội để bắt đầu tính điểm.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>Chọn đội đang tham gia lượt quay:</span>
                          <button
                            type="button"
                            onClick={handleResetTeamScores}
                            className="text-blue-600 font-semibold hover:underline"
                          >
                            Xóa điểm về 0
                          </button>
                        </div>
                        <div className="space-y-2 max-h-72 overflow-y-auto">
                          {activeWheel.teams.map((team) => {
                            const isSelected = activeTeam?.id === team.id;
                            return (
                              <div
                                key={team.id}
                                onClick={() => setActiveTeamId(team.id)}
                                className={`rounded-xl border p-3 flex items-center justify-between gap-2 cursor-pointer transition-all ${
                                  isSelected
                                    ? 'border-blue-600 bg-blue-50/70'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-3.5 h-3.5 rounded-full shrink-0"
                                    style={{ backgroundColor: team.color }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-sm font-bold text-slate-900 truncate">
                                      {team.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 tabular-nums">
                                      {isSelected ? 'Đang đến lượt · ' : ''}Đúng {team.correctCount} · Sai{' '}
                                      {team.wrongCount}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  className="flex items-center gap-1.5 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAdjustTeamScore(team.id, -activeWheel.settings.pointsPenalty)
                                    }
                                    className="w-7 h-7 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                    title="Trừ điểm"
                                  >
                                    -
                                  </button>
                                  <span className="min-w-[2.5rem] text-center font-display text-lg font-extrabold text-slate-900 tabular-nums">
                                    {team.score}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAdjustTeamScore(team.id, activeWheel.settings.pointsPerCorrect)
                                    }
                                    className="w-7 h-7 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                    title="Cộng điểm"
                                  >
                                    +
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTeam(team.id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                    title="Xóa đội"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Remaining / Used Numbers Overview */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                    <span>Trạng thái câu hỏi trên vòng hoa</span>
                    <div className="flex items-center gap-2">
                      {activeWheel.usedSlotIds.length > 0 && (
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={handleResetWheelSession}
                          className="text-blue-600 hover:underline whitespace-nowrap"
                        >
                          Khôi phục tất cả
                        </button>
                      )}
                      <span className="tabular-nums text-slate-500">
                        Còn {availableSlots.length}/{activeWheel.slots.length}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Bấm vào từng số để chủ động loại bỏ hoặc giữ lại trên vòng hoa.
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                    {activeWheel.slots.map((s) => {
                      const isRemoved = activeWheel.usedSlotIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={isSpinning}
                          onClick={() => handleToggleSlotRemoved(s.id)}
                          title={
                            isRemoved
                              ? 'Đang loại bỏ · Bấm để giữ lại trên vòng hoa'
                              : 'Đang giữ lại · Bấm để loại bỏ khỏi vòng hoa'
                          }
                          className={`inline-flex items-center justify-center min-w-[2rem] h-7 px-2 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                            isRemoved
                              ? 'bg-slate-100 text-slate-400 border-slate-200 line-through hover:bg-slate-200'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40'
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Result Modal */}
      <QuestionResultModal
        isOpen={resultModalOpen}
        slot={winningSlot}
        sliceColor={winningColor}
        question={winningSlot ? activeWheel.questions[winningSlot.id] || null : null}
        settings={activeWheel.settings}
        gameMode={gameMode}
        activeTeam={activeTeam}
        canSpinNext={availableSlots.length > 0}
        isSlotRemoved={winningSlot ? activeWheel.usedSlotIds.includes(winningSlot.id) : false}
        onToggleSlotRemoved={handleToggleSlotRemoved}
        onClose={() => setResultModalOpen(false)}
        onSpinNext={handleSpinNextFromModal}
        onMarkOutcome={handleMarkOutcomeInModal}
        onQuickSaveQuestion={handleQuickSaveQuestion}
        onChangeVoice={(voiceId) =>
          handleSettingsChange({ ...activeWheel.settings, aiVoiceId: voiceId })
        }
        onChangeAnswerVoice={(voiceId) =>
          handleSettingsChange({ ...activeWheel.settings, aiAnswerVoiceId: voiceId })
        }
      />

      {/* Settings Modal */}
      <WheelSettingsModal
        isOpen={showSettingsModal}
        settings={activeWheel.settings}
        onClose={() => setShowSettingsModal(false)}
        onChange={handleSettingsChange}
      />
    </div>
  );
};
