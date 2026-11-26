import React from 'react';
import {
  ArrowRight,
  FolderOpen,
  Play,
  Plus,
  Upload,
} from 'lucide-react';
import { WheelProject } from '../types/wheel';
import { formatDateTimeVi, hasMeaningfulQuestionContent } from '../utils/formatters';

interface HomeViewProps {
  wheels: WheelProject[];
  activeWheel: WheelProject | null;
  totalHistoryCount: number;
  onCreateNewWheel: () => void;
  onOpenWheelManager: () => void;
  onPlayWheel: (wheelId: string) => void;
  onEditWheel: (wheelId: string) => void;
  onImportJsonFile: (file: File) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  wheels,
  activeWheel,
  totalHistoryCount,
  onCreateNewWheel,
  onOpenWheelManager,
  onPlayWheel,
  onEditWheel,
  onImportJsonFile,
}) => {
  const totalQuestions = wheels.reduce((acc, w) => {
    const filled = Object.values(w.questions).filter((q) =>
      hasMeaningfulQuestionContent(q.contentHtml)
    ).length;
    return acc + filled;
  }, 0);

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-xs font-semibold text-blue-600 tracking-wide">
              Nền tảng trò chơi dạy học tương tác
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-extrabold text-slate-900 leading-[1.15] text-balance">
              Vòng Hoa Kiến Thức – Knowledge Wheel
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Công cụ giúp giáo viên tự thiết lập vòng hoa kiến thức tùy chỉnh, gắn câu hỏi đa phương tiện cho từng ô và tổ chức hoạt động hỏi đáp, phản hồi đáp án bằng giọng đọc AI miền Nam sinh động ngay trên lớp học. Toàn bộ dữ liệu được lưu trực tiếp trên thiết bị của bạn.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onCreateNewWheel}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {wheels.length === 0 ? 'Tạo vòng quay đầu tiên' : 'Tạo vòng quay mới'}
              </button>

              {activeWheel && activeWheel.slots.length >= 2 && (
                <button
                  type="button"
                  onClick={() => onPlayWheel(activeWheel.id)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Chơi vòng quay gần nhất
                </button>
              )}

              <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors whitespace-nowrap">
                <Upload className="w-4 h-4 text-slate-600" />
                Nhập từ tệp JSON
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
            </div>
          </div>

          {/* Right: Real State Summary (No fake stats) */}
          <div className="lg:col-span-5">
            {wheels.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Bắt đầu với không gian trống
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Ứng dụng không tạo sẵn dữ liệu mẫu để đảm bảo kho học liệu hoàn toàn thuộc về bạn. Hãy bắt đầu theo 3 bước đơn giản:
                </p>
                <ol className="space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="font-mono font-bold text-blue-600 tabular-nums">01.</span>
                    <span>Tạo vòng quay mới và nhập thông tin môn học, lớp học.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono font-bold text-blue-600 tabular-nums">02.</span>
                    <span>Tự chọn số lượng ô và nhập số, ký hiệu hoặc mã tùy chỉnh.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono font-bold text-blue-600 tabular-nums">03.</span>
                    <span>Soạn câu hỏi trực tiếp hoặc nhập hàng loạt từ Excel để tổ chức chơi.</span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">Kho học liệu của bạn</h2>
                  <button
                    type="button"
                    onClick={onOpenWheelManager}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Xem tất cả
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs text-slate-500">Vòng quay</div>
                    <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-0.5">
                      {wheels.length}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs text-slate-500">Câu hỏi</div>
                    <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-0.5">
                      {totalQuestions}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs text-slate-500">Lượt quay</div>
                    <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-0.5">
                      {totalHistoryCount}
                    </div>
                  </div>
                </div>

                {activeWheel && (
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">Đang chọn gần nhất</div>
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {activeWheel.name.trim() || 'Vòng quay chưa đặt tên'}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {activeWheel.slots.length} ô · Cập nhật {formatDateTimeVi(activeWheel.updatedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditWheel(activeWheel.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Chỉnh sửa
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Workflow & Education Scope Section */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <div className="text-xs font-mono font-bold text-blue-600">01. Mầm non</div>
          <h3 className="text-base font-bold text-slate-900">Làm quen trực quan</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Nhận biết chữ cái, chữ số, màu sắc, con vật và đồ vật kèm hình ảnh, âm thanh sinh động.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <div className="text-xs font-mono font-bold text-blue-600">02. Tiểu học</div>
          <h3 className="text-base font-bold text-slate-900">Học mà chơi vui nhộn</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Phù hợp Toán, Tiếng Việt, Tiếng Anh, Tự nhiên & Xã hội, Khoa học, Lịch sử & Địa lý.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <div className="text-xs font-mono font-bold text-blue-600">03. THCS</div>
          <h3 className="text-base font-bold text-slate-900">Củng cố & Thi đua nhóm</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tổ chức chia đội trả lời câu hỏi Khoa học tự nhiên, Ngữ văn, Toán, Tiếng Anh, Tin học.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <div className="text-xs font-mono font-bold text-blue-600">04. THPT</div>
          <h3 className="text-base font-bold text-slate-900">Công thức & Ôn tập chuyên sâu</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Hỗ trợ công thức Toán, Vật lí, Hóa học, Sinh học, giải thích đáp án và kiểm tra nhanh.
          </p>
        </div>
      </section>
    </div>
  );
};
