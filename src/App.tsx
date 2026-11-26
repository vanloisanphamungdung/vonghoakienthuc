import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  AppView,
  SpinHistoryRecord,
  WheelProject,
  createBlankWheelProject,
  createId,
} from './types/wheel';
import {
  KnowledgeWheelBackupPayload,
  clearHistoryFromDB,
  deleteWheelFromDB,
  downloadJsonFile,
  getMetaValue,
  loadAllHistory,
  loadAllWheels,
  parseImportedJsonPayload,
  saveHistoryRecord,
  saveWheel,
  setMetaValue,
} from './utils/db';
import { HomeView } from './components/HomeView';
import { WheelsManagerView } from './components/WheelsManagerView';
import { WheelEditorView } from './components/WheelEditorView';
import { PlayStageView } from './components/PlayStageView';
import { HistoryView } from './components/HistoryView';
import { EducationSelector } from './components/EducationSelector';

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [view, setView] = useState<AppView>('home');
  const [wheels, setWheels] = useState<WheelProject[]>([]);
  const [history, setHistory] = useState<SpinHistoryRecord[]>([]);
  const [activeWheelId, setActiveWheelId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Create Wheel Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newLevel, setNewLevel] = useState('Tiểu học');
  const [newGrade, setNewGrade] = useState('');
  const [newTopic, setNewTopic] = useState('');

  const playContainerRef = useRef<HTMLDivElement>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMessage({ type, text });
    window.setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  // Load persisted data from IndexedDB (starts completely empty on fresh install!)
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const [loadedWheels, loadedHistory, savedActiveId] = await Promise.all([
        loadAllWheels(),
        loadAllHistory(),
        getMetaValue<string>('activeWheelId'),
      ]);
      if (!mounted) return;
      setWheels(loadedWheels);
      setHistory(loadedHistory);
      if (savedActiveId && loadedWheels.some((w) => w.id === savedActiveId)) {
        setActiveWheelId(savedActiveId);
      } else if (loadedWheels.length > 0) {
        setActiveWheelId(loadedWheels[0].id);
      }
      setIsLoaded(true);
    };
    void init();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync browser fullscreen events
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (playContainerRef.current?.requestFullscreen) {
          await playContainerRef.current.requestFullscreen();
        }
      } catch {
        // Fallback: CSS fullscreen overlay remains active even if iframe denies browser fullscreen
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  const activeWheel = useMemo(
    () => wheels.find((w) => w.id === activeWheelId) || null,
    [wheels, activeWheelId]
  );

  const selectWheel = (id: string) => {
    setActiveWheelId(id);
    void setMetaValue('activeWheelId', id);
  };

  const handleOpenCreateModal = () => {
    setNewName('');
    setNewSubject('');
    setNewLevel('Tiểu học');
    setNewGrade('');
    setNewTopic('');
    setShowCreateModal(true);
  };

  const handleConfirmCreateWheel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = createBlankWheelProject({
      name: newName.trim(),
      subject: newSubject.trim(),
      educationLevel: newLevel,
      grade: newGrade.trim(),
      topic: newTopic.trim(),
    });
    setWheels((prev) => [created, ...prev]);
    selectWheel(created.id);
    await saveWheel(created);
    setShowCreateModal(false);
    setView('editor');
    showToast('success', `Đã tạo vòng quay "${created.name}". Hãy thiết lập số ô và câu hỏi.`);
  };

  const handleUpdateWheel = (updated: WheelProject) => {
    setWheels((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    void saveWheel(updated);
  };

  const handleRenameWheel = (wheelId: string, nextName: string) => {
    const target = wheels.find((w) => w.id === wheelId);
    if (!target) return;
    const updated = { ...target, name: nextName, updatedAt: Date.now() };
    handleUpdateWheel(updated);
    showToast('success', 'Đã đổi tên vòng quay.');
  };

  const handleDuplicateWheel = async (wheelId: string) => {
    const source = wheels.find((w) => w.id === wheelId);
    if (!source) return;

    const slotIdMap = new Map<string, string>();
    const clonedSlots = source.slots.map((s) => {
      const nextId = createId('slot');
      slotIdMap.set(s.id, nextId);
      return { ...s, id: nextId };
    });

    const clonedQuestions: WheelProject['questions'] = {};
    Object.values(source.questions).forEach((q) => {
      const mappedSlotId = slotIdMap.get(q.slotId);
      if (mappedSlotId) {
        clonedQuestions[mappedSlotId] = {
          ...q,
          id: createId('q'),
          slotId: mappedSlotId,
          updatedAt: Date.now(),
        };
      }
    });

    const copy = createBlankWheelProject({
      ...source,
      id: createId('wheel'),
      name: `${source.name.trim() || 'Vòng quay'} (Bản sao)`,
      slots: clonedSlots,
      questions: clonedQuestions,
      usedSlotIds: [],
      quickQuizStats: { totalSpins: 0, correct: 0, wrong: 0 },
      teams: source.teams.map((t) => ({
        ...t,
        id: createId('team'),
        score: 0,
        correctCount: 0,
        wrongCount: 0,
      })),
    });

    setWheels((prev) => [copy, ...prev]);
    selectWheel(copy.id);
    await saveWheel(copy);
    showToast('success', 'Đã nhân bản vòng quay thành công.');
  };

  const handleDeleteWheel = async (wheelId: string) => {
    const remaining = wheels.filter((w) => w.id !== wheelId);
    setWheels(remaining);
    if (activeWheelId === wheelId) {
      const nextId = remaining[0]?.id || null;
      setActiveWheelId(nextId);
      void setMetaValue('activeWheelId', nextId);
    }
    await deleteWheelFromDB(wheelId);
    showToast('success', 'Đã xóa vòng quay.');
  };

  const handleAddHistory = (record: SpinHistoryRecord) => {
    setHistory((prev) => [record, ...prev]);
    void saveHistoryRecord(record);
  };

  const handleUpdateHistoryOutcome = (
    historyId: string,
    outcome: 'correct' | 'wrong',
    pointsDelta: number
  ) => {
    setHistory((prev) =>
      prev.map((item) => {
        if (item.id !== historyId) return item;
        const updated = { ...item, outcome, pointsDelta };
        void saveHistoryRecord(updated);
        return updated;
      })
    );
  };

  const handleClearHistory = async (wheelId?: string) => {
    if (!wheelId) {
      setHistory([]);
    } else {
      setHistory((prev) => prev.filter((h) => h.wheelId !== wheelId));
    }
    await clearHistoryFromDB(wheelId);
    showToast('success', 'Đã xóa lịch sử kết quả.');
  };

  const handleExportWheelJson = (wheel: WheelProject) => {
    const safeName = (wheel.name || 'vong-quay')
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, '-')
      .replace(/^-|-$/g, '');
    downloadJsonFile(wheel, `${safeName || 'vong-quay'}.json`);
    showToast('success', 'Đã xuất tệp JSON vòng quay.');
  };

  const handleExportAllBackup = () => {
    const payload: KnowledgeWheelBackupPayload = {
      schemaVersion: 1,
      exportedAt: Date.now(),
      appName: 'Vòng Hoa Kiến Thức – Knowledge Wheel',
      wheels,
      history,
    };
    downloadJsonFile(payload, `sao_luu_vong_hoa_kien_thuc_${Date.now()}.json`);
    showToast('success', 'Đã xuất bản sao lưu toàn bộ dữ liệu.');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const { wheels: importedWheels, history: importedHistory } = parseImportedJsonPayload(text);
      if (importedWheels.length === 0) {
        showToast('error', 'Tệp không chứa vòng quay nào.');
        return;
      }

      // Merge or assign fresh IDs if colliding so existing data is never accidentally overwritten
      const existingIds = new Set(wheels.map((w) => w.id));
      const preparedWheels = importedWheels.map((w) =>
        existingIds.has(w.id)
          ? { ...w, id: createId('wheel'), name: `${w.name} (Đã nhập)` }
          : w
      );

      for (const w of preparedWheels) {
        await saveWheel(w);
      }
      for (const h of importedHistory) {
        await saveHistoryRecord(h);
      }

      setWheels((prev) => [...preparedWheels, ...prev]);
      if (importedHistory.length > 0) {
        setHistory((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev];
          importedHistory.forEach((h) => {
            if (!seen.has(h.id)) merged.push(h);
          });
          return merged.sort((a, b) => b.timestamp - a.timestamp);
        });
      }

      selectWheel(preparedWheels[0].id);
      setView('wheels');
      showToast('success', `Đã nhập thành công ${preparedWheels.length} vòng quay.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại định dạng.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      {!isFullscreen && (
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => setView('home')}
              className="text-lg font-display font-extrabold tracking-tight text-slate-900 hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Vòng Hoa Kiến Thức
            </button>

            {/* Zone 2: Concise single-line navigation links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'home'
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Trang chủ
              </button>
              <button
                type="button"
                onClick={() => setView('wheels')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'wheels' || view === 'editor'
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Quản lý vòng quay
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeWheel) setView('play');
                  else setView('wheels');
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'play'
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Tổ chức trò chơi
              </button>
              <button
                type="button"
                onClick={() => setView('history')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'history'
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Lịch sử kết quả
              </button>
            </nav>

            {/* Zone 3: 1 Primary Action */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tạo vòng quay
              </button>
            </div>
          </div>

          {/* Mobile compact nav row */}
          <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center justify-around gap-1 overflow-x-auto">
            {(
              [
                { id: 'home', label: 'Trang chủ' },
                { id: 'wheels', label: 'Kho vòng quay' },
                { id: 'play', label: 'Chơi ngay' },
                { id: 'history', label: 'Lịch sử' },
              ] as { id: AppView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'play' && !activeWheel) setView('wheels');
                  else setView(tab.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  view === tab.id ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`rounded-xl border px-4 py-3 shadow-lg text-sm font-medium flex items-center justify-between gap-3 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : 'bg-red-900 text-white border-red-700'
            }`}
          >
            <span>{toastMessage.text}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="opacity-80 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        ref={playContainerRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-950'
            : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8'
        }
      >
        {!isLoaded ? (
          <div className="py-24 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
        ) : (
          <>
            {view === 'home' && (
              <HomeView
                wheels={wheels}
                activeWheel={activeWheel}
                totalHistoryCount={history.length}
                onCreateNewWheel={handleOpenCreateModal}
                onOpenWheelManager={() => setView('wheels')}
                onPlayWheel={(id) => {
                  selectWheel(id);
                  setView('play');
                }}
                onEditWheel={(id) => {
                  selectWheel(id);
                  setView('editor');
                }}
                onImportJsonFile={(f) => void handleImportJsonFile(f)}
              />
            )}

            {view === 'wheels' && (
              <WheelsManagerView
                wheels={wheels}
                onCreateWheel={handleOpenCreateModal}
                onPlayWheel={(id) => {
                  selectWheel(id);
                  setView('play');
                }}
                onEditWheel={(id) => {
                  selectWheel(id);
                  setView('editor');
                }}
                onRenameWheel={handleRenameWheel}
                onDuplicateWheel={(id) => void handleDuplicateWheel(id)}
                onDeleteWheel={(id) => void handleDeleteWheel(id)}
                onExportWheelJson={handleExportWheelJson}
                onExportAllBackup={handleExportAllBackup}
                onImportJsonFile={(f) => void handleImportJsonFile(f)}
              />
            )}

            {view === 'editor' && activeWheel && (
              <WheelEditorView
                wheel={activeWheel}
                onUpdateWheel={handleUpdateWheel}
                onBackToList={() => setView('wheels')}
                onGoToPlay={() => setView('play')}
              />
            )}

            {view === 'play' && (
              <>
                {activeWheel ? (
                  <PlayStageView
                    wheels={wheels}
                    activeWheel={activeWheel}
                    onSelectWheel={selectWheel}
                    onUpdateWheel={handleUpdateWheel}
                    onAddHistory={handleAddHistory}
                    onUpdateHistoryOutcome={handleUpdateHistoryOutcome}
                    onGoToEditor={() => {
                      if (isFullscreen) void handleToggleFullscreen();
                      setView('editor');
                    }}
                    onGoToHistory={() => {
                      if (isFullscreen) void handleToggleFullscreen();
                      setView('history');
                    }}
                    isFullscreen={isFullscreen}
                    onToggleFullscreen={() => void handleToggleFullscreen()}
                  />
                ) : (
                  <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
                    <h2 className="text-lg font-bold text-slate-900">
                      Chưa có vòng quay để tổ chức trò chơi
                    </h2>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      Hãy tạo vòng quay đầu tiên và thiết lập các ô số cùng câu hỏi để bắt đầu chơi.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreateModal}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                    >
                      <Plus className="w-4 h-4" />
                      Tạo vòng quay mới
                    </button>
                  </div>
                )}
              </>
            )}

            {view === 'history' && (
              <HistoryView
                history={history}
                wheels={wheels}
                onClearHistory={(id) => void handleClearHistory(id)}
              />
            )}
          </>
        )}
      </main>

      {/* Create New Wheel Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCreateWheel}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Tạo vòng hoa kiến thức mới</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên vòng quay <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nhập tên vòng quay..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <EducationSelector
                compact
                educationLevel={newLevel}
                grade={newGrade}
                subject={newSubject}
                onChange={(patch) => {
                  if (patch.educationLevel !== undefined) setNewLevel(patch.educationLevel);
                  if (patch.grade !== undefined) setNewGrade(patch.grade);
                  if (patch.subject !== undefined) setNewSubject(patch.subject);
                }}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chủ đề / Bài học
                </label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Nhập chủ đề hoặc tên bài học..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!newName.trim()}
                className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-45"
              >
                Tạo và Thiết lập ô
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quiet Footer */}
      {!isFullscreen && (
        <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Vòng Hoa Kiến Thức – Knowledge Wheel</span>
            <span>Dữ liệu được lưu cục bộ trên trình duyệt · Hoạt động ngoại tuyến sau khi tải</span>
          </div>
        </footer>
      )}
    </div>
  );
}
