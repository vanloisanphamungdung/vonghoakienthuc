export interface AiVoiceOption {
  id: string;
  label: string;
  gender: 'female' | 'male';
  region: 'Miền Nam';
  description: string;
  prebuiltVoice: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
  speechStyle: string;
  sampleGreeting: string;
  sampleAnswerFeedback: string;
}

export const SOUTHERN_VIETNAMESE_VOICES: AiVoiceOption[] = [
  {
    id: 'nu_mai',
    label: 'Cô Mai (Nữ · Miền Nam)',
    gender: 'female',
    region: 'Miền Nam',
    description: 'Giọng nữ miền Nam dịu dàng, truyền cảm, ngọt ngào',
    prebuiltVoice: 'Kore',
    speechStyle:
      'Warm, gentle, clear Southern Vietnamese (Saigon) female teacher voice. Speak naturally in authentic Southern Vietnamese accent, friendly classroom tone, clear pronunciation.',
    sampleGreeting:
      'Xin chào các em học sinh, cô là cô Mai. Chúc các em trả lời thật tốt câu hỏi này nha!',
    sampleAnswerFeedback:
      'Hoan hô, em trả lời chính xác rồi nè! Cô Mai khen em thật giỏi và nhanh trí nha!',
  },
  {
    id: 'nu_thao',
    label: 'Cô Thảo (Nữ · Miền Nam)',
    gender: 'female',
    region: 'Miền Nam',
    description: 'Giọng nữ miền Nam tươi vui, năng động, hào hứng',
    prebuiltVoice: 'Zephyr',
    speechStyle:
      'Bright, cheerful, energetic Southern Vietnamese (Saigon) young female host voice. Speak clearly in natural Southern Vietnamese accent with lively educational enthusiasm.',
    sampleGreeting:
      'Chào cả lớp mình nha, cô là cô Thảo. Cùng lắng nghe thật kỹ câu hỏi tiếp theo nào!',
    sampleAnswerFeedback:
      'Tuyệt vời quá đi thôi! Đáp án hoàn toàn chính xác rồi nha các bạn ơi!',
  },
  {
    id: 'nu_lan',
    label: 'Cô Lan (Nữ · Miền Nam)',
    gender: 'female',
    region: 'Miền Nam',
    description: 'Giọng nữ miền Nam chậm rãi, rõ chữ, chuẩn mực',
    prebuiltVoice: 'Kore',
    speechStyle:
      'Calm, articulate, measured-pace Southern Vietnamese (Mekong Delta / Saigon) female educator voice. Enunciate every Vietnamese word and number clearly for students.',
    sampleGreeting:
      'Cô Lan xin chào các bạn nhỏ. Bây giờ chúng ta cùng đọc và suy nghĩ câu hỏi sau đây nhé.',
    sampleAnswerFeedback:
      'Đáp án của câu hỏi này rất rõ ràng. Các em hãy ghi nhớ kiến thức quan trọng này nha.',
  },
  {
    id: 'nu_ngoc',
    label: 'Cô Ngọc (Nữ · Miền Nam)',
    gender: 'female',
    region: 'Miền Nam',
    description: 'Giọng nữ miền Nam ân cần, ấm áp, khích lệ học sinh',
    prebuiltVoice: 'Zephyr',
    speechStyle:
      'Sweet, encouraging, affectionate Southern Vietnamese female mentor voice. Warm Saigon intonation, supportive and uplifting when giving feedback on student answers.',
    sampleGreeting:
      'Cô Ngọc mến chào cả lớp. Chúng mình cùng mở bông hoa câu hỏi thật hay hôm nay nha!',
    sampleAnswerFeedback:
      'Giỏi lắm em ơi! Dù câu khó nhưng em đã suy nghĩ rất kỹ và trả lời đúng rồi đó!',
  },
  {
    id: 'nam_minh',
    label: 'Thầy Minh (Nam · Miền Nam)',
    gender: 'male',
    region: 'Miền Nam',
    description: 'Giọng nam miền Nam ấm áp, thân thiện, gần gũi',
    prebuiltVoice: 'Puck',
    speechStyle:
      'Warm, friendly, engaging Southern Vietnamese (Saigon) male teacher voice. Speak naturally with authentic Southern Vietnamese accent and encouraging classroom warmth.',
    sampleGreeting:
      'Chào các em, thầy là thầy Minh đây. Các em hãy chú ý lắng nghe nội dung câu hỏi nha!',
    sampleAnswerFeedback:
      'Quá hay luôn! Thầy Minh chúc mừng câu trả lời chính xác của em nha!',
  },
  {
    id: 'nam_hung',
    label: 'Thầy Hùng (Nam · Miền Nam)',
    gender: 'male',
    region: 'Miền Nam',
    description: 'Giọng nam miền Nam trầm ấm, chững chạc, rõ ràng',
    prebuiltVoice: 'Charon',
    speechStyle:
      'Deep, calm, steady Southern Vietnamese male narrator and teacher voice. Speak clear Southern Vietnamese with authoritative yet approachable classroom rhythm.',
    sampleGreeting:
      'Thầy Hùng xin chào cả lớp. Chúng ta hãy tập trung lắng nghe và giải đáp câu hỏi này.',
    sampleAnswerFeedback:
      'Chính xác rồi! Đây là một câu trả lời rất chắc chắn và đầy thuyết phục.',
  },
  {
    id: 'nam_tuan',
    label: 'Thầy Tuấn (Nam · Miền Nam)',
    gender: 'male',
    region: 'Miền Nam',
    description: 'Giọng nam miền Nam sôi nổi, vui nhộn như MC',
    prebuiltVoice: 'Fenrir',
    speechStyle:
      'Lively, upbeat, enthusiastic Southern Vietnamese (Saigon) male game-show teacher voice. Speak clearly with Southern Vietnamese pronunciation and exciting quiz energy.',
    sampleGreeting:
      'Xin chào tất cả các bạn! Thầy Tuấn đã sẵn sàng đọc câu hỏi thử thách cho lượt quay này rồi!',
    sampleAnswerFeedback:
      'Chính xác trăm phần trăm luôn! Cả lớp cho một tràng pháo tay thật lớn nào!',
  },
  {
    id: 'nam_khoa',
    label: 'Thầy Khoa (Nam · Miền Nam)',
    gender: 'male',
    region: 'Miền Nam',
    description: 'Giọng nam miền Nam nhẹ nhàng, điềm đạm, động viên',
    prebuiltVoice: 'Puck',
    speechStyle:
      'Gentle, patient, reassuring Southern Vietnamese (Saigon / Mekong) male tutor voice. Calm and supportive tone, especially comforting when guiding students toward the right answer.',
    sampleGreeting:
      'Thầy Khoa chào các em nhé. Mình cùng bình tĩnh lắng nghe câu hỏi từ vòng hoa kiến thức nào.',
    sampleAnswerFeedback:
      'Không sao đâu nha, mỗi lần thử là một lần nhớ lâu hơn. Cùng xem đáp án đúng với thầy Khoa nè!',
  },
];

export const DEFAULT_AI_VOICE_ID = 'nu_mai';
export const DEFAULT_AI_ANSWER_VOICE_ID = 'nu_thao';

export function getVoiceById(voiceId?: string): AiVoiceOption {
  return (
    SOUTHERN_VIETNAMESE_VOICES.find((v) => v.id === voiceId) ||
    SOUTHERN_VIETNAMESE_VOICES[0]
  );
}

export function buildAnswerFeedbackText(params: {
  outcome: 'correct' | 'wrong';
  teamName?: string | null;
  spokenAnswer?: string;
  includeAnswer?: boolean;
}): string {
  const subject = params.teamName ? params.teamName : 'em';
  const cleanAnswer = params.spokenAnswer?.trim();

  if (params.outcome === 'correct') {
    const praise = params.teamName
      ? `Hoan hô ${subject}! Câu trả lời hoàn toàn chính xác rồi nha!`
      : 'Hoan hô! Em trả lời hoàn toàn chính xác rồi nha, giỏi quá đi!';
    if (params.includeAnswer && cleanAnswer) {
      return `${praise} Đáp án đúng chính là: ${cleanAnswer}.`;
    }
    return praise;
  }

  const encourage = params.teamName
    ? `Tiếc quá, ${subject} trả lời chưa đúng rồi! Mình cùng cố gắng ở lượt sau nha.`
    : 'Tiếc quá, câu trả lời chưa đúng rồi em ơi! Mình cùng cố gắng ở câu sau nha.';
  if (params.includeAnswer && cleanAnswer) {
    return `${encourage} Đáp án đúng là: ${cleanAnswer}.`;
  }
  return encourage;
}
