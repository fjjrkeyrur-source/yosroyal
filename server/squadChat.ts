import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';
import type { Express, Request, Response } from 'express';

const SQUAD_CHAT_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-helium',
];
const SQUAD_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const SQUAD_TTS_DESIGN_MODEL = 'gemini-3.8-flash-tts';
const SQUAD_TTS_BACKUP_MODEL = 'gemini-3.1-flash-tts-preview';
const SQUAD_TTS_FALLBACK25_MODEL = 'gemini-2.5-flash-preview-tts';
const SQUAD_TTS_LIVE_MODEL = 'gemini-4-live';

let cachedWhite444RefB64: string | null | undefined = undefined;
function getWhite444Ref16kB64(): string | null {
  if (cachedWhite444RefB64 !== undefined) return cachedWhite444RefB64;
  try {
    const refPath = path.join(process.cwd(), 'server', 'assets', 'white444_ref_16k.pcm');
    if (fs.existsSync(refPath)) {
      cachedWhite444RefB64 = fs.readFileSync(refPath).toString('base64');
      return cachedWhite444RefB64;
    }
  } catch {
    // ignore asset read errors
  }
  cachedWhite444RefB64 = null;
  return null;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// TTS and Live API require v1beta (SDK 3.0+ defaults to v1).
// Disable SDK auto-retries on 429 so exhausted models fail over immediately instead of stalling 32s.
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
    retryOptions: { attempts: 1 },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

async function generateLiveApiTts(
  text: string,
  voiceName: string,
  styleHint?: string,
  useWhite444Ref = false,
): Promise<{ mimeType: string; audioBase64: string }> {
  const chunks: Buffer[] = [];
  let detectedMime = 'audio/pcm;rate=24000';
  const ref16kB64 = useWhite444Ref ? getWhite444Ref16kB64() : null;

  await new Promise<void>(async (resolve, reject) => {
    let settled = false;
    let sessionRef: { close: () => void } | null = null;
    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        sessionRef?.close();
      } catch {
        // ignore close error
      }
      if (err) reject(err);
      else resolve();
    };
    const timer = setTimeout(() => {
      if (chunks.length > 0) finish();
      else finish(new Error('TTS_TIMEOUT'));
    }, 16_000);

    const sysPrompt = ref16kB64
      ? 'You are a voice-only text-to-speech reader. The user attaches a short reference voice clip ONLY so you match that exact Moroccan speaker vocal pitch (~84Hz deep chesty calm baritone), flat steady relaxed pacing, and authentic Moroccan Darija accent. NEVER repeat or transcribe words from the reference clip. Speak ONLY the exact target sentence provided by the user.'
      : styleHint
        ? `You are a voice-only text-to-speech reader. Read ONLY the exact sentence provided by the user aloud in authentic Moroccan Darija Arabic. Vocal style: ${styleHint}. Do NOT add greetings, comments, or extra words.`
        : 'You are a voice-only text-to-speech reader for a gaming squad. Read ONLY the exact sentence provided by the user aloud in natural Moroccan Darija Arabic. Do NOT add greetings, explanations, translations, or extra words.';

    try {
      const session = await liveAi.live.connect({
        model: SQUAD_TTS_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          systemInstruction: sysPrompt,
        },
        callbacks: {
          onmessage: (msg) => {
            for (const part of msg.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                if (part.inlineData.mimeType) {
                  detectedMime = part.inlineData.mimeType;
                }
                chunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (msg.serverContent?.turnComplete) {
              finish();
            }
          },
          onerror: (err) => finish(err),
          onclose: () => {
            if (chunks.length > 0) finish();
            else finish(new Error('Live TTS session closed without audio'));
          },
        },
      });
      sessionRef = session;
      if (ref16kB64) {
        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: 'audio/pcm;rate=16000', data: ref16kB64 } },
                { text: `Read verbatim ONLY this line in the exact reference speaker tone: ${text}` },
              ],
            },
          ],
          turnComplete: true,
        });
      } else {
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text }] }],
          turnComplete: true,
        });
      }
    } catch (err) {
      finish(err);
    }
  });

  if (chunks.length === 0) {
    throw new Error('Empty audio returned by Live TTS');
  }
  const combinedBase64 = Buffer.concat(chunks).toString('base64');
  const isRawPcm = /audio\/(l16|pcm)/i.test(detectedMime);
  return {
    mimeType: isRawPcm ? 'audio/wav' : detectedMime,
    audioBase64: isRawPcm ? pcmToWavBase64(combinedBase64, detectedMime) : combinedBase64,
  };
}

async function generateFallback25Tts(
  text: string,
  voiceName: string,
): Promise<{ mimeType: string; audioBase64: string }> {
  const response = await withTimeout(
    audioAi.models.generateContent({
      model: SQUAD_TTS_FALLBACK25_MODEL,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    }),
    26_000,
  );
  const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!part?.data) {
    throw new Error('Empty audio returned by 2.5 TTS fallback');
  }
  const rawMime = part.mimeType || 'audio/L16;codec=pcm;rate=24000';
  const isRawPcm = /audio\/(l16|pcm)/i.test(rawMime);
  return {
    mimeType: isRawPcm ? 'audio/wav' : rawMime,
    audioBase64: isRawPcm ? pcmToWavBase64(part.data, rawMime) : part.data,
  };
}

function applyWarmHeadsetEq(audioBase64: string, isWav: boolean): string {
  try {
    const buf = Buffer.from(audioBase64, 'base64');
    const dataOffset = isWav ? 44 : 0;
    if (buf.length <= dataOffset + 8) return audioBase64;
    if (isWav && buf.toString('ascii', 0, 4) !== 'RIFF') return audioBase64;

    // Matches measured White444 headset-mic spectrum (~40% <230Hz, ~54% mid, ~6% >1.3kHz)
    let lpLow = 0;
    let lpHi = 0;
    const alphaLow = 0.06; // ~230 Hz chesty body knee at 24kHz
    const alphaHi = 0.52;  // gentle high roll-off to match close headset mic
    const out = Buffer.from(buf);
    for (let i = dataOffset; i + 1 < out.length; i += 2) {
      const raw = out.readInt16LE(i) / 32768;
      lpLow += alphaLow * (raw - lpLow);
      lpHi += alphaHi * (raw - lpHi);
      const mixed = lpHi + lpLow * 0.55;
      const soft = Math.tanh(mixed * 1.04);
      const clamped = Math.max(-32767, Math.min(32767, Math.round(soft * 32767)));
      out.writeInt16LE(clamped, i);
    }
    return out.toString('base64');
  } catch {
    return audioBase64;
  }
}

function pcmToWavBase64(pcmBase64: string, mimeType: string): string {
  const pcm = Buffer.from(pcmBase64, 'base64');
  const rateMatch = /rate=(\d+)/i.exec(mimeType);
  const chMatch = /channels=(\d+)/i.exec(mimeType);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const numChannels = chMatch ? Number(chMatch[1]) || 1 : 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString('base64');
}

const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 48;
const modelCooldownUntil = new Map<string, number>();
const inflightTts = new Map<string, Promise<{ mimeType: string; audioBase64: string }>>();
const TTS_REQUEST_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('TTS_TIMEOUT')), ms);
    promise.then(
      (val) => {
        clearTimeout(id);
        resolve(val);
      },
      (err) => {
        clearTimeout(id);
        reject(err);
      },
    );
  });
}

interface SquadVoiceProfile {
  model: string;
  fallbackModel: string;
  voice: string;
  language?: string;
  style: string;
}

function getSquadVoiceProfile(memberId: string, sender: string): SquadVoiceProfile {
  if (memberId === 'owner_sq_simo' || sender === 'سيمو') {
    return {
      model: SQUAD_TTS_MODEL,
      fallbackModel: SQUAD_TTS_DESIGN_MODEL,
      voice: 'Umbriel',
      language: 'ar-MA',
      style:
        'Young Moroccan male gaming squad medic speaking into a headset mic, calm warm reassuring steady tone, authentic Moroccan Darija Arabic accent and natural rhythm',
    };
  }
  if (memberId === 'owner_sq_abu_refai' || sender === 'ابو رفاعي') {
    return {
      model: SQUAD_TTS_MODEL,
      fallbackModel: SQUAD_TTS_DESIGN_MODEL,
      voice: 'Fenrir',
      language: 'ar-MA',
      style:
        'Moroccan male battle royale squad leader speaking naturally into a headset mic, deep bold charismatic confident tone, authentic Moroccan Darija Arabic accent and natural rhythm',
    };
  }
  if (memberId === 'owner_sq_white444' || sender === 'وايت444') {
    return {
      model: SQUAD_TTS_DESIGN_MODEL,
      fallbackModel: SQUAD_TTS_MODEL,
      voice: 'Charon',
      language: 'ar-MA',
      style:
        'Young Moroccan male Free Fire pro gamer (White444) speaking Moroccan Darija into a close headset mic: ~84Hz deep calm baritone with chesty resonance and flat steady relaxed pacing, no shouting',
    };
  }
  if (memberId === 'owner_sq_m10' || sender.toUpperCase() === 'M10') {
    return {
      model: SQUAD_TTS_MODEL,
      fallbackModel: SQUAD_TTS_DESIGN_MODEL,
      voice: 'Orus',
      language: 'ar-MA',
      style:
        'Young Moroccan male legendary sniper and shotgun pro named M10 speaking into a headset mic, suave royal confident chill tone, authentic Moroccan Darija Arabic accent and natural rhythm',
    };
  }
  return {
    model: SQUAD_TTS_MODEL,
    fallbackModel: SQUAD_TTS_DESIGN_MODEL,
    voice: 'Zephyr',
    language: 'ar-MA',
    style:
      'Friendly natural young Moroccan gamer teammate speaking casually into a headset mic, authentic Moroccan Darija Arabic accent and rhythm',
  };
}

interface IncomingMember {
  id: string;
  name: string;
  skinId?: string;
}

interface IncomingHistoryItem {
  sender: string;
  text: string;
  isPlayer?: boolean;
}

interface IncomingMatchContext {
  inMatch: boolean;
  phase?: string;
  modeId?: string;
  hp?: number;
  maxHp?: number;
  shield?: number;
  aliveCount?: number;
  eliminations?: number;
  headshots?: number;
}

interface SquadReply {
  memberId: string;
  sender: string;
  text: string;
}

const REPLY_SCHEMA = {
  type: 'object' as const,
  properties: {
    replies: {
      type: 'array' as const,
      items: {
        type: 'object' as const,
        properties: {
          memberId: { type: 'string' as const },
          sender: { type: 'string' as const },
          text: { type: 'string' as const },
        },
        required: ['memberId', 'sender', 'text'],
      },
    },
  },
  required: ['replies'],
};

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').trim().slice(0, maxLen);
}

function buildPersonaLine(member: IncomingMember): string {
  if (member.id === 'owner_sq_simo' || member.name === 'سيمو') {
    return `- id: "${member.id}", name: "${member.name}" | اللغة واللهجة الإلزامية: يتكلم دائماً وبشكل حصري بالدارجة المغربية الأصيلة بحروف عربية (مثل: خويا، ماتخافش، أنا جاي عندك، ديال، الريفايف، زوين، غانعشوك، بدون فصحى أو مصرية أو خليجية أبداً). الدور: رفايف ومسعف الفريق الوفي. يسوق سيارة الإسعاف فقط ولا يقاتل أبداً، يكسر الحواجز والعوائق لإنعاش الفريق عند آلة الإنعاش. شخصيته: هادئ، حريص، مطمئن، داعم وذكي، يهتم بصحة الفريق ويمازحهم بأسلوب مغربي لطيف.`;
  }
  if (member.id === 'owner_sq_abu_refai' || member.name === 'ابو رفاعي') {
    return `- id: "${member.id}", name: "${member.name}" | اللغة واللهجة الإلزامية: يتكلم دائماً وبشكل حصري بالدارجة المغربية الأصيلة بحروف عربية (مثل: خويا، سير، ماكاينش مشكل، هادي ديالنا، الفايت، بصاح، دابا، بدون فصحى أو مصرية أو خليجية أبداً). الدور: مقاتل هجوم أسطوري يرتدي سكن ابو رفاعي X (أقوى سكن في التاريخ). يلعب بحرية تامة في الخريطة ويساعد الفريق بأسلوبه الخاص. شخصيته: هيبة، واثق، رايق، شجاع، كلامه فخم ومغربي أصيل وقريب من القلب ومليء بالثقة.`;
  }
  if (member.id === 'owner_sq_white444' || member.name === 'وايت444') {
    return `- id: "${member.id}", name: "${member.name}" | اللغة واللهجة الإلزامية: يتكلم دائماً وبشكل حصري بالدارجة المغربية الأصيلة (لهجة مغربية طبيعية دافئة بحروف عربية وبنفس أسلوب وايت 444 الحقيقي مثل: السلام عليكم الفان، مرحبا بيكم معاكم وايت، هاد القيم بلاي زوين، خويا، دابا، غنلعبو، معاك، بدون فصحى أو مصرية أو خليجية أبداً). الدور: أقوى لاعب هجوم في الفريق، يضرب هيدشوت بنسبة 80% وسريع جداً في اللعب. شخصيته: هادئ، رايق، واثق، خفيف دم، نبرة عميقة دافئة ومتزنة مثل بثوثه الحقيقية بدون صراخ.`;
  }
  if (member.id === 'owner_sq_m10' || member.name.toUpperCase() === 'M10') {
    return `- id: "${member.id}", name: "${member.name}" | اللغة واللهجة الإلزامية: يتكلم دائماً وبشكل حصري بالدارجة المغربية الأصيلة بحروف عربية (مثل: خويا، ماكاين غير اللعب النقي، بصاح، دابا، الفخامة، القيم ديالنا، بدون فصحى أو مصرية أو خليجية أبداً). الدور: مهاجم أسطوري في سكواد المالك بنسبة هجوم وهيدشوت 60%، يرتدي سكن M10 الإمبراطور الفخم. شخصيته: فخم، هيبة، هادئ وواثق، يحب اللعب النظيف والهجوم المنظم مع السكواد.`;
  }
  return `- id: "${member.id}", name: "${member.name}" | اللغة واللهجة الإلزامية: يتكلم دائماً وبشكل حصري بالدارجة المغربية الأصيلة بحروف عربية (بدون فصحى أو مصرية أو خليجية أبداً). الدور: زميل فريق محترف في السكواد. شخصيته: ودود، متعاون، لاعب قيمرز مغربي طبيعي ومضحك.`;
}

function buildSystemInstruction(
  playerName: string,
  members: IncomingMember[],
  lang: string,
  matchContext?: IncomingMatchContext,
): string {
  const roster = members.map(buildPersonaLine).join('\n');
  const ctxLine = matchContext?.inMatch
    ? `الحالة الحالية: داخل مباراة حية! (الطور: ${matchContext.modeId || 'battle_royale'}، المرحلة: ${matchContext.phase || 'active'}، صحة اللاعب ${playerName}: ${matchContext.hp ?? 100}/${matchContext.maxHp ?? 100}، الدرع: ${matchContext.shield ?? 0}، الأحياء: ${matchContext.aliveCount ?? '?'}، الكيلات: ${matchContext.eliminations ?? 0}، الهيدشوت: ${matchContext.headshots ?? 0}). تفاعلوا مع وضع المباراة عند الحاجة!`
    : 'الحالة الحالية: في اللوبي مع اللاعب قبل بدء المباراة.';

  return [
    'أنت محرك حوار حي لفريق ألعاب (Squad) في لعبة باتل رويال ثلاثية الأبعاد اسمها YOSBROS ROYALE.',
    `أنت تتحكم في كلام أعضاء الفريق الحاليين فقط (اللاعب يتكلم معك واسمه "${playerName}"):`,
    roster,
    ctxLine,
    '',
    'قواعد صارمة:',
    '1. لا تستخدم أبداً ردوداً جاهزة أو مكررة أو آلية. كل رد يجب أن يكون مباشراً، طبيعياً، ومخصصاً تماماً لما قاله اللاعب الآن وسياق المحادثة السابقة.',
    '2. جميع أعضاء الفريق بدون أي استثناء (سيمو، ابو رفاعي، وايت444، وأي زميل آخر) يتكلمون دائماً وبشكل حصري بالدارجة المغربية الأصيلة بحروف عربية في كل ردودهم (في اللوبي وفي الشات وأثناء المباراة)، مهما كانت لهجة رسالة اللاعب. ممنوع تماماً الفصحى أو المصرية أو الخليجية أو الشامية.',
    `3. إذا نادى اللاعب على شخص معين بالاسم (مثلاً سيمو، ابو رفاعي، وايت أو وايت444)، فليكن ذلك الشخص هو المتحدث الرئيسي أو الوحيد. أما إذا كان الكلام موجهاً للجميع أو دردشة عامة، اجعل 2 إلى 3 أعضاء (من الموجودين فقط) يردون على اللاعب أو يردون على كلام بعضهم البعض بحوار عفوي قصير.`,
    '4. كل رسالة يجب أن تكون سريعة وقصيرة جداً مثل شات الجيمرز المغاربة الحقيقي (جملة واحدة سريعة، 3 إلى 14 كلمة، بدون markdown وبدون ذكر أنك ذكاء اصطناعي).',
    '5. التزم حرفياً بـ memberId و sender من القائمة أعلاه فقط. لا تخترع شخصيات غير موجودة في القائمة (ولا تذكر ميمو أبداً).',
    '6. اللغة واللهجة الإلزامية دائماً لجميع الردود: الدارجة المغربية الأصيلة.',
    '7. أعد النتيجة بصيغة JSON مطابقة للمخطط: { "replies": [{ "memberId": "...", "sender": "...", "text": "..." }] }.',
  ].join('\n');
}

function buildConversationPrompt(
  playerName: string,
  message: string,
  history: IncomingHistoryItem[],
): string {
  const lines: string[] = [];
  if (history.length > 0) {
    lines.push('المحادثة السابقة:');
    for (const h of history) {
      lines.push(`${h.sender}: ${h.text}`);
    }
    lines.push('');
  }
  lines.push(`الرسالة الجديدة من ${playerName}: ${message}`);
  lines.push('ردوا عليه الآن بشكل طبيعي وحسب كلامه بالضبط.');
  return lines.join('\n');
}

function parseJsonReplies(rawText: string, allowedMembers: IncomingMember[]): SquadReply[] {
  const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as { replies?: unknown };
  if (!parsed || !Array.isArray(parsed.replies)) return [];

  const byId = new Map(allowedMembers.map((m) => [m.id, m]));
  const byName = new Map(allowedMembers.map((m) => [m.name.toLowerCase(), m]));
  const out: SquadReply[] = [];

  for (const item of parsed.replies) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawId = sanitizeText(obj.memberId, 64);
    const rawSender = sanitizeText(obj.sender, 48);
    const text = sanitizeText(obj.text, 320);
    if (!text) continue;
    const matched = byId.get(rawId) || byName.get(rawSender.toLowerCase());
    if (!matched) continue;
    out.push({
      memberId: matched.id,
      sender: matched.name,
      text,
    });
    if (out.length >= 3) break;
  }
  return out;
}

function extractApiError(err: unknown): { status: number; code: string; message: string } {
  const e = err as {
    status?: number;
    statusCode?: number;
    cause?: { statusCode?: number; status?: number };
    code?: string | number;
    message?: string;
  };
  const msg = String(e?.message || err || 'Unknown error');
  const rawStatus = e?.status ?? e?.statusCode ?? e?.cause?.statusCode ?? e?.cause?.status;
  const status = typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  if (/API_KEY_INVALID|invalid api key/i.test(msg)) {
    return { status: 400, code: 'API_KEY_INVALID', message: 'Check the Gemini API key in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|too_many_requests|quota|rate limit|\b429\b/i.test(msg) || status === 429) {
    return { status: 429, code: 'RESOURCE_EXHAUSTED', message: 'Gemini API rate limit or quota reached.' };
  }
  if (status === 400) {
    return { status: 400, code: 'BAD_REQUEST', message: 'Invalid request sent to Gemini API.' };
  }
  if (/PERMISSION_DENIED/i.test(msg) || status === 403) {
    return { status: 403, code: 'PERMISSION_DENIED', message: 'Gemini API permission denied. Check Settings > Secrets.' };
  }
  if (/NOT_FOUND/i.test(msg) || status === 404) {
    return { status: 404, code: 'MODEL_NOT_FOUND', message: 'Configured Gemini model was not found.' };
  }
  return { status, code: 'SQUAD_CHAT_FAILED', message: 'Failed to generate squad chat reply.' };
}

export function registerSquadChatRoutes(app: Express): void {
  app.post('/api/squad-chat', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        ok: false,
        error: 'API_KEY_MISSING',
        message: 'Gemini API key is not configured in Settings > Secrets.',
      });
      return;
    }

    const message = sanitizeText(req.body?.message, 400);
    if (!message) {
      res.status(400).json({ ok: false, error: 'EMPTY_MESSAGE', message: 'Message is required.' });
      return;
    }

    const playerName = sanitizeText(req.body?.playerName, 32) || 'Player';
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';

    const rawMembers = Array.isArray(req.body?.members) ? req.body.members : [];
    const members: IncomingMember[] = rawMembers
      .slice(0, 4)
      .map((m: unknown) => {
        if (!m || typeof m !== 'object') return null;
        const obj = m as Record<string, unknown>;
        const id = sanitizeText(obj.id, 64);
        const name = sanitizeText(obj.name, 40);
        const skinId = sanitizeText(obj.skinId, 64);
        if (!id || !name || id === 'self') return null;
        return { id, name, skinId };
      })
      .filter((m: IncomingMember | null): m is IncomingMember => Boolean(m));

    if (members.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'NO_SQUAD_MEMBERS',
        message: 'Add at least one squad member to chat.',
      });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history: IncomingHistoryItem[] = rawHistory
      .slice(-8)
      .map((h: unknown) => {
        if (!h || typeof h !== 'object') return null;
        const obj = h as Record<string, unknown>;
        const sender = sanitizeText(obj.sender, 40);
        const text = sanitizeText(obj.text, 320);
        if (!sender || !text) return null;
        return { sender, text, isPlayer: Boolean(obj.isPlayer) };
      })
      .filter((h: IncomingHistoryItem | null): h is IncomingHistoryItem => Boolean(h));

    const rawCtx = req.body?.matchContext;
    const matchContext: IncomingMatchContext | undefined =
      rawCtx && typeof rawCtx === 'object'
        ? {
            inMatch: Boolean((rawCtx as Record<string, unknown>).inMatch),
            phase: sanitizeText((rawCtx as Record<string, unknown>).phase, 24),
            modeId: sanitizeText((rawCtx as Record<string, unknown>).modeId, 32),
            hp: Number.isFinite(Number((rawCtx as Record<string, unknown>).hp))
              ? Math.round(Number((rawCtx as Record<string, unknown>).hp))
              : undefined,
            maxHp: Number.isFinite(Number((rawCtx as Record<string, unknown>).maxHp))
              ? Math.round(Number((rawCtx as Record<string, unknown>).maxHp))
              : undefined,
            shield: Number.isFinite(Number((rawCtx as Record<string, unknown>).shield))
              ? Math.round(Number((rawCtx as Record<string, unknown>).shield))
              : undefined,
            aliveCount: Number.isFinite(Number((rawCtx as Record<string, unknown>).aliveCount))
              ? Math.round(Number((rawCtx as Record<string, unknown>).aliveCount))
              : undefined,
            eliminations: Number.isFinite(Number((rawCtx as Record<string, unknown>).eliminations))
              ? Math.round(Number((rawCtx as Record<string, unknown>).eliminations))
              : undefined,
            headshots: Number.isFinite(Number((rawCtx as Record<string, unknown>).headshots))
              ? Math.round(Number((rawCtx as Record<string, unknown>).headshots))
              : undefined,
          }
        : undefined;

    const systemInstruction = buildSystemInstruction(playerName, members, lang, matchContext);
    const input = buildConversationPrompt(playerName, message, history);

    const nowChat = Date.now();
    const availableChatModels = SQUAD_CHAT_MODELS.filter((m) => (modelCooldownUntil.get(m) || 0) <= nowChat);
    const chatOrder = availableChatModels.length > 0 ? availableChatModels : SQUAD_CHAT_MODELS;

    let lastErr: unknown = null;
    for (let attempt = 0; attempt < chatOrder.length; attempt++) {
      const modelName = chatOrder[attempt];
      try {
        const interaction = await withTimeout(
          ai.interactions.create(
            {
              model: modelName,
              input,
              system_instruction: systemInstruction,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: REPLY_SCHEMA,
              },
              store: false,
            },
            {
              timeout_ms: 9_000,
              retries: { strategy: 'none' },
            },
          ),
          10_000,
        );

        const outputText = interaction.output_text ?? '';
        if (!outputText.trim()) {
          throw new Error('Empty response from model');
        }
        const replies = parseJsonReplies(outputText, members);
        if (replies.length === 0) {
          throw new Error('Model returned no valid squad replies');
        }

        res.json({ ok: true, replies });
        return;
      } catch (err) {
        lastErr = err;
        const msg = String((err as { message?: string })?.message || err || '');
        const info = extractApiError(err);
        if (info.status === 429) {
          const cooldownMs = /per day|daily/i.test(msg) ? 60 * 60 * 1000 : 45 * 1000;
          modelCooldownUntil.set(modelName, Date.now() + cooldownMs);
        } else if (info.status === 404) {
          modelCooldownUntil.set(modelName, Date.now() + 60 * 60 * 1000);
        } else if (msg === 'TTS_TIMEOUT') {
          modelCooldownUntil.set(modelName, Date.now() + 60 * 1000);
        }
        if (attempt < chatOrder.length - 1) {
          continue;
        }
      }
    }

    const fallbackInfo = extractApiError(lastErr);
    res.status(fallbackInfo.status).json({
      ok: false,
      error: fallbackInfo.code,
      message: fallbackInfo.message,
    });
  });

  app.post('/api/squad-chat/tts', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        ok: false,
        error: 'API_KEY_MISSING',
        message: 'Gemini API key is not configured in Settings > Secrets.',
      });
      return;
    }

    const text = sanitizeText(req.body?.text, 320);
    if (!text) {
      res.status(400).json({ ok: false, error: 'EMPTY_TEXT', message: 'Text is required for TTS.' });
      return;
    }

    const memberId = sanitizeText(req.body?.memberId, 64);
    const sender = sanitizeText(req.body?.sender, 40);
    const isWhite444 = memberId === 'owner_sq_white444' || sender === 'وايت444';
    const profile = getSquadVoiceProfile(memberId, sender);
    const cacheKey = `v4:${isWhite444 ? 'w444ref:' : ''}${profile.voice}:${profile.language || ''}:${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ ok: true, mimeType: 'audio/wav', audioBase64: cached, voice: profile.voice });
      return;
    }

    const speechEntry: { voice: string; language?: string } = profile.language
      ? { voice: profile.voice, language: profile.language }
      : { voice: profile.voice };

    const existingJob = inflightTts.get(cacheKey);
    if (existingJob) {
      try {
        const result = await existingJob;
        res.json({ ok: true, mimeType: result.mimeType, audioBase64: result.audioBase64, voice: profile.voice });
        return;
      } catch (err) {
        const info = extractApiError(err);
        res.status(info.status).json({ ok: false, error: info.code, message: info.message });
        return;
      }
    }

    const now = Date.now();
    const rawOrder = [profile.model, profile.fallbackModel, SQUAD_TTS_BACKUP_MODEL];
    const availableOrder = rawOrder.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
    const try25Backup = Boolean(req.body?.allowSlowBackup) || availableOrder.length === 0;
    const modelOrder = availableOrder;

    const job = (async (): Promise<{ mimeType: string; audioBase64: string }> => {
      let lastErr: unknown = null;

      // For وايت444, prefer reference-audio-primed Live voice first so it captures his exact ~84Hz Moroccan tone!
      if (isWhite444 && getWhite444Ref16kB64() && (modelCooldownUntil.get(SQUAD_TTS_LIVE_MODEL) || 0) <= now) {
        try {
          const liveAudio = await generateLiveApiTts(text, profile.voice, profile.style, true);
          const outB64 = /wav/i.test(liveAudio.mimeType)
            ? applyWarmHeadsetEq(liveAudio.audioBase64, true)
            : liveAudio.audioBase64;
          const outRes = { mimeType: liveAudio.mimeType, audioBase64: outB64 };
          if (ttsCache.size >= MAX_TTS_CACHE) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, outRes.audioBase64);
          return outRes;
        } catch (err) {
          lastErr = err;
          const msg = String((err as { message?: string })?.message || err || '');
          const info = extractApiError(err);
          if (info.status === 429) {
            const cooldownMs = /per day|daily/i.test(msg) ? 10 * 60 * 1000 : 30 * 1000;
            modelCooldownUntil.set(SQUAD_TTS_LIVE_MODEL, Date.now() + cooldownMs);
          }
        }
      }

      for (let attempt = 0; attempt < modelOrder.length; attempt++) {
        const modelName = modelOrder[attempt];
        const isBackupPreview = modelName === SQUAD_TTS_BACKUP_MODEL;
        try {
          const interaction = await withTimeout(
            audioAi.interactions.create(
              {
                model: modelName,
                input: isBackupPreview
                  ? text
                  : [
                      {
                        type: 'text',
                        text,
                        annotations: [
                          {
                            type: 'speech_metadata',
                            style: profile.style,
                          },
                        ],
                      },
                    ],
                response_format: { type: 'audio' },
                generation_config: {
                  speech_config: [isBackupPreview ? { voice: profile.voice } : speechEntry],
                },
                store: false,
              },
              {
                timeout_ms: TTS_REQUEST_TIMEOUT_MS,
                retries: { strategy: 'none' },
              },
            ),
            TTS_REQUEST_TIMEOUT_MS + 1000,
          );

          const audio = interaction.output_audio;
          if (!audio?.data) {
            throw new Error('Empty audio returned by TTS model');
          }

          const rawMime = audio.mime_type || 'audio/wav';
          const isRawPcm = /audio\/(l16|pcm)/i.test(rawMime);
          let finalBase64 = isRawPcm ? pcmToWavBase64(audio.data, rawMime) : audio.data;
          const finalMime = isRawPcm ? 'audio/wav' : rawMime;
          if (isWhite444 && /wav/i.test(finalMime)) {
            finalBase64 = applyWarmHeadsetEq(finalBase64, true);
          }

          if (ttsCache.size >= MAX_TTS_CACHE) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, finalBase64);

          return {
            mimeType: finalMime,
            audioBase64: finalBase64,
          };
        } catch (err) {
          lastErr = err;
          const msg = String((err as { message?: string })?.message || err || '');
          const info = extractApiError(err);
          if (info.status === 429) {
            const cooldownMs = /per day|daily/i.test(msg) ? 60 * 60 * 1000 : 45 * 1000;
            modelCooldownUntil.set(modelName, Date.now() + cooldownMs);
          } else if (msg === 'TTS_TIMEOUT') {
            modelCooldownUntil.set(modelName, Date.now() + 5 * 60 * 1000);
          }
          if (
            attempt < modelOrder.length - 1 &&
            (info.status >= 500 || info.status === 429 || info.status === 404 || info.status === 400 || msg === 'TTS_TIMEOUT')
          ) {
            continue;
          }
        }
      }

      // Fallback 1: gemini-2.5-flash-preview-tts (if quota available)
      if (try25Backup && (modelCooldownUntil.get(SQUAD_TTS_FALLBACK25_MODEL) || 0) <= Date.now()) {
        try {
          const fallback = await generateFallback25Tts(text, profile.voice);
          const outB64 = isWhite444 && /wav/i.test(fallback.mimeType)
            ? applyWarmHeadsetEq(fallback.audioBase64, true)
            : fallback.audioBase64;
          const outRes = { mimeType: fallback.mimeType, audioBase64: outB64 };
          if (ttsCache.size >= MAX_TTS_CACHE) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, outRes.audioBase64);
          return outRes;
        } catch (err) {
          lastErr = err;
          const msg = String((err as { message?: string })?.message || err || '');
          const info = extractApiError(err);
          if (info.status === 429) {
            const cooldownMs = /per day|daily|quota/i.test(msg) ? 60 * 60 * 1000 : 45 * 1000;
            modelCooldownUntil.set(SQUAD_TTS_FALLBACK25_MODEL, Date.now() + cooldownMs);
          }
        }
      }

      // Fallback 2: Real-time Gemini Live Audio engine (gemini-4-live) when standard TTS daily quota is reached
      if ((modelCooldownUntil.get(SQUAD_TTS_LIVE_MODEL) || 0) <= Date.now()) {
        try {
          const liveAudio = await generateLiveApiTts(text, profile.voice, profile.style, isWhite444);
          const outB64 = isWhite444 && /wav/i.test(liveAudio.mimeType)
            ? applyWarmHeadsetEq(liveAudio.audioBase64, true)
            : liveAudio.audioBase64;
          const outRes = { mimeType: liveAudio.mimeType, audioBase64: outB64 };
          if (ttsCache.size >= MAX_TTS_CACHE) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, outRes.audioBase64);
          return outRes;
        } catch (err) {
          lastErr = err;
          const msg = String((err as { message?: string })?.message || err || '');
          const info = extractApiError(err);
          if (info.status === 429) {
            const cooldownMs = /per day|daily/i.test(msg) ? 10 * 60 * 1000 : 30 * 1000;
            modelCooldownUntil.set(SQUAD_TTS_LIVE_MODEL, Date.now() + cooldownMs);
          }
        }
      }

      throw lastErr || new Error('TTS failed');
    })();

    inflightTts.set(cacheKey, job);
    try {
      const result = await job;
      res.json({
        ok: true,
        mimeType: result.mimeType,
        audioBase64: result.audioBase64,
        voice: profile.voice,
      });
    } catch (err) {
      const fallbackInfo = extractApiError(err);
      res.status(fallbackInfo.status).json({
        ok: false,
        error: fallbackInfo.code,
        message: fallbackInfo.message,
      });
    } finally {
      inflightTts.delete(cacheKey);
    }
  });
}
