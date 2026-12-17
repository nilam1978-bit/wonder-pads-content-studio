import {
  BrandProduct,
  ContentIdea,
  DEFAULT_IDEAS,
  assignTonesToPlatforms
} from '../data/repurposeTemplates';
import { splitHeadingOverflow } from '../utils/textFormatter';
import { computeAutoCarouselSlideCount } from '../utils/repurposeParser';

export interface RepurposeRequest {
  input: string;
  platforms: string[];
  counts?: Record<string, number>;
  autoPlatforms?: Record<string, boolean>;
  voices?: string[];
  platformTones?: Record<string, string>;
  product?: BrandProduct | null;
  provider?: 'built-in' | 'gemini';
  variantIndex?: number;
}

/**
 * Generates platform-tailored copy with distinct tones per platform using Gemini AI or Built-in synthesizer.
 */
export async function aiRepurposeAll(params: RepurposeRequest): Promise<Record<string, string>> {
  const {
    input,
    platforms,
    counts = {},
    autoPlatforms = {},
    voices = [],
    platformTones = {},
    product,
    provider = 'gemini',
    variantIndex = 0
  } = params;

  if (!input.trim()) return {};

  const resolvedTones = assignTonesToPlatforms(platforms, voices, platformTones, true);

  if (provider === 'gemini') {
    const response = await fetch('/api/gemini/repurpose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input,
        platforms,
        counts,
        autoPlatforms,
        voices,
        platformTones: resolvedTones,
        product: product ?? null,
        variantIndex
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        typeof data?.error === 'string' && data.error
          ? data.error
          : 'Gemini AI could not generate posts right now.'
      );
    }

    const results = (data?.results && typeof data.results === 'object'
      ? data.results
      : {}) as Record<string, string>;

    if (Object.keys(results).length === 0) {
      throw new Error('Gemini AI returned empty results. Please try again.');
    }

    const completed: Record<string, string> = {};
    for (const p of platforms) {
      if (typeof results[p] === 'string' && results[p].trim()) {
        completed[p] = results[p].trim();
      } else {
        const resolvedCount =
          p === 'instagram-carousel' && (autoPlatforms[p] || !counts[p])
            ? computeAutoCarouselSlideCount(input)
            : counts[p];
        completed[p] = generateBuiltInCopy(
          p,
          input,
          product,
          resolvedCount,
          variantIndex,
          resolvedTones[p] || 'Relatable'
        );
      }
    }
    return completed;
  }

  // Built-in topic- & tone-aware copy synthesizer
  const outputs: Record<string, string> = {};
  for (const p of platforms) {
    const resolvedCount =
      p === 'instagram-carousel' && (autoPlatforms[p] || !counts[p])
        ? computeAutoCarouselSlideCount(input)
        : counts[p];
    outputs[p] = generateBuiltInCopy(
      p,
      input,
      product,
      resolvedCount,
      variantIndex,
      resolvedTones[p] || 'Relatable'
    );
  }
  return outputs;
}

/**
 * Regenerates a single platform copy
 */
export async function aiGenerateSingle(params: {
  platform: string;
  input: string;
  product?: BrandProduct | null;
  count?: number;
  isAuto?: boolean;
  voices?: string[];
  tone?: string;
  provider?: 'built-in' | 'gemini';
  variantIndex?: number;
}): Promise<string> {
  const {
    platform,
    input,
    product,
    count,
    isAuto = false,
    voices = [],
    tone,
    provider = 'gemini',
    variantIndex = 0
  } = params;

  const toneMap = tone ? { [platform]: tone } : undefined;
  const result = await aiRepurposeAll({
    input,
    platforms: [platform],
    counts: !isAuto && count ? { [platform]: count } : undefined,
    autoPlatforms: isAuto ? { [platform]: true } : undefined,
    voices,
    platformTones: toneMap,
    product,
    provider,
    variantIndex
  });
  const fallbackCount =
    platform === 'instagram-carousel' && (isAuto || !count)
      ? computeAutoCarouselSlideCount(input)
      : count;
  return (
    result[platform] ||
    generateBuiltInCopy(
      platform,
      input,
      product,
      fallbackCount,
      variantIndex,
      tone || voices[0] || 'Relatable'
    )
  );
}

export interface ToneRewriteRequest {
  input: string;
  tones: string[];
  product?: BrandProduct | null;
  provider?: 'built-in' | 'gemini';
  variantIndex?: number;
}

/**
 * Rewrites the SAME content once per selected tone. No platform needed.
 * Returns a map of tone label -> rewritten text.
 */
export async function aiRewriteInTones(params: ToneRewriteRequest): Promise<Record<string, string>> {
  const { input, tones, product, provider = 'gemini', variantIndex = 0 } = params;
  if (!input.trim() || tones.length === 0) return {};

  if (provider === 'gemini') {
    const response = await fetch('/api/gemini/repurpose-tones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, tones, product: product ?? null, variantIndex })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        typeof data?.error === 'string' && data.error
          ? data.error
          : 'Gemini AI could not rewrite this right now.'
      );
    }

    const results = (data?.results && typeof data.results === 'object'
      ? data.results
      : {}) as Record<string, string>;

    if (Object.keys(results).length === 0) {
      throw new Error('Gemini AI returned empty results. Please try again.');
    }

    const completed: Record<string, string> = {};
    for (const t of tones) {
      completed[t] =
        typeof results[t] === 'string' && results[t].trim()
          ? results[t].trim()
          : rewriteBuiltIn(input, t, product);
    }
    return completed;
  }

  const outputs: Record<string, string> = {};
  for (const t of tones) outputs[t] = rewriteBuiltIn(input, t, product);
  return outputs;
}

/**
 * Rewrites the same content in one tone only (used by the per-card regenerate button).
 */
export async function aiRewriteSingleTone(params: {
  input: string;
  tone: string;
  product?: BrandProduct | null;
  provider?: 'built-in' | 'gemini';
  variantIndex?: number;
}): Promise<string> {
  const { input, tone, product, provider = 'gemini', variantIndex = 0 } = params;
  const result = await aiRewriteInTones({
    input,
    tones: [tone],
    product,
    provider,
    variantIndex
  });
  return result[tone] || rewriteBuiltIn(input, tone, product);
}

/**
 * Simple offline fallback: wraps the original text with a tone-specific opener and closer.
 */
function rewriteBuiltIn(input: string, tone: string, product?: BrandProduct | null): string {
  const clean = input.trim();
  const theme = detectTheme(clean);
  const { lead } = extractSentencesAndPoints(clean);
  const prodDetail = product ? `${product.name} (${product.absorbency})` : 'custom-fit handmade cloth pads';
  const tp = buildToneProfile(tone, lead, prodDetail, theme);
  const rest = clean.startsWith(lead) ? clean.slice(lead.length).trim() : clean;
  return [tp.hookPrefix, rest, tp.outroQuestion].filter(Boolean).join('\n\n');
}

type TopicTheme = 'maker' | 'sizing' | 'care' | 'comfort' | 'eco' | 'general';

function detectTheme(text: string): TopicTheme {
  const t = text.toLowerCase();
  if (/\b(sew|sewing|bobbin|seam|ripper|stitch|studio|fabric|stash|scrap|pins|scissors|pattern)\b/.test(t)) {
    return 'maker';
  }
  if (/\b(size|length|inch|absorbency|shape|wing|snap|leak|heavy|light|overnight|custom)\b/.test(t)) {
    return 'sizing';
  }
  if (/\b(wash|rinse|soak|detergent|bleach|softener|dry|sunlight|hygienic|clean)\b/.test(t)) {
    return 'care';
  }
  if (/\b(rash|itch|chaf|soft|cotton|breathable|irritat|comfort|sensitive)\b/.test(t)) {
    return 'comfort';
  }
  if (/\b(plastic|landfill|waste|planet|trash|money|save|cost|reusable|year)\b/.test(t)) {
    return 'eco';
  }
  return 'general';
}

function extractSentencesAndPoints(raw: string): {
  lead: string;
  points: string[];
  summary: string;
} {
  const cleaned = raw.replace(/\r/g, '').trim();
  const lines = cleaned
    .split(/\n+/)
    .map((l) => l.replace(/^(?:[-•*]|\d+[.)]|✓|#+\s*)\s*/, '').trim())
    .filter(Boolean);

  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^(?:[-•*]|\d+[.)]|✓|#+\s*)\s*/, '').trim())
    .filter(Boolean);

  const lead = sentences[0] || lines[0] || cleaned;
  const rest = sentences.slice(1);
  const clauseSplit =
    rest.length > 0
      ? rest
      : lead
          .split(/[,;—–]+/)
          .map((c) => c.trim())
          .filter((c) => c.length > 6);

  const points = (clauseSplit.length > 0 ? clauseSplit : [lead]).slice(0, 8);
  const summary = sentences.slice(0, 2).join(' ');
  return { lead, points, summary };
}

function toSpokenTone(sentence: string): string {
  const trimmed = sentence.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

interface ToneProfile {
  hookPrefix: string;
  eyebrow: string;
  bridgeLine: string;
  outroQuestion: string;
  cameraNote: string;
  hashtags: string[];
}

function buildToneProfile(tone: string, lead: string, prodDetail: string, theme: TopicTheme): ToneProfile {
  const spokenLead = toSpokenTone(lead);
  switch (tone) {
    case 'Educational':
      return {
        hookPrefix: `Here is how this actually works 👇\n${lead}`,
        eyebrow: 'HOW IT WORKS',
        bridgeLine: `Most people assume comfort comes down to guesswork, but material science and thoughtful design make the difference with ${prodDetail}.`,
        outroQuestion: 'Which detail surprised you most — save this for your next cycle 📌',
        cameraNote: 'Clean close-up showing fabric layers and absorbency core',
        hashtags: ['#PeriodEducation', '#ClothPadFacts', '#HowItWorks', '#WonderPads', '#CycleCare']
      };
    case 'Funny':
      return {
        hookPrefix: `Plot twist nobody asked for 😂:\n${lead}`,
        eyebrow: 'UNFILTERED REALITY',
        bridgeLine: `Listen, life is already chaotic enough without worrying whether your pad is quietly bunched up in aisle 4. ${prodDetail} saves you from the drama.`,
        outroQuestion: 'Drop a 😂 if you have ever done the subtle "check-my-jeans" walk in public!',
        cameraNote: 'Playful deadpan glance to camera while holding up a colorful pad print',
        hashtags: ['#PeriodHumor', '#MakerLaughs', '#RealCycleTalk', '#WonderPads', '#ClothPads']
      };
    case 'Satirical':
      return {
        hookPrefix: `Ah yes, because who doesn't love mystery blue liquid commercials? 🙃\nMeanwhile, in reality: ${spokenLead}`,
        eyebrow: 'BIG PAD VS REALITY',
        bridgeLine: `Disposable brands love selling perfumed plastic wrapped in loud crinkly wrappers as "confidence." ${prodDetail} skips the marketing circus and just lets your skin breathe.`,
        outroQuestion: 'What is the wildest period commercial cliché you remember? Drop it below 👀',
        cameraNote: 'Mock-serious side-eye toward a fake blue-liquid cup, then reveal real cotton pad',
        hashtags: ['#BlueLiquidEnergy', '#NoMorePlasticPads', '#PeriodTruths', '#WonderPads', '#DitchTheCrinkle']
      };
    case 'Questioning':
      return {
        hookPrefix: `Quick question we rarely pause to ask:\nWait — if ${spokenLead.replace(/\.$/, '')}, why did we all just put up with disposables?`,
        eyebrow: 'WORTH ASKING',
        bridgeLine: `Once you ask what is actually touching your most sensitive skin 5 days a month, switching to ${prodDetail} starts making obvious sense.`,
        outroQuestion: 'Genuine poll: what made you first curious (or hesitant) about cloth pads? 👇',
        cameraNote: 'Lean in curiously at the lens with a pause before speaking',
        hashtags: ['#PeriodQuestions', '#CuriousMindset', '#RethinkYourCycle', '#WonderPads', '#AskTheMaker']
      };
    case 'Storytelling':
      return {
        hookPrefix: `A quiet studio note I keep thinking about…\n${lead}`,
        eyebrow: 'FROM THE STUDIO',
        bridgeLine: `Every batch of ${prodDetail} begins at the cutting table with real conversations from women tired of choosing between comfort and peace of mind.`,
        outroQuestion: 'What moment finally made you rethink your period routine? I read every reply 🌸',
        cameraNote: 'Warm daylight over sewing table and neatly stacked hand-stitched pads',
        hashtags: ['#BehindTheSeams', '#HandmadeInSingapore', '#MakerStory', '#WonderPads', '#SlowCraft']
      };
    case 'Myth-Busting':
      return {
        hookPrefix: `Myth check ❌: People still assume reusable pads are complicated.\nReality: ${lead}`,
        eyebrow: 'MYTH VS FACT',
        bridgeLine: `Forget outdated rumors about leaks, smells, or tedious scrubbing — modern ${prodDetail} takes under 2 minutes of care and locks cleanly in place.`,
        outroQuestion: 'Which myth kept you on the fence longest? Tell me below so I can test or debunk it!',
        cameraNote: 'Hold up hand with quick myth label on screen, swipe into demonstration',
        hashtags: ['#ClothPadMyths', '#PeriodMythBuster', '#CycleFacts', '#WonderPads', '#SwitchToCloth']
      };
    case 'Candid & Warm':
      return {
        hookPrefix: `No pressure, just honest cycle care ✨\n${lead}`,
        eyebrow: 'GENTLE REMINDER',
        bridgeLine: `You do not need an all-or-nothing overhaul. Starting with one ${prodDetail} at home on a slow Sunday already makes a tangible difference.`,
        outroQuestion: 'What would make your next period feel 10% gentler on you? 🌸',
        cameraNote: 'Soft natural window light holding folded breathable cotton topper',
        hashtags: ['#GentleCycle', '#BodyKindness', '#BreathableCotton', '#WonderPads', '#ZeroShame']
      };
    case 'Relatable':
    default:
      return {
        hookPrefix: `Tell me I am not the only one who noticed this 👇\n${lead}`,
        eyebrow: theme === 'maker' ? 'MAKER CONFESSION' : 'REAL LIFE MOMENT',
        bridgeLine: `Once you experience a whole cycle without sweaty plastic chafing thanks to ${prodDetail}, you wonder why nobody told you years ago.`,
        outroQuestion: 'Am I the only one, or did that hit way too close to home? 👇🌸',
        cameraNote: 'Casual handheld vlog vibe from everyday workspace or bedroom',
        hashtags: ['#TooRelatable', '#CycleHonesty', '#RealPeriodLife', '#WonderPads', '#SwitchToCloth']
      };
  }
}

/**
 * Topic- & Tone-aware built-in copy synthesizer with distinct angle, voice, and format per platform.
 */
function generateBuiltInCopy(
  platform: string,
  input: string,
  product?: BrandProduct | null,
  count?: number,
  variantIndex: number = 0,
  assignedTone: string = 'Relatable'
): string {
  const clean = input.trim();
  const theme = detectTheme(clean);
  const { lead, points, summary } = extractSentencesAndPoints(clean);
  const prodName = product ? product.name : 'Wonder Pads';
  const prodDetail = product
    ? `${product.name} (${product.absorbency})`
    : 'custom-fit handmade cloth pads';

  const tp = buildToneProfile(assignedTone, lead, prodDetail, theme);

  const themeBullets: Record<TopicTheme, string[]> = {
    maker: [
      'Every pad is cut, layered, and stitched by hand — never mass-produced.',
      'Behind every neat stack is real maker trial, care, and pride.',
      'Small-batch handmade means personal attention to every stitch.'
    ],
    sizing: [
      'Length and absorbency are chosen separately to match your exact flow.',
      'Day 1, heavy nights, and light spotting each deserve their own fit.',
      'No minimum order — start with one custom pad and test the difference.'
    ],
    care: [
      'Start with a quick cold rinse, then toss into your regular laundry.',
      'Skip fabric softener and bleach so the absorbent core keeps performing.',
      'Dry completely in fresh air or sunlight between cycles.'
    ],
    comfort: [
      'Soft woven cotton against your skin lets airflow through naturally.',
      'Zero artificial fragrances, gels, or sweaty plastic backing against delicate skin.',
      'Contoured wings snap flat so nothing rubs or shifts as you move.'
    ],
    eco: [
      'One well-cared-for cloth pad replaces years of single-use disposables.',
      'Start small with one or two pads at home — progress beats perfection.',
      'Save money every month while cutting bin waste out of your cycle.'
    ],
    general: [
      'Handmade around real cycles — soft, breathable, and built to last.',
      'Start at your own pace with one pad on a relaxed home day.',
      'Real comfort starts with materials chosen for your skin.'
    ]
  };

  switch (platform) {
    case 'instagram-caption': {
      const bulletLines = (points.length >= 2 ? points.slice(0, 3) : themeBullets[theme])
        .map((b) => `• ${b}`)
        .join('\n');

      return `${tp.hookPrefix}\n\n${tp.bridgeLine}\n\n${bulletLines}\n\n${tp.outroQuestion}\n\n${tp.hashtags.join(' ')}`;
    }

    case 'instagram-carousel': {
      const total = Math.max(3, Math.min(10, count || computeAutoCarouselSlideCount(clean)));
      const lines: string[] = [];
      const rawLead =
        assignedTone === 'Questioning'
          ? `Wait — ${toSpokenTone(lead).replace(/[.!]*$/, '?')}`
          : assignedTone === 'Satirical'
          ? `Spoiler: your pad isn't supposed to feel like a plastic raincoat`
          : assignedTone === 'Funny'
          ? `Nobody warned us about this part of periods 😂`
          : lead;
      const { title: coverTitle, overflow: coverOverflow } = splitHeadingOverflow(rawLead, 60);

      lines.push(`Slide 1: ${coverTitle}`);
      lines.push(`Tag: ${tp.eyebrow}`);
      lines.push(
        `Body: ${coverOverflow ? `${coverOverflow} ` : `${tp.bridgeLine.slice(0, 75)} →`}\n`
      );

      const middleTotal = total - 2;
      const pool = [...points, ...themeBullets[theme]];

      for (let i = 0; i < middleTotal; i++) {
        const rawSeg = pool[(i + variantIndex) % pool.length];
        const { title, overflow } = splitHeadingOverflow(rawSeg, 50);
        lines.push(`Slide ${i + 2}: ${overflow ? title : `${assignedTone} note 0${i + 1}`}`);
        lines.push(`Tag: POINT 0${i + 1}`);
        lines.push(`Body: ${overflow || rawSeg}\n`);
      }

      lines.push(`Slide ${total}: ${tp.outroQuestion.slice(0, 48)}`);
      lines.push(`Tag: NEXT STEP`);
      lines.push(
        `Body: ${tp.outroQuestion}\nExplore ${prodDetail} — no minimum order, message us to start.`
      );

      return lines.join('\n');
    }

    case 'tiktok-hook': {
      const talkingPoints = points
        .slice(0, 2)
        .map((p) => `"${p}"`)
        .join('\n');

      return `🎬 [HOOK - 0–3s | ${assignedTone.toUpperCase()} TONE]\n(${tp.cameraNote})\n"${tp.hookPrefix.replace(/\n+/g, ' ')}"\n\n📝 [ON SCREEN TEXT]\n${splitHeadingOverflow(lead, 44).title}\n\n🗣️ [SPOKEN SCRIPT - 25s]\n${talkingPoints}\n"${tp.bridgeLine}"\n\n💬 [LOOP QUESTION]\n"${tp.outroQuestion}"`;
    }

    case 'facebook-post': {
      const bodyNarrative =
        points.length > 1
          ? points.join(' ')
          : `${summary} ${themeBullets[theme].slice(0, 2).join(' ')}`;

      return `${tp.hookPrefix}\n\n${bodyNarrative}\n\n${tp.bridgeLine}\n\n${tp.outroQuestion}`;
    }

    case 'youtube-shorts': {
      return `[VISUAL OPENER: 0–3s | ${assignedTone.toUpperCase()}]\n${tp.cameraNote} + caption: "${splitHeadingOverflow(lead, 44).title}"\n\n[VOICEOVER: 3–20s]\n"${tp.hookPrefix.replace(/\n+/g, ' ')} ${toSpokenTone(summary)}"\n\n[MID-VIDEO CUE: 20–32s]\n"${tp.bridgeLine} ${themeBullets[theme][0]}"\n\n[CTA: 32–40s]\n"${tp.outroQuestion}"`;
    }

    case 'story-frames': {
      const total = count || 4;
      const frames: string[] = [];

      frames.push(`Frame 1 (${assignedTone} Hook):`);
      frames.push(`📷 Visual: ${tp.cameraNote}`);
      frames.push(`💬 Overlay: "${splitHeadingOverflow(tp.hookPrefix.replace(/\n+/g, ' '), 72).title}"`);
      frames.push(`🗳️ Sticker: POLL — "Wait, true or not?" [100% me / Wait really?]\n`);

      for (let i = 2; i < total; i++) {
        const pt =
          points[(i - 2) % points.length] ||
          themeBullets[theme][(i - 2) % themeBullets[theme].length];
        frames.push(`Frame ${i} (${assignedTone} Angle ${i - 1}):`);
        frames.push(`📷 Visual: Close-up detail shot or talking clip with ${prodName}`);
        frames.push(`💬 Overlay: "${pt}"`);
        if (i === 2) {
          frames.push(`❓ Sticker: QUESTION — "Ever wondered why?"`);
        }
        frames.push('');
      }

      frames.push(`Frame ${total} (Action):`);
      frames.push(`📷 Visual: Stack of finished ${prodName} ready to pack`);
      frames.push(`💬 Overlay: "${tp.outroQuestion}"`);
      frames.push(`🔗 Sticker: LINK / DM — "Ask about custom sizing 💬"`);

      return frames.join('\n').trim();
    }

    case 'website-blurb': {
      const cleanBridge = tp.bridgeLine.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
      return `${summary} ${cleanBridge} ${themeBullets[theme][0]}`;
    }

    case 'reel-hook': {
      return `🎭 [${assignedTone.toUpperCase()} ANGLE 1]:\n"${tp.hookPrefix.replace(/\n+/g, ' ')}"\n[On-screen text: ${tp.eyebrow}]\n\n🔥 [${assignedTone.toUpperCase()} ANGLE 2]:\n"${tp.bridgeLine}"\n[On-screen text: Read the caption 👇]\n\n💬 [${assignedTone.toUpperCase()} ANGLE 3]:\n"${tp.outroQuestion}"\n[On-screen text: Tell me in the comments]`;
    }

    default:
      return `${tp.hookPrefix}\n\n${tp.bridgeLine}\n\n${clean}`;
  }
}

/**
 * Generates fresh creative ideas with different angles
 */
export async function aiGenerateIdeas(params: {
  provider?: 'built-in' | 'gemini';
  products?: BrandProduct[];
}): Promise<ContentIdea[]> {
  const { provider = 'gemini' } = params;

  if (provider === 'gemini') {
    try {
      const response = await fetch('/api/gemini/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && Array.isArray(data?.ideas) && data.ideas.length > 0) {
        return data.ideas as ContentIdea[];
      }
      if (!response.ok) {
        console.warn('Gemini ideas fallback to defaults:', data?.error || response.status);
      }
    } catch (e) {
      console.warn('Gemini ideas fallback to defaults:', e);
    }
  }

  return [...DEFAULT_IDEAS].sort(() => 0.5 - Math.random());
}
