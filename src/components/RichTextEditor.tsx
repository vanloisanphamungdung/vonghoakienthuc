import React, { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Palette,
  Sigma,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { sanitizeRichHtml } from '../utils/formatters';

interface RichTextEditorProps {
  value: string;
  contentKey: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  label?: string;
}

const TEXT_COLORS = [
  { label: 'Mặc định', hex: '#0F172A' },
  { label: 'Xanh dương', hex: '#2563EB' },
  { label: 'Đỏ', hex: '#DC2626' },
  { label: 'Xanh lá', hex: '#059669' },
  { label: 'Cam', hex: '#D97706' },
  { label: 'Tím', hex: '#7C3AED' },
];

const QUICK_SYMBOLS = [
  'π', '√', '∑', '∫', '±', '×', '÷', '≤', '≥', '≠', '≈', '°', '→', '⇌', 'Δ', 'α', 'β', '²', '³', 'H₂O', 'CO₂',
];

const MATH_TEMPLATES = [
  { label: 'Phân số', tex: '\\frac{a}{b}' },
  { label: 'Căn bậc hai', tex: '\\sqrt{x}' },
  { label: 'Phương trình bậc 2', tex: 'ax^2 + bx + c = 0' },
  { label: 'Tích phân', tex: '\\int_{a}^{b} f(x)\\,dx' },
  { label: 'Tổng xích-ma', tex: '\\sum_{i=1}^{n} x_i' },
  { label: 'Góc & Độ', tex: '\\widehat{ABC} = 90^\\circ' },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  contentKey,
  onChange,
  placeholder = 'Nhập nội dung...',
  minHeightClass = 'min-h-[120px]',
  label,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastKeyRef = useRef<string>('');
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showSymbolMenu, setShowSymbolMenu] = useState(false);
  const [showMathModal, setShowMathModal] = useState(false);
  const [latexInput, setLatexInput] = useState('');
  const [isBlockMath, setIsBlockMath] = useState(false);

  // Sync innerHTML only when switching active slot/question or clearing externally
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastKeyRef.current !== contentKey || (value === '' && el.innerHTML !== '')) {
      el.innerHTML = value || '';
      lastKeyRef.current = contentKey;
    }
  }, [contentKey, value]);

  const emitChange = () => {
    if (!editorRef.current) return;
    const cleaned = sanitizeRichHtml(editorRef.current.innerHTML);
    onChange(cleaned);
  };

  const execCommand = (command: string, cmdValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, cmdValue);
    emitChange();
  };

  const insertPlainText = (text: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, text);
    emitChange();
  };

  const handleInsertMath = () => {
    const trimmed = latexInput.trim();
    if (!trimmed) {
      setShowMathModal(false);
      return;
    }
    const wrapped = isBlockMath ? ` $$${trimmed}$$ ` : ` $${trimmed}$ `;
    insertPlainText(wrapped);
    setLatexInput('');
    setShowMathModal(false);
  };

  const mathPreviewHtml = (() => {
    if (!latexInput.trim()) return '';
    try {
      return katex.renderToString(latexInput.trim(), {
        displayMode: isBlockMath,
        throwOnError: false,
      });
    } catch {
      return '';
    }
  })();

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-sm font-semibold text-slate-800">{label}</label>}
      <div className="rounded-xl border border-slate-200 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-2.5 py-1.5 bg-slate-50/70 rounded-t-xl">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand('bold')}
            title="In đậm"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand('italic')}
            title="In nghiêng"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <Italic className="w-4 h-4" />
          </button>

          {/* Color picker */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setShowColorMenu((prev) => !prev);
                setShowSymbolMenu(false);
              }}
              title="Màu chữ"
              className="inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors"
            >
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline">Màu chữ</span>
            </button>
            {showColorMenu && (
              <div className="absolute left-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-2 flex items-center gap-1.5">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      execCommand('foreColor', c.hex);
                      setShowColorMenu(false);
                    }}
                    title={c.label}
                    className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition-transform"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="w-px h-5 bg-slate-200 mx-0.5" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand('insertUnorderedList')}
            title="Danh sách gạch đầu dòng"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand('insertOrderedList')}
            title="Danh sách đánh số"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-slate-200 mx-0.5" />

          {/* Scientific symbols */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setShowSymbolMenu((prev) => !prev);
                setShowColorMenu(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Ký hiệu</span>
            </button>
            {showSymbolMenu && (
              <div className="absolute left-0 top-full mt-1 z-30 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-2.5">
                <div className="text-xs font-medium text-slate-500 mb-2">Chèn nhanh ký hiệu khoa học</div>
                <div className="grid grid-cols-7 gap-1">
                  {QUICK_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        insertPlainText(sym);
                        setShowSymbolMenu(false);
                      }}
                      className="h-8 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 hover:bg-blue-50 hover:border-blue-300 transition-colors"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Math LaTeX modal trigger */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShowMathModal(true);
              setShowColorMenu(false);
              setShowSymbolMenu(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <Sigma className="w-3.5 h-3.5" />
            <span>Công thức Toán</span>
          </button>
        </div>

        {/* Editable area */}
        <div className="relative">
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={emitChange}
            onBlur={emitChange}
            data-placeholder={placeholder}
            className={`rich-prose px-3.5 py-2.5 text-sm text-slate-900 outline-none ${minHeightClass} empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400`}
          />
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Mẹo: Có thể gõ công thức LaTeX trực tiếp trong dấu <code className="font-mono text-slate-700">$...$</code> (ví dụ: <code className="font-mono text-slate-700">$x^2 + y^2 = r^2$</code>).
      </p>

      {/* Math formula modal */}
      {showMathModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Chèn công thức Toán học / Khoa học</h3>
              <button
                type="button"
                onClick={() => setShowMathModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Mẫu nhanh</div>
              <div className="flex flex-wrap gap-1.5">
                {MATH_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setLatexInput((prev) => (prev ? `${prev} ${tpl.tex}` : tpl.tex))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-blue-300"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Mã công thức (LaTeX)</label>
              <textarea
                rows={3}
                value={latexInput}
                onChange={(e) => setLatexInput(e.target.value)}
                placeholder="Ví dụ: \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isBlockMath}
                onChange={(e) => setIsBlockMath(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Hiển thị công thức căn giữa riêng một dòng (Block)
            </label>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 min-h-[56px] flex items-center justify-center">
              {mathPreviewHtml ? (
                <div dangerouslySetInnerHTML={{ __html: mathPreviewHtml }} />
              ) : (
                <span className="text-xs text-slate-400">Xem trước công thức sẽ hiển thị tại đây</span>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowMathModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleInsertMath}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                <Check className="w-4 h-4" />
                Chèn vào nội dung
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
