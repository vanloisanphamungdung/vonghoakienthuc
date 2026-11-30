import { SpinHistoryRecord, WheelProject, createDefaultSettings, createId } from '../types/wheel';

const DB_NAME = 'KnowledgeWheelDB';
const DB_VERSION = 1;
const STORE_WHEELS = 'wheels';
const STORE_HISTORY = 'history';
const STORE_META = 'appMeta';

const LS_FALLBACK_WHEELS = 'kw_fallback_wheels_v1';
const LS_FALLBACK_HISTORY = 'kw_fallback_history_v1';
const LS_FALLBACK_META = 'kw_fallback_meta_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không được hỗ trợ trên trình duyệt này.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WHEELS)) {
        const wheelStore = db.createObjectStore(STORE_WHEELS, { keyPath: 'id' });
        wheelStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const histStore = db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
        histStore.createIndex('wheelId', 'wheelId', { unique: false });
        histStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
  });
}

function normalizeWheel(raw: unknown): WheelProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const now = Date.now();
  const slots = Array.isArray(obj.slots)
    ? obj.slots
        .filter((s) => s && typeof s === 'object')
        .map((s, idx) => {
          const slot = s as Record<string, unknown>;
          return {
            id: typeof slot.id === 'string' && slot.id ? slot.id : createId('slot'),
            label: typeof slot.label === 'string' ? slot.label : String(idx + 1),
            color: typeof slot.color === 'string' ? slot.color : undefined,
            order: typeof slot.order === 'number' ? slot.order : idx,
          };
        })
    : [];

  const questions: WheelProject['questions'] = {};
  if (obj.questions && typeof obj.questions === 'object') {
    for (const [key, val] of Object.entries(obj.questions as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        const q = val as Record<string, unknown>;
        const slotId = typeof q.slotId === 'string' && q.slotId ? q.slotId : key;
        const validTypes = new Set([
          'open',
          'multiple_choice',
          'true_false',
          'fill_blank',
          'ordering',
          'challenge',
        ]);
        const qType =
          typeof q.questionType === 'string' && validTypes.has(q.questionType)
            ? (q.questionType as WheelProject['questions'][string]['questionType'])
            : 'open';
        questions[slotId] = {
          id: typeof q.id === 'string' && q.id ? q.id : createId('q'),
          slotId,
          slotLabel: typeof q.slotLabel === 'string' ? q.slotLabel : '',
          questionType: qType,
          contentHtml: typeof q.contentHtml === 'string' ? q.contentHtml : '',
          answerHtml: typeof q.answerHtml === 'string' ? q.answerHtml : '',
          explanationHtml: typeof q.explanationHtml === 'string' ? q.explanationHtml : '',
          options: Array.isArray(q.options)
            ? (q.options as WheelProject['questions'][string]['options'])
            : undefined,
          correctOptionId: typeof q.correctOptionId === 'string' ? q.correctOptionId : undefined,
          trueFalseAnswer: typeof q.trueFalseAnswer === 'boolean' ? q.trueFalseAnswer : undefined,
          acceptedAnswers: Array.isArray(q.acceptedAnswers)
            ? q.acceptedAnswers.filter((a): a is string => typeof a === 'string')
            : undefined,
          orderingItems: Array.isArray(q.orderingItems)
            ? (q.orderingItems as WheelProject['questions'][string]['orderingItems'])
            : undefined,
          challengeTimeSec:
            typeof q.challengeTimeSec === 'number' ? q.challengeTimeSec : undefined,
          image: q.image && typeof q.image === 'object' ? (q.image as WheelProject['questions'][string]['image']) : null,
          audio: q.audio && typeof q.audio === 'object' ? (q.audio as WheelProject['questions'][string]['audio']) : null,
          video: q.video && typeof q.video === 'object' ? (q.video as WheelProject['questions'][string]['video']) : null,
          updatedAt: typeof q.updatedAt === 'number' ? q.updatedAt : now,
        };
      }
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : createId('wheel'),
    name: typeof obj.name === 'string' ? obj.name : 'Vòng quay chưa đặt tên',
    subject: typeof obj.subject === 'string' ? obj.subject : '',
    educationLevel: typeof obj.educationLevel === 'string' ? obj.educationLevel : 'Tiểu học',
    grade: typeof obj.grade === 'string' ? obj.grade : '',
    topic: typeof obj.topic === 'string' ? obj.topic : '',
    description: typeof obj.description === 'string' ? obj.description : '',
    slots,
    questions,
    settings: {
      ...createDefaultSettings(),
      ...(obj.settings && typeof obj.settings === 'object' ? (obj.settings as Partial<WheelProject['settings']>) : {}),
    },
    teams: Array.isArray(obj.teams) ? (obj.teams as WheelProject['teams']) : [],
    usedSlotIds: Array.isArray(obj.usedSlotIds) ? (obj.usedSlotIds as string[]) : [],
    quickQuizStats:
      obj.quickQuizStats && typeof obj.quickQuizStats === 'object'
        ? (obj.quickQuizStats as WheelProject['quickQuizStats'])
        : { totalSpins: 0, correct: 0, wrong: 0 },
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : now,
  };
}

export async function loadAllWheels(): Promise<WheelProject[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_WHEELS, 'readonly');
      const store = tx.objectStore(STORE_WHEELS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || [])
          .map(normalizeWheel)
          .filter((w): w is WheelProject => w !== null)
          .sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_WHEELS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.map(normalizeWheel).filter((w): w is WheelProject => w !== null)
        : [];
    } catch {
      return [];
    }
  }
}

export async function saveWheel(wheel: WheelProject): Promise<void> {
  const updated: WheelProject = { ...wheel, updatedAt: Date.now() };
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WHEELS, 'readwrite');
      const store = tx.objectStore(STORE_WHEELS);
      const req = store.put(updated);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existing = await loadAllWheels();
    const next = [updated, ...existing.filter((w) => w.id !== updated.id)];
    localStorage.setItem(LS_FALLBACK_WHEELS, JSON.stringify(next));
  }
}

export async function deleteWheelFromDB(wheelId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WHEELS, 'readwrite');
      const store = tx.objectStore(STORE_WHEELS);
      const req = store.delete(wheelId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existing = await loadAllWheels();
    const next = existing.filter((w) => w.id !== wheelId);
    localStorage.setItem(LS_FALLBACK_WHEELS, JSON.stringify(next));
  }
}

export async function loadAllHistory(): Promise<SpinHistoryRecord[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readonly');
      const store = tx.objectStore(STORE_HISTORY);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = ((req.result || []) as SpinHistoryRecord[]).sort((a, b) => b.timestamp - a.timestamp);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_HISTORY);
      return raw ? (JSON.parse(raw) as SpinHistoryRecord[]) : [];
    } catch {
      return [];
    }
  }
}

export async function saveHistoryRecord(record: SpinHistoryRecord): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      const store = tx.objectStore(STORE_HISTORY);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existing = await loadAllHistory();
    const next = [record, ...existing.filter((r) => r.id !== record.id)];
    localStorage.setItem(LS_FALLBACK_HISTORY, JSON.stringify(next));
  }
}

export async function clearHistoryFromDB(wheelId?: string): Promise<void> {
  try {
    const db = await openDB();
    if (!wheelId) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readwrite');
        const req = tx.objectStore(STORE_HISTORY).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } else {
      const all = await loadAllHistory();
      const toDelete = all.filter((h) => h.wheelId === wheelId);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readwrite');
        const store = tx.objectStore(STORE_HISTORY);
        for (const item of toDelete) {
          store.delete(item.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } catch {
    if (!wheelId) {
      localStorage.removeItem(LS_FALLBACK_HISTORY);
    } else {
      const existing = await loadAllHistory();
      localStorage.setItem(
        LS_FALLBACK_HISTORY,
        JSON.stringify(existing.filter((h) => h.wheelId !== wheelId))
      );
    }
  }
}

export async function getMetaValue<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_META);
      const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      return (map[key] as T) ?? null;
    } catch {
      return null;
    }
  }
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const req = tx.objectStore(STORE_META).put({ key, value });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(LS_FALLBACK_META);
    const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    map[key] = value;
    localStorage.setItem(LS_FALLBACK_META, JSON.stringify(map));
  }
}

export interface KnowledgeWheelBackupPayload {
  schemaVersion: 1;
  exportedAt: number;
  appName: string;
  wheels: WheelProject[];
  history?: SpinHistoryRecord[];
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedJsonPayload(rawText: string): {
  wheels: WheelProject[];
  history: SpinHistoryRecord[];
} {
  const parsed = JSON.parse(rawText) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Tệp JSON không đúng cấu trúc dữ liệu vòng quay.');
  }
  const obj = parsed as Record<string, unknown>;

  if (Array.isArray(obj.wheels)) {
    const wheels = obj.wheels.map(normalizeWheel).filter((w): w is WheelProject => w !== null);
    const history = Array.isArray(obj.history) ? (obj.history as SpinHistoryRecord[]) : [];
    if (wheels.length === 0 && obj.wheels.length > 0) {
      throw new Error('Không đọc được dữ liệu vòng quay hợp lệ từ tệp sao lưu.');
    }
    return { wheels, history };
  }

  // Single wheel export format
  if ('slots' in obj || 'name' in obj) {
    const single = normalizeWheel(obj);
    if (!single) {
      throw new Error('Dữ liệu vòng quay không hợp lệ.');
    }
    return { wheels: [single], history: [] };
  }

  throw new Error('Tệp JSON không phải là dữ liệu của Vòng Hoa Kiến Thức.');
}
