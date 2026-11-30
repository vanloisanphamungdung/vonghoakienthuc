export type AppView = 'home' | 'wheels' | 'editor' | 'play' | 'history';

export type GameMode = 'individual' | 'class' | 'teams' | 'quick_quiz';

export type SpinSoundStyle = 'classic_tick' | 'woodblock' | 'chime';
export type StopSoundStyle = 'fanfare' | 'bell' | 'applause_synth';
export type BgmStyle =
  | 'game_show_upbeat'
  | 'carnival_festival'
  | 'arcade_energy'
  | 'playful_marimba'
  | 'gentle_focus';
export type SpinSpeed = 'slow' | 'normal' | 'fast';
export type CelebrationEffect = 'confetti' | 'fireworks' | 'stars' | 'none';
export type StageBackgroundId =
  | 'light_clean'
  | 'sky_daylight'
  | 'warm_paper'
  | 'classroom_chalk'
  | 'deep_night';

export type QuestionType =
  | 'open'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'ordering'
  | 'challenge';

export interface QuestionChoiceOption {
  id: string;
  label: string; // A, B, C, D...
  text: string;
}

export interface OrderingItem {
  id: string;
  text: string;
}

export interface WheelSlot {
  id: string;
  label: string;
  color?: string;
  order: number;
}

export interface MediaAttachment {
  type: 'image' | 'audio' | 'video';
  src: string;
  name?: string;
}

export interface QuestionItem {
  id: string;
  slotId: string;
  slotLabel: string;
  questionType?: QuestionType;
  contentHtml: string;
  answerHtml?: string;
  explanationHtml?: string;
  options?: QuestionChoiceOption[];
  correctOptionId?: string;
  trueFalseAnswer?: boolean;
  acceptedAnswers?: string[];
  orderingItems?: OrderingItem[];
  challengeTimeSec?: number;
  image?: MediaAttachment | null;
  audio?: MediaAttachment | null;
  video?: MediaAttachment | null;
  updatedAt: number;
}

export interface TeamItem {
  id: string;
  name: string;
  color: string;
  score: number;
  correctCount: number;
  wrongCount: number;
}

export interface WheelSettings {
  paletteId: string;
  backgroundId: StageBackgroundId;
  spinSoundEnabled: boolean;
  spinSoundStyle: SpinSoundStyle;
  stopSoundEnabled: boolean;
  stopSoundStyle: StopSoundStyle;
  bgmEnabled: boolean;
  bgmStyle: BgmStyle;
  bgmVolume?: number;
  spinDurationSec: number;
  spinSpeed: SpinSpeed;
  celebrationEffect: CelebrationEffect;
  allowRepeatNumbers: boolean;
  showAnswerButton: boolean;
  showScoreboard: boolean;
  enablePenalty: boolean;
  pointsPerCorrect: number;
  pointsPenalty: number;
  aiVoiceEnabled: boolean;
  aiVoiceId: string;
  aiAnswerVoiceId: string;
  autoReadQuestion: boolean;
  autoReadAnswer: boolean;
  autoReadFeedback: boolean;
}

export interface QuickQuizStats {
  totalSpins: number;
  correct: number;
  wrong: number;
}

export interface WheelProject {
  id: string;
  name: string;
  subject: string;
  educationLevel: string;
  grade: string;
  topic: string;
  description?: string;
  slots: WheelSlot[];
  questions: Record<string, QuestionItem>;
  settings: WheelSettings;
  teams: TeamItem[];
  usedSlotIds: string[];
  quickQuizStats: QuickQuizStats;
  createdAt: number;
  updatedAt: number;
}

export interface SpinHistoryRecord {
  id: string;
  wheelId: string;
  wheelName: string;
  timestamp: number;
  slotId: string;
  slotLabel: string;
  questionSnippet: string;
  gameMode: GameMode;
  teamId?: string;
  teamName?: string;
  outcome?: 'correct' | 'wrong' | 'unmarked';
  pointsDelta?: number;
}

export interface ColorPalette {
  id: string;
  name: string;
  colors: string[];
}

export const WHEEL_PALETTES: ColorPalette[] = [
  {
    id: 'floral_garden',
    name: 'Vườn hoa rạng rỡ',
    colors: ['#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#FB7185', '#A855F7', '#14B8A6', '#F97316'],
  },
  {
    id: 'edtech_vivid',
    name: 'Tươi sáng lớp học',
    colors: ['#2563EB', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4', '#F97316', '#14B8A6'],
  },
  {
    id: 'ocean_breeze',
    name: 'Đại dương xanh mát',
    colors: ['#0284C7', '#0EA5E9', '#0D9488', '#2563EB', '#38BDF8', '#059669', '#1D4ED8', '#0F766E'],
  },
  {
    id: 'warm_harvest',
    name: 'Nắng ấm rạng rỡ',
    colors: ['#EA580C', '#D97706', '#DC2626', '#CA8A04', '#E11D48', '#F59E0B', '#B45309', '#FB923C'],
  },
  {
    id: 'pastel_friendly',
    name: 'Dịu mắt thân thiện',
    colors: ['#60A5FA', '#34D399', '#FBBF24', '#F472B6', '#A78BFA', '#2DD4BF', '#FB923C', '#818CF8'],
  },
  {
    id: 'high_contrast',
    name: 'Tương phản máy chiếu',
    colors: ['#1E40AF', '#B45309', '#047857', '#BE123C', '#6D28D9', '#0E7490', '#C2410C', '#374151'],
  },
];

export const STAGE_BACKGROUNDS: {
  id: StageBackgroundId;
  name: string;
  isDark: boolean;
  previewHex: string;
}[] = [
  { id: 'light_clean', name: 'Trắng sáng hiện đại', isDark: false, previewHex: '#F8FAFC' },
  { id: 'sky_daylight', name: 'Bầu trời dịu nhẹ', isDark: false, previewHex: '#F0F9FF' },
  { id: 'warm_paper', name: 'Giấy kem ấm áp', isDark: false, previewHex: '#FEFCE8' },
  { id: 'classroom_chalk', name: 'Bảng xanh lớp học', isDark: true, previewHex: '#0F3D2E' },
  { id: 'deep_night', name: 'Trình chiếu tối nổi bật', isDark: true, previewHex: '#0F172A' },
];

export const EDUCATION_LEVELS = [
  'Mầm non',
  'Tiểu học',
  'THCS',
  'THPT',
  'Đại học / Cao đẳng',
  'Khác',
] as const;

export const GRADE_OPTIONS_BY_LEVEL: Record<string, string[]> = {
  'Mầm non': [
    'Nhà trẻ (24–36 tháng)',
    'Lớp Mầm (3–4 tuổi)',
    'Lớp Chồi (4–5 tuổi)',
    'Lớp Lá (5–6 tuổi)',
  ],
  'Tiểu học': ['Lớp 1', 'Lớp 2', 'Lớp 3', 'Lớp 4', 'Lớp 5'],
  'THCS': ['Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9'],
  'THPT': ['Lớp 10', 'Lớp 11', 'Lớp 12'],
  'Đại học / Cao đẳng': ['Năm nhất', 'Năm hai', 'Năm ba', 'Năm tư', 'Sau đại học'],
  'Khác': ['Tự do / Nhiều độ tuổi'],
};

export const SUBJECT_OPTIONS_BY_LEVEL: Record<string, string[]> = {
  'Mầm non': [
    'Làm quen chữ cái',
    'Làm quen với Toán',
    'Khám phá khoa học',
    'Khám phá xã hội',
    'Âm nhạc',
    'Tạo hình',
    'Thể chất',
    'Kỹ năng sống',
    'Tiếng Anh mầm non',
  ],
  'Tiểu học': [
    'Toán',
    'Tiếng Việt',
    'Tiếng Anh',
    'Tự nhiên và Xã hội',
    'Khoa học',
    'Lịch sử và Địa lý',
    'Tin học',
    'Đạo đức',
    'Công nghệ',
    'Âm nhạc',
    'Mĩ thuật',
    'Hoạt động trải nghiệm',
    'Giáo dục thể chất',
  ],
  'THCS': [
    'Toán',
    'Ngữ văn',
    'Tiếng Anh',
    'Khoa học tự nhiên',
    'Lịch sử và Địa lý',
    'Tin học',
    'Công nghệ',
    'Giáo dục công dân',
    'Nghệ thuật',
    'Hoạt động trải nghiệm, hướng nghiệp',
    'Giáo dục địa phương',
  ],
  'THPT': [
    'Toán',
    'Ngữ văn',
    'Tiếng Anh',
    'Vật lí',
    'Hóa học',
    'Sinh học',
    'Lịch sử',
    'Địa lí',
    'Tin học',
    'Công nghệ',
    'Giáo dục kinh tế và pháp luật',
    'Giáo dục quốc phòng và an ninh',
    'Hoạt động trải nghiệm, hướng nghiệp',
  ],
  'Đại học / Cao đẳng': [
    'Tin học / CNTT',
    'Ngoại ngữ',
    'Kinh tế - Quản trị',
    'Khoa học cơ bản',
    'Kỹ năng mềm',
    'Chuyên ngành tổng hợp',
  ],
  'Khác': [
    'Kiến thức tổng hợp',
    'Kỹ năng sống',
    'Ngoại ngữ',
    'Tin học',
    'Sinh hoạt ngoại khóa',
  ],
};

export const TEAM_COLORS = [
  '#2563EB',
  '#DC2626',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#4F46E5',
];

export const GAME_MODE_LABELS: Record<GameMode, { label: string; description: string }> = {
  individual: {
    label: 'Cá nhân',
    description: 'Học sinh tự quay và trả lời câu hỏi, giáo viên đánh giá kết quả.',
  },
  class: {
    label: 'Cả lớp',
    description: 'Giáo viên điều khiển trên màn hình lớn, cả lớp cùng tham gia trả lời.',
  },
  teams: {
    label: 'Chia đội',
    description: 'Quản lý nhiều đội thi đấu, chọn đội theo lượt và cộng/trừ điểm trực tiếp.',
  },
  quick_quiz: {
    label: 'Kiểm tra nhanh',
    description: 'Theo dõi tiến độ số câu đã sử dụng và thống kê nhanh số câu đúng, sai.',
  },
};

export const QUESTION_TYPE_META: Record<
  QuestionType,
  { label: string; shortLabel: string; description: string }
> = {
  open: {
    label: 'Tự luận / Hỏi đáp',
    shortLabel: 'Tự luận',
    description: 'Học sinh trả lời trực tiếp bằng lời hoặc ghi bảng, giáo viên mở đáp án đối chiếu.',
  },
  multiple_choice: {
    label: 'Trắc nghiệm (A, B, C, D)',
    shortLabel: 'Trắc nghiệm',
    description: 'Các đáp án hiển thị thành thẻ tương tác để chọn và chấm điểm tự động ngay lập tức.',
  },
  true_false: {
    label: 'Đúng / Sai',
    shortLabel: 'Đúng / Sai',
    description: 'Nhận định nhanh Đúng hoặc Sai với nút chọn trực quan trên màn hình trình chiếu.',
  },
  fill_blank: {
    label: 'Điền vào chỗ trống',
    shortLabel: 'Điền khuyết',
    description: 'Nhập từ khóa hoặc con số còn thiếu để hệ thống tự kiểm tra đáp án chính xác.',
  },
  ordering: {
    label: 'Sắp xếp thứ tự',
    shortLabel: 'Sắp xếp',
    description: 'Các bước hoặc dữ kiện được xáo trộn ngẫu nhiên để học sinh sắp xếp lại đúng trình tự.',
  },
  challenge: {
    label: 'Thử thách / Nhiệm vụ',
    shortLabel: 'Thử thách',
    description: 'Hoạt động vận động, đố vui nhanh hoặc thử thách nhóm kèm đồng hồ đếm ngược.',
  },
};

export const BGM_STYLE_OPTIONS: {
  id: BgmStyle;
  label: string;
  description: string;
}[] = [
  {
    id: 'game_show_upbeat',
    label: 'Gameshow Sôi động',
    description: 'Nhịp trống rộn ràng, bass nảy và giai điệu marimba bùng nổ không khí lớp học',
  },
  {
    id: 'carnival_festival',
    label: 'Lễ hội Vui nhộn',
    description: 'Tiết tấu lễ hội tươi vui, kèn vui nhộn kích thích hào hứng thi đua',
  },
  {
    id: 'arcade_energy',
    label: 'Nhịp điệu Chinh phục',
    description: 'Hòa âm điện tử giàu năng lượng cho vòng tăng tốc và thử thách đồng đội',
  },
  {
    id: 'playful_marimba',
    label: 'Marimba Vui tươi',
    description: 'Âm sắc gõ gỗ kết hợp bass nhẹ nhàng, gần gũi cho Tiểu học & Mầm non',
  },
  {
    id: 'gentle_focus',
    label: 'Giai điệu Tập trung',
    description: 'Hòa âm êm dịu giúp học sinh suy nghĩ bình tĩnh khi đọc câu hỏi khó',
  },
];

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultSettings(): WheelSettings {
  return {
    paletteId: 'edtech_vivid',
    backgroundId: 'light_clean',
    spinSoundEnabled: true,
    spinSoundStyle: 'classic_tick',
    stopSoundEnabled: true,
    stopSoundStyle: 'fanfare',
    bgmEnabled: true,
    bgmStyle: 'game_show_upbeat',
    bgmVolume: 0.7,
    spinDurationSec: 5,
    spinSpeed: 'normal',
    celebrationEffect: 'confetti',
    allowRepeatNumbers: true,
    showAnswerButton: true,
    showScoreboard: true,
    enablePenalty: false,
    pointsPerCorrect: 10,
    pointsPenalty: 5,
    aiVoiceEnabled: true,
    aiVoiceId: 'nu_mai',
    aiAnswerVoiceId: 'nu_thao',
    autoReadQuestion: false,
    autoReadAnswer: true,
    autoReadFeedback: true,
  };
}

export function createBlankWheelProject(overrides?: Partial<WheelProject>): WheelProject {
  const now = Date.now();
  return {
    id: createId('wheel'),
    name: '',
    subject: '',
    educationLevel: 'Tiểu học',
    grade: '',
    topic: '',
    description: '',
    slots: [],
    questions: {},
    settings: createDefaultSettings(),
    teams: [],
    usedSlotIds: [],
    quickQuizStats: { totalSpins: 0, correct: 0, wrong: 0 },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
