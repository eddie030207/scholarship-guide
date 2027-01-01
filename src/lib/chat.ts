// 환경변수로 정한 AI 서비스에 묻는다. OpenAI 형식의 API면 어디든 쓸 수 있어서, 코드를 고치지 않고 바꿔 끼운다.
import type { Ai, Chat } from './answer.ts';

/** 단계마다 모델을 두 개까지 차례로 불러도 서버 함수의 제한 시간(30초) 안에 끝나게 한다. */
const PICK = { timeout: 5_000, maxTokens: 500 };
const WRITE = { timeout: 8_000, maxTokens: 1_500 };

interface Model {
  name: string;
  /** 답하기 전에 생각하는 정도다. 쓸 수 있는 값은 모델마다 다르다. */
  effort?: string;
}

export interface AiSettings {
  baseUrl: string;
  apiKey: string;
  pickModels: Model[];
  writeModels: Model[];
}

/** 하나라도 비어 있으면 AI 없이 공지만 찾아 주도록 null을 돌려준다. */
export function readSettings(env: Record<string, string | undefined>): AiSettings | null {
  const { AI_BASE_URL, AI_API_KEY, AI_MODELS, AI_PICK_MODELS } = env;
  if (!AI_BASE_URL || !AI_API_KEY || !AI_MODELS) return null;
  return {
    baseUrl: AI_BASE_URL.replace(/\/+$/, ''),
    apiKey: AI_API_KEY,
    pickModels: parseModels(AI_PICK_MODELS || AI_MODELS),
    writeModels: parseModels(AI_MODELS),
  };
}

/** "이름@low, 다른이름" 꼴을 읽는다. */
const parseModels = (text: string): Model[] =>
  text.split(',').map((entry) => {
    const [name, effort] = entry.trim().split('@');
    return { name, effort };
  });

export function createAi(settings: AiSettings, send: typeof fetch = fetch): Ai {
  /** 앞의 모델이 무료 한도를 넘었거나 실패하면 다음 모델로 넘어간다. */
  const chatWith =
    (models: Model[], { timeout, maxTokens }: typeof PICK): Chat =>
    async (messages) => {
      let failure: unknown;
      for (const { name, effort } of models) {
        try {
          const response = await send(`${settings.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: name,
              messages,
              reasoning_effort: effort,
              temperature: 0.1,
              max_tokens: maxTokens,
              response_format: { type: 'json_object' },
            }),
            signal: AbortSignal.timeout(timeout),
          });
          if (!response.ok) throw new Error(`AI 서비스 응답 ${response.status}`);
          const { choices } = await response.json();
          return choices[0].message.content;
        } catch (error) {
          failure = error;
        }
      }
      throw failure;
    };
  return { pick: chatWith(settings.pickModels, PICK), write: chatWith(settings.writeModels, WRITE) };
}
