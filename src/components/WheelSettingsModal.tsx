import React, { useEffect, useState } from 'react';
import { Loader2, Square, Volume2, X } from 'lucide-react';
import {
  BGM_STYLE_OPTIONS,
  BgmStyle,
  CelebrationEffect,
  STAGE_BACKGROUNDS,
  SpinSoundStyle,
  SpinSpeed,
  StopSoundStyle,
  WHEEL_PALETTES,
  WheelSettings,
} from '../types/wheel';
import { SOUTHERN_VIETNAMESE_VOICES, getVoiceById } from '../types/voices';
import { soundEngine } from '../utils/sound';
import { speakWithAiVoice, stopAiSpeech } from '../utils/ttsClient';

interface WheelSettingsModalProps {
  isOpen: boolean;
  settings: WheelSettings;
  onClose: () => void;
  onChange: (next: WheelSettings) => void;
}

export const WheelSettingsModal: React.FC<WheelSettingsModalProps> = ({
  isOpen,
  settings,
  onClose,
  onChange,
}) => {
  const [testingMode, setTestingMode] = useState<'question' | 'answer' | null>(null);
  const [testingState, setTestingState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [isPreviewingBgm, setIsPreviewingBgm] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      stopAiSpeech();
      if (isPreviewingBgm) {
        soundEngine.stopBgm();
        setIsPreviewingBgm(false);
      }
      setTestingMode(null);
      setTestingState('idle');
      setVoiceError('');
    }
  }, [isOpen, isPreviewingBgm]);

  if (!isOpen) return null;

  const questionVoice = getVoiceById(settings.aiVoiceId);
  const answerVoice = getVoiceById(settings.aiAnswerVoiceId || settings.aiVoiceId);
  const femaleVoices = SOUTHERN_VIETNAMESE_VOICES.filter((v) => v.gender === 'female');
  const maleVoices = SOUTHERN_VIETNAMESE_VOICES.filter((v) => v.gender === 'male');

  const handleTestVoice = async (mode: 'question' | 'answer') => {
    if (testingState !== 'idle' && testingMode === mode) {
      stopAiSpeech();
      setTestingState('idle');
      setTestingMode(null);
      return;
    }

    const voice = mode === 'question' ? questionVoice : answerVoice;
    const sampleText = mode === 'question' ? voice.sampleGreeting : voice.sampleAnswerFeedback;

    setVoiceError('');
    setTestingMode(mode);
    setTestingState('loading');
    try {
      await speakWithAiVoice({
        text: sampleText,
        voiceId: voice.id,
        onStartPlay: () => setTestingState('playing'),
        onEnded: () => {
          setTestingState('idle');
          setTestingMode(null);
        },
      });
    } catch (err) {
      setTestingState('idle');
      setTestingMode(null);
      setVoiceError(err instanceof Error ? err.message : 'Không thể phát thử giọng đọc AI.');
    }
  };

  const patch = (partial: Partial<WheelSettings>) => {
    onChange({ ...settings, ...partial });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Thiết lập và Tùy biến vòng hoa</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tùy chỉnh màu sắc, hình nền, âm thanh, giọng đọc AI miền Nam và quy tắc trò chơi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Palette */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Bảng màu cánh hoa & ô số</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WHEEL_PALETTES.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => patch({ paletteId: pal.id })}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    settings.paletteId === pal.id
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-800 mb-1.5">{pal.name}</div>
                  <div className="flex items-center gap-1.5">
                    {pal.colors.map((hex) => (
                      <span
                        key={hex}
                        className="w-5 h-5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Stage Background */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Hình nền khu vực trình chiếu</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {STAGE_BACKGROUNDS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => patch({ backgroundId: bg.id })}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                    settings.backgroundId === bg.id
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg border border-slate-300 shrink-0"
                    style={{ backgroundColor: bg.previewHex }}
                  />
                  <span className="text-xs font-semibold text-slate-800 leading-tight">{bg.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Spin Duration & Speed & Celebration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-900">Thời gian quay</label>
                <span className="text-xs font-mono font-bold text-blue-600 tabular-nums">
                  {settings.spinDurationSec} giây
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                step={1}
                value={settings.spinDurationSec}
                onChange={(e) => patch({ spinDurationSec: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900">Tốc độ quay</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { id: 'slow', label: 'Nhẹ nhàng' },
                    { id: 'normal', label: 'Vừa phải' },
                    { id: 'fast', label: 'Nhanh' },
                  ] as { id: SpinSpeed; label: string }[]
                ).map((spd) => (
                  <button
                    key={spd.id}
                    type="button"
                    onClick={() => patch({ spinSpeed: spd.id })}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      settings.spinSpeed === spd.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {spd.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-sm font-bold text-slate-900">Hiệu ứng chúc mừng khi dừng</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'confetti', label: 'Pháo giấy rực rỡ' },
                    { id: 'fireworks', label: 'Pháo hoa hai bên' },
                    { id: 'stars', label: 'Mưa ngôi sao' },
                    { id: 'none', label: 'Tắt hiệu ứng' },
                  ] as { id: CelebrationEffect; label: string }[]
                ).map((eff) => (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => patch({ celebrationEffect: eff.id })}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      settings.celebrationEffect === eff.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {eff.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sound Settings */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Âm thanh, Nhạc nền và Giọng đọc AI</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                <label className="flex items-center justify-between text-xs font-bold text-slate-800 cursor-pointer">
                  <span>Âm thanh khi quay</span>
                  <input
                    type="checkbox"
                    checked={settings.spinSoundEnabled}
                    onChange={(e) => patch({ spinSoundEnabled: e.target.checked })}
                    className="rounded text-blue-600"
                  />
                </label>
                <div className="flex gap-1.5">
                  <select
                    disabled={!settings.spinSoundEnabled}
                    value={settings.spinSoundStyle}
                    onChange={(e) => patch({ spinSoundStyle: e.target.value as SpinSoundStyle })}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white disabled:opacity-50"
                  >
                    <option value="classic_tick">Tiếng tạch cổ điển</option>
                    <option value="woodblock">Tiếng gõ gỗ lớp học</option>
                    <option value="chime">Tiếng chuông nhẹ</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => soundEngine.playSpinTick(settings.spinSoundStyle)}
                    title="Nghe thử"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                <label className="flex items-center justify-between text-xs font-bold text-slate-800 cursor-pointer">
                  <span>Âm thanh khi dừng</span>
                  <input
                    type="checkbox"
                    checked={settings.stopSoundEnabled}
                    onChange={(e) => patch({ stopSoundEnabled: e.target.checked })}
                    className="rounded text-blue-600"
                  />
                </label>
                <div className="flex gap-1.5">
                  <select
                    disabled={!settings.stopSoundEnabled}
                    value={settings.stopSoundStyle}
                    onChange={(e) => patch({ stopSoundStyle: e.target.value as StopSoundStyle })}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white disabled:opacity-50"
                  >
                    <option value="fanfare">Kèn chiến thắng</option>
                    <option value="bell">Chuông vang</option>
                    <option value="applause_synth">Hợp âm chúc mừng</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => soundEngine.playStopWin(settings.stopSoundStyle)}
                    title="Nghe thử"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="sm:col-span-3 rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.bgmEnabled}
                        onChange={(e) => {
                          const nextEnabled = e.target.checked;
                          patch({ bgmEnabled: nextEnabled });
                          if (!nextEnabled && isPreviewingBgm) {
                            soundEngine.stopBgm();
                            setIsPreviewingBgm(false);
                          }
                        }}
                        className="rounded text-blue-600 w-4 h-4"
                      />
                      <span>Nhạc nền trò chơi sôi động</span>
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5 pl-6">
                      Tự động nhỏ tiếng êm ái khi giọng đọc AI đang đọc câu hỏi hoặc phản hồi đáp án
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isPreviewingBgm) {
                        soundEngine.stopBgm();
                        setIsPreviewingBgm(false);
                      } else {
                        soundEngine.startBgm(settings.bgmStyle, settings.bgmVolume ?? 0.7);
                        setIsPreviewingBgm(true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    {isPreviewingBgm ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current text-red-600" />
                        Dừng nghe thử
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-blue-600" />
                        Nghe thử nhạc nền
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-7">
                    <select
                      disabled={!settings.bgmEnabled && !isPreviewingBgm}
                      value={settings.bgmStyle}
                      onChange={(e) => {
                        const nextStyle = e.target.value as BgmStyle;
                        patch({ bgmStyle: nextStyle });
                        if (isPreviewingBgm) {
                          soundEngine.startBgm(nextStyle, settings.bgmVolume ?? 0.7);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white disabled:opacity-50"
                    >
                      {BGM_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5 flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                      Âm lượng
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round((settings.bgmVolume ?? 0.7) * 100)}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value) / 100;
                        patch({ bgmVolume: nextVol });
                        soundEngine.setBgmVolume(nextVol);
                      }}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="text-xs font-mono font-bold text-slate-700 tabular-nums w-9 text-right">
                      {Math.round((settings.bgmVolume ?? 0.7) * 100)}%
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600">
                  {BGM_STYLE_OPTIONS.find((b) => b.id === settings.bgmStyle)?.description}
                </p>
              </div>
            </div>

            {/* Southern Vietnamese AI Voice Settings (Question + Answer Feedback) */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-4 bg-slate-50/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Giọng đọc AI Tiếng Việt (Nam & Nữ · Miền Nam)
                  </div>
                  <div className="text-xs text-slate-500">
                    Chọn giọng nam hoặc nữ người miền Nam để đọc câu hỏi và phản hồi Đáp án cho học sinh
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.aiVoiceEnabled ?? true}
                  onChange={(e) => patch({ aiVoiceEnabled: e.target.checked })}
                  className="rounded text-blue-600 w-4 h-4"
                />
              </div>

              {(settings.aiVoiceEnabled ?? true) && (
                <div className="space-y-4 pt-1">
                  {/* Question Voice Picker */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Giọng đọc câu hỏi (Miền Nam)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={questionVoice.id}
                        onChange={(e) => patch({ aiVoiceId: e.target.value })}
                        className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                      >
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
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleTestVoice('question')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        {testingMode === 'question' && testingState === 'loading' ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                            Đang tải...
                          </>
                        ) : testingMode === 'question' && testingState === 'playing' ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current text-red-600" />
                            Dừng thử
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-blue-600" />
                            Nghe thử
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">{questionVoice.description}</p>
                  </div>

                  {/* Answer & Feedback Voice Picker */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                    <label className="block text-xs font-semibold text-slate-700">
                      Giọng đọc & phản hồi Đáp án (Miền Nam)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={answerVoice.id}
                        onChange={(e) => patch({ aiAnswerVoiceId: e.target.value })}
                        className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                      >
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
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleTestVoice('answer')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        {testingMode === 'answer' && testingState === 'loading' ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                            Đang tải...
                          </>
                        ) : testingMode === 'answer' && testingState === 'playing' ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current text-red-600" />
                            Dừng thử
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                            Nghe thử phản hồi
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">{answerVoice.description}</p>
                  </div>

                  {voiceError && (
                    <p className="text-xs font-medium text-red-600">{voiceError}</p>
                  )}

                  <div className="space-y-2 pt-1 border-t border-slate-200/70">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.autoReadQuestion ?? false}
                        onChange={(e) => patch({ autoReadQuestion: e.target.checked })}
                        className="rounded text-blue-600"
                      />
                      Tự động đọc câu hỏi ngay khi vòng hoa dừng
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.autoReadAnswer ?? true}
                        onChange={(e) => patch({ autoReadAnswer: e.target.checked })}
                        className="rounded text-blue-600"
                      />
                      Tự động đọc đáp án bằng giọng AI khi bấm "HIỆN ĐÁP ÁN"
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.autoReadFeedback ?? true}
                        onChange={(e) => patch({ autoReadFeedback: e.target.checked })}
                        className="rounded text-blue-600"
                      />
                      Tự động phản hồi Đáp án (khen / động viên) bằng giọng AI khi chấm Đúng / Chưa đúng
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Gameplay & Scoring Rules */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Quy tắc hiển thị và Tính điểm</h3>

            <div className="space-y-2.5">
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Chế độ giữ lại hoặc loại bỏ câu hỏi đã chọn
                  </div>
                  <div className="text-xs text-slate-500">
                    Chọn cách xử lý câu hỏi sau mỗi lượt vòng hoa dừng lại
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => patch({ allowRepeatNumbers: true })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      settings.allowRepeatNumbers
                        ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">Giữ lại câu hỏi đã chọn</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      Câu hỏi vẫn ở lại trên vòng hoa, có thể quay lại ở các lượt sau
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => patch({ allowRepeatNumbers: false })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      !settings.allowRepeatNumbers
                        ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">Loại bỏ câu hỏi đã chọn</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      Tự động ẩn câu hỏi đã quay khỏi vòng hoa để tránh lặp lại
                    </div>
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-800">Hiển thị nút xem đáp án</div>
                  <div className="text-xs text-slate-500">
                    Cho phép bấm nút HIỆN ĐÁP ÁN trong cửa sổ câu hỏi
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showAnswerButton}
                  onChange={(e) => patch({ showAnswerButton: e.target.checked })}
                  className="rounded text-blue-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-800">Hiển thị bảng điểm và thống kê</div>
                  <div className="text-xs text-slate-500">
                    Ẩn hoặc hiện bảng điểm đội / thống kê trên màn hình trò chơi
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showScoreboard}
                  onChange={(e) => patch({ showScoreboard: e.target.checked })}
                  className="rounded text-blue-600 w-4 h-4"
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.enablePenalty}
                      onChange={(e) => patch({ enablePenalty: e.target.checked })}
                      className="rounded text-blue-600 w-4 h-4"
                    />
                    Trừ điểm khi trả lời sai (chế độ Chia đội)
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Điểm cộng mỗi câu đúng</label>
                    <input
                      type="number"
                      min={1}
                      value={settings.pointsPerCorrect}
                      onChange={(e) =>
                        patch({ pointsPerCorrect: Math.max(1, Number(e.target.value) || 10) })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Điểm trừ khi sai</label>
                    <input
                      type="number"
                      min={1}
                      disabled={!settings.enablePenalty}
                      value={settings.pointsPenalty}
                      onChange={(e) =>
                        patch({ pointsPenalty: Math.max(1, Number(e.target.value) || 5) })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums disabled:opacity-45"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end bg-slate-50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Hoàn tất thiết lập
          </button>
        </div>
      </div>
    </div>
  );
};
