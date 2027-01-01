// 환경변수로 정한 AI 서비스에 묻는다. OpenAI 형식의 API면 어디든 쓸 수 있어서, 코드를 고치지 않고 바꿔 끼운다.
import type { Ai, Chat } from './answer.ts';

/** timeout은 모델 하나를, total은 예비 모델까지 합쳐 기다리는 시간이다. 두 단계를 더해도 서버 함수의 제한 시간(30초) 안에 끝난다. */
const PICK = { timeout: 5_000, total: 9_000, maxTokens: 500 };
const WRITE = { timeout: 9_000, total: 18_000, maxTokens: 1_500 };

interface Model {
  name: string;
  /** 답하기 전에 생각하는 정도다. 쓸 수 있는 값은 모델마다 다르다. */
  effort?: string;
  baseUrl: string;
  apiKey: string;
}

export interface AiSettings {
  pickModels: Model[];
  writeModels: Model[];
}

type Env = Record<string, string | undefined>;

/** 기본 서비스의 값이 하나라도 비어 있으면 AI 없이 공지만 찾아 주도록 null을 돌려준다. 예비 서비스는 없어도 된다. */
export function readSettings(env: Env): AiSettings | null {
  const main = readService(env, 'AI');
  const backup = readService(env, 'AI_BACKUP');
  return (
    main && {
      pickModels: withBackup(main.pickModels, backup?.pickModels),
      writeModels: withBackup(main.writeModels, backup?.writeModels),
    }
  );
}

/** 첫 모델이 한도를 넘으면 예비 서비스의 모델을 먼저 쓰고, 그래도 안 되면 기본 서비스의 나머지 모델을 쓴다. */
const withBackup = ([first, ...rest]: Model[], backup: Model[] = []) => [first, ...backup, ...rest];

function readService(env: Env, prefix: string): AiSettings | null {
  const baseUrl = env[`${prefix}_BASE_URL`]?.replace(/\/+$/, '');
  const apiKey = env[`${prefix}_API_KEY`];
  const models = env[`${prefix}_MODELS`];
  if (!baseUrl || !apiKey || !models) return null;
  /** "이름@low, 다른이름" 꼴을 읽는다. "@cf/…"처럼 이름이 @로 시작하는 서비스도 있다. */
  const parse = (text: string): Model[] =>
    text.split(',').map((entry) => {
      const [, name, effort] = /^(.+?)(?:@([a-z]+))?$/.exec(entry.trim())!;
      return { name, effort, baseUrl, apiKey };
    });
  return { pickModels: parse(env[`${prefix}_PICK_MODELS`] || models), writeModels: parse(models) };
}

export function createAi(settings: AiSettings, send: typeof fetch = fetch): Ai {
  /** 앞의 모델이 무료 한도를 넘었거나 실패하면 다음 모델로 넘어간다. */
  const chatWith =
    (models: Model[], { timeout, total, maxTokens }: typeof PICK): Chat =>
    async (messages) => {
      const deadline = AbortSignal.timeout(total);
      let failure: unknown;
      for (const { name, effort, baseUrl, apiKey } of models) {
        try {
          const response = await send(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: name,
              messages,
              reasoning_effort: effort,
              temperature: 0.1,
              max_tokens: maxTokens,
              response_format: { type: 'json_object' },
            }),
            signal: AbortSignal.any([AbortSignal.timeout(timeout), deadline]),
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
