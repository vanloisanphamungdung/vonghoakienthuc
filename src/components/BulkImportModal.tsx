import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  QUESTION_TYPE_META,
  QuestionItem,
  QuestionType,
  WheelSlot,
  createId,
} from '../types/wheel';

interface BulkImportModalProps {
  isOpen: boolean;
  existingSlots: WheelSlot[];
  onClose: () => void;
  onApplyImport: (
    mode: 'merge' | 'replace',
    importedSlots: WheelSlot[],
    importedQuestions: Record<string, QuestionItem>
  ) => void;
}

interface ParsedPreviewRow {
  rowIndex: number;
  slotLabel: string;
  questionType: QuestionType;
  questionText: string;
  answerText: string;
  explanationText: string;
  optionsRaw: string;
  hasMissingQuestion: boolean;
  hasMissingLabel: boolean;
  isDuplicateLabel: boolean;
}

type ImportSourceTab = 'excel' | 'paste';

function parseQuestionTypeCell(raw: string): QuestionType {
  const s = raw.trim().toLowerCase();
  if (!s) return 'open';
  if (s.includes('trắc nghiệm') || s.includes('trac nghiem') || s === 'mcq') return 'multiple_choice';
  if (s.includes('đúng/sai') || s.includes('đúng sai') || s.includes('dung sai') || s === 'tf') return 'true_false';
  if (s.includes('điền') || s.includes('dien') || s.includes('khuyết')) return 'fill_blank';
  if (s.includes('sắp xếp') || s.includes('sap xep') || s.includes('thứ tự')) return 'ordering';
  if (s.includes('thử thách') || s.includes('thu thach') || s.includes('nhiệm vụ')) return 'challenge';
  return 'open';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br />');
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  existingSlots,
  onClose,
  onApplyImport,
}) => {
  const [sourceTab, setSourceTab] = useState<ImportSourceTab>('excel');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  // Excel state
  const [fileName, setFileName] = useState('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [excelError, setExcelError] = useState('');

  // Column mapping indices (-1 = none)
  const [colSlot, setColSlot] = useState<number>(0);
  const [colQuestion, setColQuestion] = useState<number>(1);
  const [colAnswer, setColAnswer] = useState<number>(2);
  const [colExplanation, setColExplanation] = useState<number>(3);
  const [colType, setColType] = useState<number>(-1);
  const [colOptions, setColOptions] = useState<number>(-1);

  // Paste state
  const [pasteText, setPasteText] = useState('');
  const [pasteDelimiter, setPasteDelimiter] = useState<'auto' | 'tab' | 'pipe' | 'semicolon'>('auto');

  const extractSheetRows = (wb: XLSX.WorkBook, sheetName: string) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const stringRows = rows
      .map((r) => (Array.isArray(r) ? r.map((cell) => String(cell ?? '').trim()) : []))
      .filter((r) => r.some((cell) => cell.length > 0));
    setRawRows(stringRows);

    // Auto-detect common Vietnamese column headers
    if (stringRows.length > 0) {
      const headers = stringRows[0].map((h) => h.toLowerCase());
      const findCol = (keywords: string[], fallback: number) => {
        const idx = headers.findIndex((h) => keywords.some((k) => h.includes(k)));
        return idx !== -1 ? idx : fallback;
      };
      const maxCols = Math.max(...stringRows.map((r) => r.length), 1);
      setColSlot(findCol(['số', 'stt', 'thứ tự', 'ô', 'mã'], 0));
      setColQuestion(findCol(['câu hỏi', 'nội dung', 'nhiệm vụ', 'đề'], maxCols > 1 ? 1 : -1));
      setColAnswer(findCol(['đáp án', 'trả lời', 'kết quả'], maxCols > 2 ? 2 : -1));
      setColExplanation(findCol(['giải thích', 'ghi chú', 'hướng dẫn'], maxCols > 3 ? 3 : -1));
      setColType(findCol(['dạng', 'loại'], -1));
      setColOptions(findCol(['lựa chọn', 'phương án', 'đáp án a'], -1));
    }
  };

  const handleExcelFile = async (file: File) => {
    setExcelError('');
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      if (wb.SheetNames.length === 0) {
        setExcelError('Tệp Excel không có trang tính nào.');
        return;
      }
      setFileName(file.name);
      setWorkbook(wb);
      const firstSheet = wb.SheetNames[0];
      setSelectedSheet(firstSheet);
      extractSheetRows(wb, firstSheet);
    } catch {
      setExcelError('Không thể đọc tệp. Vui lòng chọn tệp .xlsx, .xls hoặc .csv hợp lệ.');
    }
  };

  const handleDownloadEmptyTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Số thứ tự', 'Câu hỏi', 'Đáp án', 'Giải thích', 'Dạng câu hỏi', 'Các lựa chọn (ngăn cách ;)'],
    ]);
    ws['!cols'] = [{ wch: 12 }, { wch: 44 }, { wch: 24 }, { wch: 30 }, { wch: 18 }, { wch: 38 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Danh_sach_cau_hoi');
    XLSX.writeFile(wb, 'mau_nhap_cau_hoi_vong_quay.xlsx');
  };

  const columnOptions = useMemo(() => {
    const maxCols = rawRows.reduce((max, r) => Math.max(max, r.length), 0);
    return Array.from({ length: maxCols }, (_, i) => {
      const headerLabel = hasHeaderRow && rawRows[0]?.[i] ? rawRows[0][i] : `Cột ${i + 1}`;
      return { index: i, label: `${headerLabel} (Cột ${i + 1})` };
    });
  }, [rawRows, hasHeaderRow]);

  const previewRows: ParsedPreviewRow[] = useMemo(() => {
    let dataMatrix: {
      slotLabel: string;
      questionText: string;
      answerText: string;
      explanationText: string;
      typeRaw: string;
      optionsRaw: string;
    }[] = [];

    if (sourceTab === 'excel') {
      const startIdx = hasHeaderRow ? 1 : 0;
      const bodyRows = rawRows.slice(startIdx);
      dataMatrix = bodyRows.map((row) => ({
        slotLabel: colSlot >= 0 ? (row[colSlot] || '').trim() : '',
        questionText: colQuestion >= 0 ? (row[colQuestion] || '').trim() : '',
        answerText: colAnswer >= 0 ? (row[colAnswer] || '').trim() : '',
        explanationText: colExplanation >= 0 ? (row[colExplanation] || '').trim() : '',
        typeRaw: colType >= 0 ? (row[colType] || '').trim() : '',
        optionsRaw: colOptions >= 0 ? (row[colOptions] || '').trim() : '',
      }));
    } else {
      const lines = pasteText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      dataMatrix = lines.map((line) => {
        let parts: string[];
        if (pasteDelimiter === 'tab') parts = line.split('\t');
        else if (pasteDelimiter === 'pipe') parts = line.split('|');
        else if (pasteDelimiter === 'semicolon') parts = line.split(';');
        else {
          if (line.includes('\t')) parts = line.split('\t');
          else if (line.includes('|')) parts = line.split('|');
          else if (line.includes(';')) parts = line.split(';');
          else parts = [line];
        }
        parts = parts.map((p) => p.trim());
        if (parts.length === 1) {
          return {
            slotLabel: '',
            questionText: parts[0],
            answerText: '',
            explanationText: '',
            typeRaw: '',
            optionsRaw: '',
          };
        }
        return {
          slotLabel: parts[0] || '',
          questionText: parts[1] || '',
          answerText: parts[2] || '',
          explanationText: parts[3] || '',
          typeRaw: parts[4] || '',
          optionsRaw: parts[5] || '',
        };
      });
    }

    const seen = new Map<string, number>();
    dataMatrix.forEach((item) => {
      if (item.slotLabel) {
        const key = item.slotLabel.toLowerCase();
        seen.set(key, (seen.get(key) || 0) + 1);
      }
    });

    return dataMatrix.map((item, idx) => {
      const key = item.slotLabel.toLowerCase();
      const qType = item.optionsRaw && !item.typeRaw ? 'multiple_choice' : parseQuestionTypeCell(item.typeRaw);
      return {
        rowIndex: idx + 1,
        slotLabel: item.slotLabel,
        questionType: qType,
        questionText: item.questionText,
        answerText: item.answerText,
        explanationText: item.explanationText,
        optionsRaw: item.optionsRaw,
        hasMissingLabel: item.slotLabel.length === 0,
        hasMissingQuestion: item.questionText.length === 0,
        isDuplicateLabel: item.slotLabel.length > 0 && (seen.get(key) || 0) > 1,
      };
    });
  }, [
    sourceTab,
    rawRows,
    hasHeaderRow,
    colSlot,
    colQuestion,
    colAnswer,
    colExplanation,
    colType,
    colOptions,
    pasteText,
    pasteDelimiter,
  ]);

  if (!isOpen) return null;

  const missingQuestionCount = previewRows.filter((r) => r.hasMissingQuestion).length;
  const duplicateLabelCount = previewRows.filter((r) => r.isDuplicateLabel).length;
  const missingLabelCount = previewRows.filter((r) => r.hasMissingLabel).length;

  const canImport =
    previewRows.length > 0 &&
    (importMode === 'merge' || previewRows.length >= 2) &&
    duplicateLabelCount === 0;

  const handleConfirm = () => {
    const slotMapByLabel = new Map<string, WheelSlot>();
    const nextSlots: WheelSlot[] =
      importMode === 'merge' ? existingSlots.map((s) => ({ ...s })) : [];

    nextSlots.forEach((s) => slotMapByLabel.set(s.label.trim().toLowerCase(), s));
    const nextQuestions: Record<string, QuestionItem> = {};
    const now = Date.now();
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

    previewRows.forEach((row, idx) => {
      const effectiveLabel = row.slotLabel || String(nextSlots.length + 1);
      const key = effectiveLabel.toLowerCase();
      let targetSlot = slotMapByLabel.get(key);

      if (!targetSlot) {
        targetSlot = {
          id: createId('slot'),
          label: effectiveLabel,
          order: nextSlots.length,
        };
        nextSlots.push(targetSlot);
        slotMapByLabel.set(key, targetSlot);
      }

      if (row.questionText || row.answerText || row.explanationText || row.optionsRaw) {
        const qItem: QuestionItem = {
          id: createId('q'),
          slotId: targetSlot.id,
          slotLabel: targetSlot.label,
          questionType: row.questionType,
          contentHtml: row.questionText ? `<p>${escapeHtml(row.questionText)}</p>` : '',
          answerHtml: row.answerText ? `<p>${escapeHtml(row.answerText)}</p>` : '',
          explanationHtml: row.explanationText ? `<p>${escapeHtml(row.explanationText)}</p>` : '',
          updatedAt: now + idx,
        };

        if (row.questionType === 'multiple_choice' && row.optionsRaw) {
          const splitOpts = row.optionsRaw
            .split(/[;|]/)
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 6);
          if (splitOpts.length >= 2) {
            const opts = splitOpts.map((text, oIdx) => ({
              id: createId('opt'),
              label: letters[oIdx],
              text,
            }));
            const ansClean = row.answerText.trim().toLowerCase();
            const matched =
              opts.find((o) => o.label.toLowerCase() === ansClean) ||
              opts.find((o) => o.text.toLowerCase() === ansClean) ||
              opts[0];
            qItem.options = opts;
            qItem.correctOptionId = matched?.id;
          }
        } else if (row.questionType === 'true_false') {
          const ansLow = row.answerText.trim().toLowerCase();
          qItem.trueFalseAnswer = !(ansLow === 'sai' || ansLow === 'false' || ansLow === 's');
        } else if (row.questionType === 'fill_blank' && row.answerText) {
          qItem.acceptedAnswers = row.answerText
            .split(/[;|]/)
            .map((s) => s.trim())
            .filter(Boolean);
        } else if (row.questionType === 'ordering' && row.optionsRaw) {
          const steps = row.optionsRaw
            .split(/[;|]/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (steps.length >= 2) {
            qItem.orderingItems = steps.map((text) => ({ id: createId('ord'), text }));
          }
        } else if (row.questionType === 'challenge') {
          qItem.challengeTimeSec = 30;
        }

        nextQuestions[targetSlot.id] = qItem;
      }
    });

    onApplyImport(importMode, nextSlots, nextQuestions);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Nhập câu hỏi hàng loạt</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hỗ trợ tải tệp Excel (.xlsx, .xls, .csv) kèm ánh xạ cột hoặc dán trực tiếp nhiều dòng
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Source Switcher + Template download */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setSourceTab('excel')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  sourceTab === 'excel'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Tải tệp Excel
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('paste')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  sourceTab === 'paste'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardPaste className="w-4 h-4 text-blue-600" />
                Dán nội dung
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadEmptyTemplate}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-600" />
              Tải tệp Excel mẫu trống
            </button>
          </div>

          {sourceTab === 'excel' ? (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl p-6 bg-slate-50/70 hover:bg-blue-50/40 hover:border-blue-400 transition-colors cursor-pointer">
                <Upload className="w-7 h-7 text-blue-600 mb-2" />
                <span className="text-sm font-semibold text-slate-800">
                  {fileName ? `Đã chọn: ${fileName}` : 'Chọn tệp Excel (.xlsx, .xls) hoặc CSV từ máy tính'}
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Hệ thống xử lý trực tiếp trên trình duyệt, không tải dữ liệu lên máy chủ
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleExcelFile(f);
                  }}
                />
              </label>

              {excelError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{excelError}</span>
                </div>
              )}

              {workbook && rawRows.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-4 bg-slate-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-semibold text-slate-700">Trang tính (Sheet):</label>
                      <select
                        value={selectedSheet}
                        onChange={(e) => {
                          setSelectedSheet(e.target.value);
                          extractSheetRows(workbook, e.target.value);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium"
                      >
                        {workbook.SheetNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasHeaderRow}
                        onChange={(e) => setHasHeaderRow(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      Dòng đầu tiên là tiêu đề cột
                    </label>
                  </div>

                  {/* Column mapping */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Số thứ tự
                      </label>
                      <select
                        value={colSlot}
                        onChange={(e) => setColSlot(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>Tự động đánh số</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Câu hỏi
                      </label>
                      <select
                        value={colQuestion}
                        onChange={(e) => setColQuestion(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>-- Không chọn --</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Đáp án (tùy chọn)
                      </label>
                      <select
                        value={colAnswer}
                        onChange={(e) => setColAnswer(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>-- Không có --</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Giải thích (tùy chọn)
                      </label>
                      <select
                        value={colExplanation}
                        onChange={(e) => setColExplanation(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>-- Không có --</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Dạng câu hỏi (tùy chọn)
                      </label>
                      <select
                        value={colType}
                        onChange={(e) => setColType(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>-- Mặc định Tự luận --</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cột Các lựa chọn (A; B; C; D)
                      </label>
                      <select
                        value={colOptions}
                        onChange={(e) => setColOptions(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value={-1}>-- Không có --</option>
                        {columnOptions.map((c) => (
                          <option key={c.index} value={c.index}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  Dán dữ liệu từ Excel / Word / văn bản (mỗi dòng một câu hỏi):
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Ký tự phân cách:</span>
                  <select
                    value={pasteDelimiter}
                    onChange={(e) =>
                      setPasteDelimiter(e.target.value as 'auto' | 'tab' | 'pipe' | 'semicolon')
                    }
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white"
                  >
                    <option value="auto">Tự động nhận diện (Tab / | / ;)</option>
                    <option value="tab">Tab (Sao chép từ Excel)</option>
                    <option value="pipe">Dấu gạch đứng ( | )</option>
                    <option value="semicolon">Dấu chấm phẩy ( ; )</option>
                  </select>
                </div>
              </div>
              <textarea
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Định dạng mỗi dòng: Số | Nội dung câu hỏi | Đáp án | Giải thích&#10;(Hoặc sao chép trực tiếp 4 cột từ Excel và dán vào đây)"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm font-mono focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {/* Import Mode Selection */}
          <div className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-4 bg-white">
            <span className="text-xs font-semibold text-slate-700">Cách áp dụng vào vòng quay:</span>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="text-blue-600"
                />
                Cập nhật theo số hiện có & thêm số mới
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="text-blue-600"
                />
                Thay thế toàn bộ danh sách ô & câu hỏi
              </label>
            </div>
          </div>

          {/* Validation & Preview Table */}
          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Xem trước dữ liệu ({previewRows.length} dòng)
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {missingQuestionCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {missingQuestionCount} dòng chưa có nội dung câu hỏi
                    </span>
                  )}
                  {duplicateLabelCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Có {duplicateLabelCount} số thứ tự bị trùng (cần sửa trước khi nhập)
                    </span>
                  )}
                  {missingLabelCount > 0 && (
                    <span className="text-slate-600">
                      {missingLabelCount} dòng trống số sẽ tự đánh số tiếp theo
                    </span>
                  )}
                  {missingQuestionCount === 0 && duplicateLabelCount === 0 && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Dữ liệu hợp lệ
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-20">Số</th>
                      <th className="py-2.5 px-3 font-semibold w-28">Dạng câu</th>
                      <th className="py-2.5 px-3 font-semibold">Câu hỏi</th>
                      <th className="py-2.5 px-3 font-semibold w-36">Đáp án</th>
                      <th className="py-2.5 px-3 font-semibold w-36">Giải thích</th>
                      <th className="py-2.5 px-3 font-semibold w-28">Kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row) => (
                      <tr
                        key={row.rowIndex}
                        className={
                          row.isDuplicateLabel
                            ? 'bg-red-50/70'
                            : row.hasMissingQuestion
                            ? 'bg-amber-50/60'
                            : 'bg-white'
                        }
                      >
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900 tabular-nums">
                          {row.slotLabel || <span className="text-slate-400 italic">Tự đánh số</span>}
                        </td>
                        <td className="py-2 px-3 text-slate-700 font-medium">
                          {QUESTION_TYPE_META[row.questionType].shortLabel}
                        </td>
                        <td className="py-2 px-3 text-slate-800">
                          {row.questionText || (
                            <span className="text-amber-700 italic">Thiếu nội dung câu hỏi</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{row.answerText || '—'}</td>
                        <td className="py-2 px-3 text-slate-600">{row.explanationText || '—'}</td>
                        <td className="py-2 px-3">
                          {row.isDuplicateLabel ? (
                            <span className="text-red-700 font-semibold">Trùng số</span>
                          ) : row.hasMissingQuestion ? (
                            <span className="text-amber-700 font-semibold">Trống câu hỏi</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Sẵn sàng</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {importMode === 'replace' && previewRows.length < 2 && (
                <p className="text-xs font-semibold text-red-600">
                  Khi chọn thay thế toàn bộ, danh sách cần có ít nhất 2 ô để tạo thành vòng quay.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50/70 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!canImport}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            Nhập {previewRows.length > 0 ? `${previewRows.length} mục` : ''} vào vòng quay
          </button>
        </div>
      </div>
    </div>
  );
};
