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

export function getPopulatedSlotIds(
  slots: { id: string }[],
  questions: Record<
    string,
    { contentHtml?: string; image?: unknown; audio?: unknown; video?: unknown } | undefined
  >
): string[] {
  return slots
    .filter((s) => {
      const q = questions[s.id];
      if (!q) return false;
      return (
        hasMeaningfulQuestionContent(q.contentHtml) ||
        Boolean(q.image || q.audio || q.video)
      );
    })
    .map((s) => s.id);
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
