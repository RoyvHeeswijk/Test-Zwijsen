export type ExerciseVisualStyle = {
  theme: "werkblad" | "speels" | "rustig";
  clockFace: "dots" | "numbers" | "both";
  primaryColor: string;
  accentColor: string;
};

export type ClockDisplay = {
  hour: number;
  minute: number;
};

export type FillBlank = {
  id: string;
  placeholder: string;
  correctAnswer: string;
  acceptAlternatives?: string[];
};

export type ClockChoice = {
  id: string;
  clock: ClockDisplay;
};

export type GeneratedExerciseItem =
  | {
      id: string;
      type: "clock";
      prompt: string;
      clock: ClockDisplay;
      answerMode: "digital" | "words";
      correctAnswer: string;
      acceptAlternatives?: string[];
    }
  | {
      id: string;
      type: "set_clock";
      prompt: string;
      targetTime: ClockDisplay;
      targetLabel: string;
    }
  | {
      id: string;
      type: "match_clock";
      prompt: string;
      targetTime: ClockDisplay;
      choices: ClockChoice[];
      correctChoiceId: string;
    }
  | {
      id: string;
      type: "fill";
      prompt: string;
      template: string;
      blanks: FillBlank[];
    };

export type ExerciseKind = "clock" | "set_clock" | "match_clock" | "fill";

export interface GeneratedInteractiveExercise {
  title: string;
  intro: string;
  visualStyle: ExerciseVisualStyle;
  items: GeneratedExerciseItem[];
}

export interface GenerateExerciseApiResponse {
  generatedExercise: GeneratedInteractiveExercise;
  model: string;
  provider: "pollinations" | "local";
  fallback?: boolean;
  fallbackNote?: string;
}

const DEFAULT_STYLE: ExerciseVisualStyle = {
  theme: "werkblad",
  clockFace: "numbers",
  primaryColor: "#0b5ed7",
  accentColor: "#ff9f1c",
};

function clampHour(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 12;
  return Math.max(0, Math.min(23, Math.round(n)));
}

function clampMinute(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(59, Math.round(n)));
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
  return items.length ? items : undefined;
}

function parseClock(raw: unknown): ClockDisplay | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  return {
    hour: clampHour(obj.hour),
    minute: clampMinute(obj.minute),
  };
}

function parseStyle(raw: unknown): ExerciseVisualStyle {
  if (!raw || typeof raw !== "object") return DEFAULT_STYLE;
  const obj = raw as Record<string, unknown>;
  const theme =
    obj.theme === "speels" || obj.theme === "rustig" || obj.theme === "werkblad"
      ? obj.theme
      : DEFAULT_STYLE.theme;
  const clockFace =
    obj.clockFace === "dots" || obj.clockFace === "numbers" || obj.clockFace === "both"
      ? obj.clockFace
      : DEFAULT_STYLE.clockFace;
  return {
    theme,
    clockFace,
    primaryColor: asString(obj.primaryColor, DEFAULT_STYLE.primaryColor),
    accentColor: asString(obj.accentColor, DEFAULT_STYLE.accentColor),
  };
}

function parseBlanks(raw: unknown): FillBlank[] {
  if (!Array.isArray(raw)) return [];
  const blanks: FillBlank[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const obj = entry as Record<string, unknown>;
    const correctAnswer = asString(obj.correctAnswer);
    if (!correctAnswer) return;
    blanks.push({
      id: asString(obj.id, `blank-${index + 1}`),
      placeholder: asString(obj.placeholder, "…"),
      correctAnswer,
      acceptAlternatives: asStringArray(obj.acceptAlternatives),
    });
  });
  return blanks;
}

function parseChoices(raw: unknown): ClockChoice[] {
  if (!Array.isArray(raw)) return [];
  const choices: ClockChoice[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const obj = entry as Record<string, unknown>;
    const clock = parseClock(obj.clock);
    if (!clock) return;
    choices.push({ id: asString(obj.id, `choice-${index + 1}`), clock });
  });
  return choices;
}

function parseItem(raw: unknown, index: number): GeneratedExerciseItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = asString(obj.id, `item-${index + 1}`);
  const prompt = asString(obj.prompt);
  if (!prompt) return null;
  const type = asString(obj.type);

  if (type === "clock") {
    const clock = parseClock(obj.clock);
    const correctAnswer = asString(obj.correctAnswer);
    if (!clock || !correctAnswer) return null;
    return {
      id,
      type: "clock",
      prompt,
      clock,
      answerMode: obj.answerMode === "words" ? "words" : "digital",
      correctAnswer,
      acceptAlternatives: asStringArray(obj.acceptAlternatives),
    };
  }

  if (type === "set_clock") {
    const targetTime = parseClock(obj.targetTime);
    if (!targetTime) return null;
    return {
      id,
      type: "set_clock",
      prompt,
      targetTime,
      targetLabel: asString(obj.targetLabel, formatDigitalString(targetTime)),
    };
  }

  if (type === "match_clock") {
    const targetTime = parseClock(obj.targetTime);
    const choices = parseChoices(obj.choices);
    const correctChoiceId = asString(obj.correctChoiceId);
    if (!targetTime || choices.length < 2 || !correctChoiceId) return null;
    if (!choices.some((c) => c.id === correctChoiceId)) return null;
    return { id, type: "match_clock", prompt, targetTime, choices, correctChoiceId };
  }

  if (type === "fill") {
    const template = asString(obj.template);
    const blanks = parseBlanks(obj.blanks);
    if (!template || !blanks.length) return null;
    return { id, type: "fill", prompt, template, blanks };
  }

  return null;
}

export function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseGeneratedInteractiveExercise(raw: string): GeneratedInteractiveExercise | null {
  try {
    const parsed = JSON.parse(extractJsonObject(raw)) as Record<string, unknown>;
    const title = asString(parsed.title);
    if (!title || !Array.isArray(parsed.items)) return null;

    const items = parsed.items
      .map((item, index) => parseItem(item, index))
      .filter((item): item is GeneratedExerciseItem => item !== null);

    if (items.length < 2) return null;

    return {
      title,
      intro: asString(parsed.intro),
      visualStyle: parseStyle(parsed.visualStyle),
      items,
    };
  } catch {
    return null;
  }
}

export function buildFourVariantPrompt(
  examples: Array<{ label: string; type: string; content: string }>
): string {
  return `
Maak één kloklezen-oefenset met EXACT 4 items, één van ELK type hieronder, in deze volgorde:
1. type "clock" — kind leest een analoge klok en typt de tijd.
2. type "set_clock" — kind moet de wijzers op de gegeven doeltijd zetten.
3. type "match_clock" — kies de juiste analoge klok bij een gegeven digitale tijd (geef 4 choices, 1 correct).
4. type "fill" — vul een korte zin aan met de tijd (1-2 blanks).

Geef ALLEEN geldige JSON terug, geen uitleg.

JSON-schema:
{
  "title": "korte titel",
  "intro": "1 zin uitleg",
  "visualStyle": { "theme": "werkblad|speels|rustig", "clockFace": "numbers", "primaryColor": "#0b5ed7", "accentColor": "#ff9f1c" },
  "items": [
    { "id":"1", "type":"clock", "prompt":"Hoe laat is het op de klok? Schrijf in digitale tijd.", "clock":{"hour":3,"minute":15}, "answerMode":"digital", "correctAnswer":"3:15", "acceptAlternatives":["03:15"] },
    { "id":"2", "type":"set_clock", "prompt":"Zet de wijzers op half vijf.", "targetTime":{"hour":4,"minute":30}, "targetLabel":"half vijf" },
    { "id":"3", "type":"match_clock", "prompt":"Welke klok hoort bij 7:45?", "targetTime":{"hour":7,"minute":45}, "choices":[
        {"id":"a","clock":{"hour":7,"minute":45}},
        {"id":"b","clock":{"hour":8,"minute":15}},
        {"id":"c","clock":{"hour":3,"minute":45}},
        {"id":"d","clock":{"hour":7,"minute":15}}
      ], "correctChoiceId":"a" },
    { "id":"4", "type":"fill", "prompt":"Vul de zin aan.", "template":"Het is ___ over ___.", "blanks":[
        {"id":"a","placeholder":"min","correctAnswer":"kwart"},
        {"id":"b","placeholder":"uur","correctAnswer":"drie"}
      ] }
  ]
}

Stem moeilijkheid en tijden af op deze bronvoorbeelden uit een Nederlands werkblad:
${JSON.stringify(examples).slice(0, 1600)}
`.trim();
}

function formatDigitalString(time: ClockDisplay): string {
  return `${time.hour}:${String(time.minute).padStart(2, "0")}`;
}

const TIME_WORDS: Record<number, string> = {
  1: "een",
  2: "twee",
  3: "drie",
  4: "vier",
  5: "vijf",
  6: "zes",
  7: "zeven",
  8: "acht",
  9: "negen",
  10: "tien",
  11: "elf",
  12: "twaalf",
};

function hour12(h: number): number {
  const m = h % 12;
  return m === 0 ? 12 : m;
}

export function timeToDutchWords(time: ClockDisplay): string {
  const h = hour12(time.hour);
  const next = hour12(time.hour + 1);
  const m = time.minute;
  if (m === 0) return `${TIME_WORDS[h]} uur`;
  if (m === 15) return `kwart over ${TIME_WORDS[h]}`;
  if (m === 30) return `half ${TIME_WORDS[next]}`;
  if (m === 45) return `kwart voor ${TIME_WORDS[next]}`;
  if (m < 30) return `${m} over ${TIME_WORDS[h]}`;
  return `${60 - m} voor ${TIME_WORDS[next]}`;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const TIME_REGEXES = [
  /(\d{1,2})\s*:\s*(\d{2})/g,
  /(\d{1,2})\s*uur(?:\s*(\d{1,2})\s*min)?/gi,
  /half\s+(een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)/gi,
  /kwart\s+(over|voor)\s+(een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)/gi,
];

const WORD_TO_HOUR: Record<string, number> = {
  een: 1,
  twee: 2,
  drie: 3,
  vier: 4,
  vijf: 5,
  zes: 6,
  zeven: 7,
  acht: 8,
  negen: 9,
  tien: 10,
  elf: 11,
  twaalf: 12,
};

export function extractTimesFromExamples(
  examples: Array<{ content: string }>
): ClockDisplay[] {
  const times: ClockDisplay[] = [];
  const seen = new Set<string>();
  const add = (t: ClockDisplay) => {
    const key = `${t.hour}:${t.minute}`;
    if (seen.has(key)) return;
    seen.add(key);
    times.push(t);
  };

  for (const ex of examples) {
    const text = ex.content;
    let m: RegExpExecArray | null;

    const r1 = /(\d{1,2})\s*:\s*(\d{2})/g;
    while ((m = r1.exec(text)) !== null) {
      const h = clampHour(m[1]);
      const min = clampMinute(m[2]);
      add({ hour: h, minute: min });
    }

    const r2 = /half\s+(een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)/gi;
    while ((m = r2.exec(text)) !== null) {
      const next = WORD_TO_HOUR[m[1].toLowerCase()];
      if (next) add({ hour: ((next - 1 + 12 - 1) % 12) + 1, minute: 30 });
    }

    const r3 = /kwart\s+(over|voor)\s+(een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)/gi;
    while ((m = r3.exec(text)) !== null) {
      const dir = m[1].toLowerCase();
      const word = WORD_TO_HOUR[m[2].toLowerCase()];
      if (!word) continue;
      if (dir === "over") add({ hour: word, minute: 15 });
      else add({ hour: ((word - 2 + 12) % 12) + 1, minute: 45 });
    }
  }

  return times;
}

export function createFourVariantFallback(
  examples: Array<{ label?: string; type?: string; content: string }> = []
): GeneratedInteractiveExercise {
  const extracted = extractTimesFromExamples(examples);
  const pool: ClockDisplay[] =
    extracted.length >= 4
      ? extracted
      : [
          ...extracted,
          { hour: 3, minute: 0 },
          { hour: 7, minute: 30 },
          { hour: 11, minute: 15 },
          { hour: 14, minute: 45 },
          { hour: 9, minute: 20 },
          { hour: 5, minute: 45 },
        ];
  const chosen = shuffle(pool).slice(0, 4);
  const [tRead, tSet, tMatch, tFill] = chosen;

  // 4. Match clock distractors: vary by ±2h or ±15min
  const distractors: ClockDisplay[] = [];
  const variants: ClockDisplay[] = [
    { hour: hour12(tMatch.hour + 1), minute: tMatch.minute },
    { hour: hour12(tMatch.hour) === 12 ? 11 : hour12(tMatch.hour) - 1, minute: tMatch.minute },
    {
      hour: hour12(tMatch.hour),
      minute: (tMatch.minute + 15) % 60,
    },
    {
      hour: hour12(tMatch.hour),
      minute: (tMatch.minute + 45) % 60,
    },
  ];
  for (const v of variants) {
    if (v.hour === hour12(tMatch.hour) && v.minute === tMatch.minute) continue;
    if (distractors.length >= 3) break;
    distractors.push(v);
  }
  while (distractors.length < 3) {
    distractors.push({ hour: hour12(tMatch.hour + distractors.length + 2), minute: tMatch.minute });
  }

  const correctChoice: ClockChoice = {
    id: "a",
    clock: { hour: hour12(tMatch.hour), minute: tMatch.minute },
  };
  const distractorChoices: ClockChoice[] = distractors.map((c, i) => ({
    id: ["b", "c", "d"][i],
    clock: c,
  }));
  const allChoices = shuffle([correctChoice, ...distractorChoices]);

  // 1. Read clock
  const readItem: GeneratedExerciseItem = {
    id: "read",
    type: "clock",
    prompt: "Hoe laat is het op deze klok? Schrijf het op in digitale tijd.",
    clock: tRead,
    answerMode: "digital",
    correctAnswer: formatDigitalString(tRead),
    acceptAlternatives: [
      `${hour12(tRead.hour)}:${String(tRead.minute).padStart(2, "0")}`,
      timeToDutchWords(tRead),
    ],
  };

  // 2. Set clock
  const setLabel = timeToDutchWords(tSet);
  const setItem: GeneratedExerciseItem = {
    id: "set",
    type: "set_clock",
    prompt: `Zet de wijzers op ${setLabel}.`,
    targetTime: tSet,
    targetLabel: setLabel,
  };

  // 3. Match clock
  const matchItem: GeneratedExerciseItem = {
    id: "match",
    type: "match_clock",
    prompt: `Welke klok hoort bij ${formatDigitalString(tMatch)}?`,
    targetTime: tMatch,
    choices: allChoices,
    correctChoiceId: correctChoice.id,
  };

  // 4. Fill in
  const fillBlanks = makeFillBlanks(tFill);
  const fillItem: GeneratedExerciseItem = {
    id: "fill",
    type: "fill",
    prompt: "Vul de zin aan met de juiste woorden.",
    template: fillBlanks.template,
    blanks: fillBlanks.blanks,
  };

  return {
    title: "Klok-oefening (4 versies)",
    intro:
      "Vier oefeningen rond kloklezen: lees de klok, zet de wijzers, kies de juiste klok en vul de zin aan.",
    visualStyle: { ...DEFAULT_STYLE, theme: pickRandom(["werkblad", "speels", "rustig"]) },
    items: [readItem, setItem, matchItem, fillItem],
  };
}

function makeFillBlanks(time: ClockDisplay): { template: string; blanks: FillBlank[] } {
  const h = hour12(time.hour);
  const next = hour12(time.hour + 1);
  const m = time.minute;

  if (m === 0) {
    return {
      template: "Het is ___ uur op de digitale klok ___ .",
      blanks: [
        { id: "a", placeholder: "uur", correctAnswer: TIME_WORDS[h] },
        {
          id: "b",
          placeholder: "tijd",
          correctAnswer: `${h}:00`,
          acceptAlternatives: [`${time.hour}:00`],
        },
      ],
    };
  }
  if (m === 30) {
    return {
      template: "Half ___ is op de digitale klok ___ .",
      blanks: [
        { id: "a", placeholder: "uur", correctAnswer: TIME_WORDS[next] },
        {
          id: "b",
          placeholder: "tijd",
          correctAnswer: `${h}:30`,
          acceptAlternatives: [`${time.hour}:30`],
        },
      ],
    };
  }
  if (m === 15) {
    return {
      template: "Kwart over ___ is op de digitale klok ___ .",
      blanks: [
        { id: "a", placeholder: "uur", correctAnswer: TIME_WORDS[h] },
        {
          id: "b",
          placeholder: "tijd",
          correctAnswer: `${h}:15`,
          acceptAlternatives: [`${time.hour}:15`],
        },
      ],
    };
  }
  if (m === 45) {
    return {
      template: "Kwart voor ___ is op de digitale klok ___ .",
      blanks: [
        { id: "a", placeholder: "uur", correctAnswer: TIME_WORDS[next] },
        {
          id: "b",
          placeholder: "tijd",
          correctAnswer: `${h}:45`,
          acceptAlternatives: [`${time.hour}:45`],
        },
      ],
    };
  }
  return {
    template: `Op de digitale klok staat ${h}:${String(m).padStart(2, "0")} . In woorden: ___ .`,
    blanks: [
      {
        id: "a",
        placeholder: "tijd in woorden",
        correctAnswer: timeToDutchWords(time),
      },
    ],
  };
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.,]/g, "");
}

export function answersMatch(input: string, correct: string, alternatives?: string[]): boolean {
  const normalizedInput = normalizeAnswer(input);
  if (!normalizedInput) return false;
  const candidates = [correct, ...(alternatives ?? [])].map(normalizeAnswer).filter(Boolean);
  return candidates.some((candidate) => {
    if (candidate === normalizedInput) return true;
    const inputDigits = normalizedInput.replace(/[^\d:]/g, "");
    const candidateDigits = candidate.replace(/[^\d:]/g, "");
    return Boolean(inputDigits && inputDigits === candidateDigits);
  });
}

export function formatDigital(time: ClockDisplay): string {
  return formatDigitalString(time);
}
