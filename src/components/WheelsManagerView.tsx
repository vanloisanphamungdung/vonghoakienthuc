import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  GRADE_OPTIONS_BY_LEVEL,
  SUBJECT_OPTIONS_BY_LEVEL,
  WheelProject,
} from '../types/wheel';
import { formatDateTimeVi, hasMeaningfulQuestionContent } from '../utils/formatters';

interface WheelsManagerViewProps {
  wheels: WheelProject[];
  onCreateWheel: () => void;
  onPlayWheel: (wheelId: string) => void;
  onEditWheel: (wheelId: string) => void;
  onRenameWheel: (wheelId: string, nextName: string) => void;
  onDuplicateWheel: (wheelId: string) => void;
  onDeleteWheel: (wheelId: string) => void;
  onExportWheelJson: (wheel: WheelProject) => void;
  onExportAllBackup: () => void;
  onImportJsonFile: (file: File) => void;
}

export const WheelsManagerView: React.FC<WheelsManagerViewProps> = ({
  wheels,
  onCreateWheel,
  onPlayWheel,
  onEditWheel,
  onRenameWheel,
  onDuplicateWheel,
  onDeleteWheel,
  onExportWheelJson,
  onExportAllBackup,
  onImportJsonFile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [renamingWheel, setRenamingWheel] = useState<WheelProject | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [deletingWheel, setDeletingWheel] = useState<WheelProject | null>(null);

  const availableGrades = useMemo(() => {
    const base =
      levelFilter === 'all'
        ? Object.values(GRADE_OPTIONS_BY_LEVEL).flat()
        : GRADE_OPTIONS_BY_LEVEL[levelFilter] || [];
    const custom = wheels
      .filter((w) => (levelFilter === 'all' || w.educationLevel === levelFilter) && w.grade.trim())
      .map((w) => w.grade.trim());
    return Array.from(new Set([...base, ...custom]));
  }, [levelFilter, wheels]);

  const availableSubjects = useMemo(() => {
    const base =
      levelFilter === 'all'
        ? Object.values(SUBJECT_OPTIONS_BY_LEVEL).flat()
        : SUBJECT_OPTIONS_BY_LEVEL[levelFilter] || [];
    const custom = wheels
      .filter((w) => (levelFilter === 'all' || w.educationLevel === levelFilter) && w.subject.trim())
      .map((w) => w.subject.trim());
    return Array.from(new Set([...base, ...custom]));
  }, [levelFilter, wheels]);

  const filteredWheels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wheels.filter((w) => {
      if (levelFilter !== 'all' && w.educationLevel !== levelFilter) return false;
      if (gradeFilter !== 'all' && w.grade.trim() !== gradeFilter) return false;
      if (subjectFilter !== 'all' && w.subject.trim() !== subjectFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.subject.toLowerCase().includes(q) ||
        w.grade.toLowerCase().includes(q) ||
        w.topic.toLowerCase().includes(q)
      );
    });
  }, [wheels, searchQuery, levelFilter, gradeFilter, subjectFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Backup Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Quản lý vòng quay</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Tạo, tìm kiếm, nhân bản, sao lưu và mở lại các vòng quay đã lưu trên thiết bị
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" />
            Nhập / Khôi phục JSON
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportJsonFile(f);
                e.target.value = '';
              }}
            />
          </label>

          {wheels.length > 0 && (
            <button
              type="button"
              onClick={onExportAllBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Sao lưu toàn bộ
            </button>
          )}

          <button
            type="button"
            onClick={onCreateWheel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tạo vòng quay mới
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      {wheels.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên vòng quay, môn học, khối lớp, chủ đề..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setGradeFilter('all');
              setSubjectFilter('all');
            }}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tất cả cấp học</option>
            {EDUCATION_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tất cả lớp</option>
            {availableGrades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="all">Tất cả môn học</option>
            {availableSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Empty State or Grid */}
      {wheels.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Chưa có vòng quay nào được tạo</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Danh sách hiện đang trống. Nhấn nút bên dưới để tự tạo vòng quay kiến thức đầu tiên cho lớp học của bạn hoặc nhập từ tệp sao lưu JSON.
          </p>
          <button
            type="button"
            onClick={onCreateWheel}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            Tạo vòng quay đầu tiên
          </button>
        </div>
      ) : filteredWheels.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            Không tìm thấy vòng quay nào khớp với từ khóa tìm kiếm.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setLevelFilter('all');
              setGradeFilter('all');
              setSubjectFilter('all');
            }}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredWheels.map((wheel) => {
            const filledQuestions = Object.values(wheel.questions).filter((q) =>
              hasMeaningfulQuestionContent(q.contentHtml)
            ).length;
            const canPlay = wheel.slots.length >= 2;

            return (
              <div
                key={wheel.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                      {wheel.name.trim() || 'Vòng quay chưa đặt tên'}
                    </h3>
                  </div>

                  {/* Unboxed clean metadata */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{wheel.educationLevel || 'Chưa phân cấp'}</span>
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
                  </div>

                  {wheel.topic && (
                    <div className="text-xs font-medium text-slate-700 truncate">
                      Chủ đề: {wheel.topic}
                    </div>
                  )}

                  {wheel.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{wheel.description}</p>
                  )}

                  <div className="pt-2 flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                    <span>
                      <strong className="text-slate-900">{wheel.slots.length}</strong> ô số
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-slate-900">{filledQuestions}</strong> câu hỏi
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400">{formatDateTimeVi(wheel.updatedAt)}</span>
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canPlay}
                      onClick={() => onPlayWheel(wheel.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Chơi ngay
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditWheel(wheel.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Chỉnh sửa
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingWheel(wheel);
                        setRenameInput(wheel.name);
                      }}
                      title="Đổi tên vòng quay"
                      className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Đổi tên
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateWheel(wheel.id)}
                      title="Nhân bản vòng quay"
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportWheelJson(wheel)}
                      title="Xuất tệp JSON vòng quay này"
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingWheel(wheel)}
                      title="Xóa vòng quay"
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename Modal */}
      {renamingWheel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Đổi tên vòng quay</h3>
            <input
              type="text"
              autoFocus
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameInput.trim()) {
                  onRenameWheel(renamingWheel.id, renameInput.trim());
                  setRenamingWheel(null);
                }
              }}
              placeholder="Nhập tên vòng quay mới..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingWheel(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!renameInput.trim()}
                onClick={() => {
                  onRenameWheel(renamingWheel.id, renameInput.trim());
                  setRenamingWheel(null);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-45"
              >
                Lưu tên mới
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingWheel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Xác nhận xóa vòng quay</h3>
            <p className="text-sm text-slate-600">
              Bạn có chắc muốn xóa vòng quay{' '}
              <strong className="text-slate-900">
                {deletingWheel.name.trim() || 'Vòng quay chưa đặt tên'}
              </strong>
              ? Toàn bộ các ô số và câu hỏi thuộc vòng quay này sẽ bị xóa vĩnh viễn.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingWheel(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteWheel(deletingWheel.id);
                  setDeletingWheel(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                Xóa vòng quay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
