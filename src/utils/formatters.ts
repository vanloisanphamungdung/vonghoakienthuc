import type { QuestionItem } from '../types/wheel';

/**
 * Generates a cryptographically uniform random float in [0, 1).
 */
export function cryptoRandomFloat(): number {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

/**
 * Computes accessible high-contrast text color (#FFFFFF or #0F172A) for any hex slice color.
 */
export function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.36 ? '#0F172A' : '#FFFFFF';
}

const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'SPAN',
  'UL',
  'OL',
  'LI',
  'P',
  'DIV',
  'BR',
  'SUB',
  'SUP',
]);

/**
 * Sanitizes rich HTML from contentEditable before storage or rendering.
 */
export function sanitizeRichHtml(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const safeEl = document.createElement(tag.toLowerCase());
    if (tag === 'SPAN' && el.style && el.style.color) {
      safeEl.style.color = el.style.color;
    }
    if (tag === 'FONT') {
      const color = el.getAttribute('color');
      const span = document.createElement('span');
      if (color) span.style.color = color;
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) span.appendChild(cleaned);
      });
      return span;
    }

    el.childNodes.forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) safeEl.appendChild(cleaned);
    });
    return safeEl;
  };

  const out = document.createElement('div');
  root.childNodes.forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) out.appendChild(cleaned);
  });
  return out.innerHTML;
}

export function stripHtmlToText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

export function hasMeaningfulQuestionContent(html?: string): boolean {
  if (!html) return false;
  return stripHtmlToText(html).length > 0;
}

export function isQuestionPopulated(q?: QuestionItem | null): boolean {
  if (!q) return false;
  if (hasMeaningfulQuestionContent(q.contentHtml)) return true;
  if (q.image || q.audio || q.video) return true;
  if (q.questionType === 'multiple_choice' && q.options?.some((o) => o.text.trim().length > 0)) {
    return true;
  }
  if (q.questionType === 'ordering' && q.orderingItems?.some((item) => item.text.trim().length > 0)) {
    return true;
  }
  return false;
}

export function getPopulatedSlotIds(
  slots: { id: string }[],
  questions: Record<string, QuestionItem | undefined>
): string[] {
  return slots.filter((s) => isQuestionPopulated(questions[s.id])).map((s) => s.id);
}

export function normalizeAnswerCompare(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.。,，!！?？;；:]+$/g, '')
    .trim();
}

export function extractYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/embed/')) return url.trim();
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '').trim();
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function formatDateTimeVi(timestamp: number): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function prepareTextForSpeech(html: string): string {
  if (!html) return '';
  let text = stripHtmlToText(html);
  // Remove LaTeX $ delimiters and convert common math/science tokens to natural Vietnamese
  text = text
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 phần $2')
    .replace(/\\sqrt\{([^}]+)\}/g, 'căn bậc hai của $1')
    .replace(/\^2\b/g, ' bình phương')
    .replace(/\^3\b/g, ' lập phương')
    .replace(/\\times|×/g, ' nhân ')
    .replace(/\\div|÷/g, ' chia ')
    .replace(/\\le|≤/g, ' nhỏ hơn hoặc bằng ')
    .replace(/\\ge|≥/g, ' lớn hơn hoặc bằng ')
    .replace(/\\neq|≠/g, ' khác ')
    .replace(/\\approx|≈/g, ' xấp xỉ ')
    .replace(/\\pi|π/g, ' pi ')
    .replace(/\\rightleftharpoons|⇌/g, ' phản ứng thuận nghịch tạo thành ')
    .replace(/\\rightarrow|→/g, ' suy ra ')
    .replace(/=/g, ' bằng ')
    .replace(/\+/g, ' cộng ')
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

export function buildQuestionSpeechText(slotLabel: string, q: QuestionItem): string {
  const main = prepareTextForSpeech(q.contentHtml);
  const qType = q.questionType || 'open';

  if (qType === 'multiple_choice') {
    const filledOpts = (q.options || []).filter((o) => o.text.trim().length > 0);
    const optsText = filledOpts.map((o) => `Đáp án ${o.label}: ${o.text.trim()}`).join('. ');
    return `Câu hỏi trắc nghiệm số ${slotLabel}. ${main}${optsText ? `. Các lựa chọn gồm: ${optsText}` : ''}`;
  }
  if (qType === 'true_false') {
    return `Câu hỏi Đúng hay Sai số ${slotLabel}. ${main}`;
  }
  if (qType === 'fill_blank') {
    return `Câu hỏi điền vào chỗ trống số ${slotLabel}. ${main}`;
  }
  if (qType === 'ordering') {
    return `Câu hỏi sắp xếp thứ tự số ${slotLabel}. ${main}`;
  }
  if (qType === 'challenge') {
    return `Thử thách ô số ${slotLabel}. ${main}`;
  }
  return `Câu hỏi số ${slotLabel}. ${main}`;
}

export function buildAnswerSpeechText(q: QuestionItem): string {
  const qType = q.questionType || 'open';
  if (qType === 'multiple_choice' && q.correctOptionId) {
    const opt = q.options?.find((o) => o.id === q.correctOptionId);
    if (opt) {
      return `${opt.label}: ${opt.text}`.trim();
    }
  }
  if (qType === 'true_false' && typeof q.trueFalseAnswer === 'boolean') {
    const extra = prepareTextForSpeech(q.answerHtml || '');
    const tf = q.trueFalseAnswer ? 'Đúng' : 'Sai';
    return extra ? `${tf}. ${extra}` : tf;
  }
  if (qType === 'ordering' && q.orderingItems && q.orderingItems.length > 0) {
    const valid = q.orderingItems.filter((i) => i.text.trim().length > 0);
    if (valid.length > 0) {
      return valid.map((item, idx) => `Bước ${idx + 1}: ${item.text.trim()}`).join('. ');
    }
  }
  if (qType === 'fill_blank' && q.acceptedAnswers && q.acceptedAnswers.length > 0 && !hasMeaningfulQuestionContent(q.answerHtml)) {
    return q.acceptedAnswers[0];
  }
  return prepareTextForSpeech(q.answerHtml || '');
}
