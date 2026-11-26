import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Download,
  History,
  MinusCircle,
  Trash2,
  XCircle,
} from 'lucide-react';
import { GAME_MODE_LABELS, SpinHistoryRecord, WheelProject } from '../types/wheel';
import { formatDateTimeVi } from '../utils/formatters';

interface HistoryViewProps {
  history: SpinHistoryRecord[];
  wheels: WheelProject[];
  onClearHistory: (wheelId?: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  wheels,
  onClearHistory,
}) => {
  const [wheelFilter, setWheelFilter] = useState<string>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const filteredHistory = useMemo(() => {
    if (wheelFilter === 'all') return history;
    return history.filter((h) => h.wheelId === wheelFilter);
  }, [history, wheelFilter]);

  const handleExportExcel = () => {
    const rows = filteredHistory.map((item, idx) => ({
      STT: idx + 1,
      'Thời gian': formatDateTimeVi(item.timestamp),
      'Vòng quay': item.wheelName,
      'Số được chọn': item.slotLabel,
      'Nội dung câu hỏi': item.questionSnippet,
      'Chế độ chơi': GAME_MODE_LABELS[item.gameMode]?.label || item.gameMode,
      'Đội tham gia': item.teamName || '',
      'Kết quả':
        item.outcome === 'correct'
          ? 'Đúng'
          : item.outcome === 'wrong'
          ? 'Chưa đúng'
          : 'Chưa chấm',
      'Điểm thay đổi': item.pointsDelta ?? 0,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lich_su_vong_quay');
    XLSX.writeFile(wb, `lich_su_vong_quay_${Date.now()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Lịch sử kết quả</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Theo dõi các số đã quay, câu hỏi tương ứng và kết quả trả lời trong lớp học
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={wheelFilter}
              onChange={(e) => setWheelFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium"
            >
              <option value="all">Tất cả vòng quay ({history.length})</option>
              {wheels.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name.trim() || 'Vòng quay chưa đặt tên'}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={filteredHistory.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Xuất kết quả Excel
            </button>

            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-white text-xs sm:text-sm font-semibold text-red-600 hover:bg-red-50 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              Xóa lịch sử
            </button>
          </div>
        )}
      </div>

      {filteredHistory.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <History className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Chưa có lịch sử lượt quay nào</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Khi giáo viên và học sinh quay vòng quay trong phần Tổ chức trò chơi, kết quả từng lượt sẽ tự động được ghi lại tại đây.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Vòng quay</th>
                  <th className="py-3 px-4">Số đã chọn</th>
                  <th className="py-3 px-4">Câu hỏi tương ứng</th>
                  <th className="py-3 px-4">Chế độ / Đội</th>
                  <th className="py-3 px-4">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimeVi(item.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {item.wheelName}
                    </td>
                    <td className="py-3 px-4 font-display font-bold text-blue-700 tabular-nums whitespace-nowrap">
                      Số {item.slotLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-md truncate">
                      {item.questionSnippet}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {GAME_MODE_LABELS[item.gameMode]?.label || item.gameMode}
                      {item.teamName ? ` · ${item.teamName}` : ''}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.outcome === 'correct' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Đúng {item.pointsDelta ? `(+${item.pointsDelta})` : ''}
                        </span>
                      ) : item.outcome === 'wrong' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                          <XCircle className="w-4 h-4" />
                          Chưa đúng {item.pointsDelta ? `(${item.pointsDelta})` : ''}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <MinusCircle className="w-4 h-4 text-slate-400" />
                          Chưa chấm
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Xác nhận xóa lịch sử</h3>
            <p className="text-sm text-slate-600">
              {wheelFilter === 'all'
                ? 'Bạn có chắc muốn xóa toàn bộ lịch sử các lượt quay đã lưu?'
                : 'Bạn có chắc muốn xóa lịch sử lượt quay của vòng quay đang chọn?'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearHistory(wheelFilter === 'all' ? undefined : wheelFilter);
                  setConfirmClearOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
