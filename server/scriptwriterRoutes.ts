import { Router, type Request, type Response } from 'express';
import { Type } from '@google/genai';
import { modelRouter } from './modelRouter';
import type { RoutingMode } from '../src/types/models';

interface ScriptInputsPayload {
  topic: string;
  category: 'what-if' | 'horror' | 'mystery' | 'historical' | 'finance-edu' | 'general';
  durationMinutes: number;
  targetCountry: string;
  audienceAge: string;
  language: string;
  storyFormat: string;
  writingStyle: string;
  additionalInstructions?: string;
}

function getWordTargetGuidance(durationMinutes: number): { min: number; target: number; max: number } {
  const mins = Math.max(1, Math.min(60, Number(durationMinutes) || 10));
  return {
    min: Math.round(mins * 120),
    target: Math.round(mins * 135),
    max: Math.round(mins * 150),
  };
}

function buildCategoryGuidelines(inputs: ScriptInputsPayload): string {
  const { min, target, max } = getWordTargetGuidance(inputs.durationMinutes);

  const shared = `Target length: ~${target} words (acceptable range ${min}-${max} words for a ${inputs.durationMinutes}-minute video at natural narration pacing).
Write clean spoken narration paragraphs ready for voiceover recording.
Do NOT include meta-notes, bracketed stage directions like [B-ROLL] or [SFX], or preambles like "Here is your script:". Output ONLY the narration script itself.
Do NOT artificially pad or repeat information just to hit a word count. Every paragraph must move the story or insight forward.
Never promise viral views or claim superiority over any other tool.`;

  switch (inputs.category) {
    case 'what-if':
      return `${shared}
WHAT IF STORYTELLING ENGINE RULES:
- Target audience: ${inputs.targetCountry}, ages ${inputs.audienceAge}.
- Language: ${inputs.language}. Use natural, clear American English (if English) with natural expressions and zero forced slang.
- Strong first 30-second hook: drop the viewer DIRECTLY inside the opening moment of the scenario. No greetings, no "Welcome back", no "In this video".
- Make the viewer the main character ("you") unless the chosen format explicitly specifies otherwise.
- Build curiosity continuously using escalating stakes, concrete sensory details, unexpected developments, and meaningful twists.
- Avoid repetitive sentence openers and predictable storytelling beats.
- Deliver an emotionally satisfying, memorable ending.`;

    case 'historical':
      return `${shared}
HISTORICAL DOCUMENTARY MODE RULES:
- Research-based historical storytelling with clear chronological progression.
- Strong, cinematic documentary opening that establishes time, place, and stakes immediately.
- Use accurate dates, locations, names, and historical context.
- Explicitly distinguish verified historical facts from uncertain theories or scholarly debates.
- NEVER invent historical facts, fake quotes, or unverified dates. If a detail is uncertain, frame it honestly as disputed or unknown.
- End with a resonant reflection that leaves viewers thinking.`;

    case 'horror':
    case 'mystery':
      return `${shared}
HORROR & MYSTERY MODE RULES:
- Immediate suspenseful opening with zero warm-up fluff.
- Gradually reveal clues and layer atmosphere naturally without rushing or giving away the twist too early.
- Build tension steadily through concrete details, pacing shifts, and escalating consequences.
- Include meaningful twists that recontextualize earlier clues.
- Avoid repetitive phrasing; end with a sharp, memorable reveal.`;

    case 'finance-edu':
      return `${shared}
FINANCE & EDUCATIONAL MODE RULES:
- Open with a compelling real-world paradox, cost, or misconception within the first 30 seconds.
- Use clear, accessible language tailored to ${inputs.targetCountry} viewers ages ${inputs.audienceAge}.
- Structure explanations logically with concrete numbers, relatable scenarios, and smooth transitions.
- Avoid generic filler or hype; prioritize clarity, retention, and practical insight.`;

    default:
      return `${shared}
YOUTUBE STORYTELLING RULES:
- Open directly with an engaging hook in the first 30 seconds (no greetings or channel intros).
- Maintain momentum with clear beats, natural spoken rhythm, and strong transitions.
- Tailor tone, examples, and vocabulary to ${inputs.targetCountry} viewers ages ${inputs.audienceAge}.`;
  }
}

function setupSse(res: Response): {
  isClosed: () => boolean;
  signal: AbortSignal;
  send: (payload: Record<string, unknown>) => void;
  close: () => void;
} {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let clientClosed = false;
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  });

  return {
    isClosed: () => clientClosed,
    signal: controller.signal,
    send: (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    },
    close: () => {
      if (!res.writableEnded) {
        res.end();
      }
    },
  };
}

function parseJsonResponse(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as Record<string, unknown>;
}

function extractRoutingArgs(body: Record<string, unknown>): {
  routingMode: RoutingMode | undefined;
  manualSlotId: string | undefined;
  legacyModel: string | undefined;
} {
  const routingMode: RoutingMode | undefined =
    body.routingMode === 'manual'
      ? 'manual'
      : body.routingMode === 'auto'
        ? 'auto'
        : undefined;
  const manualSlotId =
    typeof body.manualSlotId === 'string' ? body.manualSlotId : undefined;
  const legacyModel = typeof body.model === 'string' ? body.model : undefined;
  return { routingMode, manualSlotId, legacyModel };
}

export function createScriptwriterRouter(): Router {
  const router = Router();

  // 1. Stream New Script Generation
  router.post('/generate', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const inputs = body.inputs as ScriptInputsPayload | undefined;
    const routing = extractRoutingArgs(body);

    if (!inputs || typeof inputs.topic !== 'string' || inputs.topic.trim().length < 3) {
      res.status(400).json({ error: 'Please provide a valid video topic (at least 3 characters).' });
      return;
    }

    const sse = setupSse(res);

    try {
      const systemInstruction = `You are a senior YouTube narrative strategist and professional scriptwriter.\n\n${buildCategoryGuidelines(inputs)}`;

      const userPrompt = `Write a complete YouTube narration script with these specifications:
- Video Topic: ${inputs.topic.trim()}
- Category: ${inputs.category}
- Target Duration: ${inputs.durationMinutes} minutes
- Target Country: ${inputs.targetCountry}
- Target Audience Age: ${inputs.audienceAge}
- Script Language: ${inputs.language}
- Story Format: ${inputs.storyFormat}
- Writing Style: ${inputs.writingStyle}
${inputs.additionalInstructions?.trim() ? `- Additional Instructions: ${inputs.additionalInstructions.trim()}` : ''}

Output ONLY the narration script text, ready to read aloud.`;

      let receivedText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: [{ role: 'user', content: userPrompt }],
        systemInstruction,
        thinkingDepth: 'low',
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        signal: sse.signal,
        onProviderSelected: (meta) => {
          sse.send({ type: 'provider', meta });
        },
        onChunk: (text) => {
          receivedText = true;
          sse.send({ type: 'chunk', text });
        },
      });

      if (!sse.isClosed()) {
        if (!receivedText) {
          sse.send({ type: 'error', error: 'No script text was generated. Please retry.' });
        } else {
          sse.send({ type: 'provider', meta: finalMeta });
          sse.send({ type: 'done' });
        }
      }
    } catch (err) {
      if (!sse.isClosed()) {
        sse.send({
          type: 'error',
          error: err instanceof Error ? err.message : 'Script generation failed.',
        });
      }
    } finally {
      sse.close();
    }
  });

  // 2. Stream Script Editing Actions (11 tools)
  router.post('/edit', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const script = typeof body.script === 'string' ? body.script : '';
    const action = typeof body.action === 'string' ? body.action : '';
    const inputs = body.inputs as ScriptInputsPayload | undefined;
    const selectedText = typeof body.selectedText === 'string' ? body.selectedText : '';
    const targetLanguage = typeof body.targetLanguage === 'string' ? body.targetLanguage : '';
    const targetTone = typeof body.targetTone === 'string' ? body.targetTone : '';
    const customInstruction = typeof body.customInstruction === 'string' ? body.customInstruction : '';
    const routing = extractRoutingArgs(body);

    if (!script.trim()) {
      res.status(400).json({ error: 'Cannot edit an empty script.' });
      return;
    }

    if (action === 'rewrite_selection' && !selectedText.trim()) {
      res.status(400).json({ error: 'Please highlight or select a paragraph in the editor first.' });
      return;
    }

    const sse = setupSse(res);

    try {
      let instruction = '';
      switch (action) {
        case 'rewrite_all':
          instruction = 'Completely rewrite this script from start to finish with fresher phrasing, sharper pacing, and stronger narrative pull while preserving the core premise. Output the full rewritten script only.';
          break;
        case 'improve_hook':
          instruction = 'Rewrite and strengthen the opening 30 seconds (first 1-3 paragraphs) so it drops the viewer straight into the tension with an irresistible curiosity hook, while keeping the rest of the script seamless and intact. Output the complete updated script only.';
          break;
        case 'expand':
          instruction = 'Expand this script with deeper concrete scenes, escalating stakes, and richer narrative detail without adding filler or repeating ideas. Output the full expanded script only.';
          break;
        case 'shorten':
          instruction = 'Tighten and shorten this script by roughly 25-35% by cutting drag and redundant beats while keeping the strongest hooks, twists, and payoff. Output the full shortened script only.';
          break;
        case 'rewrite_selection':
          instruction = `Rewrite ONLY the selected passage below so it flows seamlessly with the surrounding script, improving clarity, rhythm, and impact. Output ONLY the replacement passage (do not repeat the rest of the script).\n\nSELECTED PASSAGE TO REWRITE:\n"""\n${selectedText.trim()}\n"""`;
          break;
        case 'improve_storytelling':
          instruction = 'Elevate the storytelling craft across the script: deepen stakes, sharpen character/viewer perspective, add sharper turning points, and ensure an emotionally resonant ending. Output the full revised script only.';
          break;
        case 'improve_retention':
          instruction = 'Optimize audience retention across the entire script: tighten paragraph transitions, add subtle open loops and curiosity bridges between sections, and eliminate slow valleys. Output the full revised script only.';
          break;
        case 'change_language':
          instruction = `Adapt and translate this entire script naturally into ${targetLanguage || inputs?.language || 'Spanish'} so it sounds native, conversational, and idiomatic for spoken narration (never robotic word-for-word translation). Output the full adapted script only.`;
          break;
        case 'change_tone':
          instruction = `Rewrite the script in a "${targetTone || 'Calm, cinematic, and deeply atmospheric'}" tone while keeping the core story and facts intact. Output the full revised script only.`;
          break;
        case 'fix_repetition':
          instruction = 'Audit and rewrite this script to eliminate repetitive sentence structures, repeated transition crutches, and redundant ideas while keeping its length and impact strong. Output the full revised script only.';
          break;
        case 'continue_ending':
          instruction = 'Continue this script seamlessly right after its final paragraph, escalating the narrative toward a strong, satisfying conclusion. Output ONLY the new continuation paragraphs (do not repeat the existing script).';
          break;
        default:
          instruction = customInstruction.trim() || 'Improve the script clarity and flow. Output the full revised script only.';
      }

      if (customInstruction.trim() && action !== 'custom') {
        instruction += `\nAdditional editor note: ${customInstruction.trim()}`;
      }

      const contextMeta = inputs
        ? `Context — Category: ${inputs.category}, Country: ${inputs.targetCountry}, Age: ${inputs.audienceAge}, Language: ${inputs.language}.`
        : '';

      const systemInstruction = `You are a senior YouTube script editor. Follow the user's editing instruction strictly. Output ONLY the requested script text with no preamble, explanation, or markdown code fences. ${contextMeta}`;

      let receivedText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: [
          {
            role: 'user',
            content: `${instruction}\n\nCURRENT SCRIPT:\n"""\n${script}\n"""`,
          },
        ],
        systemInstruction,
        thinkingDepth: 'low',
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        signal: sse.signal,
        onProviderSelected: (meta) => {
          sse.send({ type: 'provider', meta });
        },
        onChunk: (text) => {
          receivedText = true;
          sse.send({ type: 'chunk', text });
        },
      });

      if (!sse.isClosed()) {
        if (!receivedText) {
          sse.send({ type: 'error', error: 'No edited text returned. Please retry.' });
        } else {
          sse.send({ type: 'provider', meta: finalMeta });
          sse.send({ type: 'done' });
        }
      }
    } catch (err) {
      if (!sse.isClosed()) {
        sse.send({
          type: 'error',
          error: err instanceof Error ? err.message : 'Editing failed.',
        });
      }
    } finally {
      sse.close();
    }
  });

  // 3. Script Quality Engine (10-Criteria Evaluation + Optional Auto-Revision)
  router.post('/quality', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const script = typeof body.script === 'string' ? body.script : '';
    const inputs = body.inputs as ScriptInputsPayload | undefined;
    const autoRevise = Boolean(body.autoRevise);
    const routing = extractRoutingArgs(body);

    if (!script.trim()) {
      res.status(400).json({ error: 'Cannot evaluate an empty script.' });
      return;
    }

    try {
      const evalPrompt = `Evaluate this YouTube narration script strictly across all 10 criteria (each scored 0 to 10, where 10 is broadcast-ready):
1. Opening hook
2. Originality
3. Story structure
4. Audience retention
5. Pacing
6. Emotional engagement
7. Natural narration
8. Transitions
9. Ending quality
10. Target audience suitability

Target audience context: ${inputs ? `${inputs.category}, ${inputs.targetCountry}, ages ${inputs.audienceAge}, ${inputs.language}, ${inputs.durationMinutes} min target` : 'General YouTube audience'}.
Be honest and constructive. Never claim guaranteed viral views or superiority over competing AI tools.
Set needsRevision=true if overallScore < 78 or any major weakness holds the script back.
Return JSON with keys: overallScore (integer 0-100), summary (string), needsRevision (boolean), criteria (array of { name, score, feedback }).

SCRIPT:
"""
${script}
"""`;

      const evalResult = await modelRouter.generateText({
        prompt: evalPrompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            needsRevision: { type: Type.BOOLEAN },
            criteria: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  score: { type: Type.INTEGER },
                  feedback: { type: Type.STRING },
                },
                required: ['name', 'score', 'feedback'],
              },
            },
          },
          required: ['overallScore', 'summary', 'needsRevision', 'criteria'],
        },
      });

      const parsedReport = parseJsonResponse(evalResult.text) as {
        overallScore: number;
        summary: string;
        needsRevision: boolean;
        criteria?: Array<{ name: string; score: number; feedback: string }>;
      };
      let revisedScript: string | undefined;
      let finalMeta = evalResult.meta;

      if (autoRevise && (parsedReport.needsRevision || parsedReport.overallScore < 80)) {
        const weakPoints = Array.isArray(parsedReport.criteria)
          ? parsedReport.criteria
              .filter((c) => c.score < 8)
              .map((c) => `- ${c.name}: ${c.feedback}`)
              .join('\n')
          : parsedReport.summary;

        const revisionResult = await modelRouter.generateText({
          prompt: `Revise this script to fix the specific weaknesses identified below while keeping the story premise and voice strong. Output ONLY the full revised narration script.\n\nWeaknesses to fix:\n${weakPoints}\n\nORIGINAL SCRIPT:\n"""\n${script}\n"""`,
          thinkingLow: true,
          routingMode: routing.routingMode,
          manualSlotId: routing.manualSlotId,
          legacyModel: routing.legacyModel,
        });
        if (revisionResult.text?.trim()) {
          revisedScript = revisionResult.text.trim();
          finalMeta = revisionResult.meta;
        }
      }

      res.json({
        report: {
          ...parsedReport,
          evaluatedAt: Date.now(),
        },
        revisedScript,
        providerMeta: finalMeta,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Quality check failed.',
      });
    }
  });

  // 4. Scene-by-Scene Prompts Generator
  router.post('/scenes', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const script = typeof body.script === 'string' ? body.script : '';
    const inputs = body.inputs as ScriptInputsPayload | undefined;
    const routing = extractRoutingArgs(body);

    if (!script.trim()) {
      res.status(400).json({ error: 'Generate or enter a script before creating scene prompts.' });
      return;
    }

    try {
      const isHistorical = inputs?.category === 'historical';
      const styleDirective = isHistorical
        ? 'VISUAL STYLE REQUIREMENT: Use realistic live-action historical documentary visuals (archival-grade cinematography, period-accurate sets, realistic natural lighting, 35mm documentary film aesthetic). NEVER use cartoon, anime, or stylized 3D illustration styles.'
        : 'VISUAL STYLE REQUIREMENT: Match the visual style authentically to the story mood and genre (cinematic realism, atmospheric lighting, cohesive color palette).';

      const prompt = `Break down the following YouTube narration script into sequential visual scenes for production.
CRITICAL RULE: Do NOT alter, paraphrase, or omit the original narration—each scene's "originalScriptLine" must quote the exact narration lines in order.
${styleDirective}
Return JSON with key "scenes": array of { sceneNumber, originalScriptLine, visualDescription, imagePrompt, videoPrompt, cameraMovement, sceneDuration, visualStyle }.

Script Category: ${inputs?.category || 'general'}
Topic: ${inputs?.topic || 'YouTube Story'}

SCRIPT:
"""
${script}
"""`;

      const response = await modelRouter.generateText({
        prompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneNumber: { type: Type.INTEGER },
                  originalScriptLine: { type: Type.STRING },
                  visualDescription: { type: Type.STRING },
                  imagePrompt: { type: Type.STRING },
                  videoPrompt: { type: Type.STRING },
                  cameraMovement: { type: Type.STRING },
                  sceneDuration: { type: Type.STRING },
                  visualStyle: { type: Type.STRING },
                },
                required: [
                  'sceneNumber',
                  'originalScriptLine',
                  'visualDescription',
                  'imagePrompt',
                  'videoPrompt',
                  'cameraMovement',
                  'sceneDuration',
                  'visualStyle',
                ],
              },
            },
          },
          required: ['scenes'],
        },
      });

      const parsed = parseJsonResponse(response.text);
      res.json({
        scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
        providerMeta: response.meta,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Scene generation failed.',
      });
    }
  });

  // 5. YouTube SEO Generator
  router.post('/seo', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const script = typeof body.script === 'string' ? body.script : '';
    const inputs = body.inputs as ScriptInputsPayload | undefined;
    const routing = extractRoutingArgs(body);

    if (!script.trim() && !inputs?.topic?.trim()) {
      res.status(400).json({ error: 'Provide a topic or script before generating YouTube SEO.' });
      return;
    }

    try {
      const targetCountry = inputs?.targetCountry || 'United States';
      const prompt = `Generate a complete YouTube SEO and packaging plan for this video.
Target Country: ${targetCountry}
Target Audience Age: ${inputs?.audienceAge || '18-34'}
Language: ${inputs?.language || 'English (US)'}
Category: ${inputs?.category || 'general'}
Topic: ${inputs?.topic || 'YouTube Video'}

Requirements:
- Use natural American English and relevant search phrases for USA-targeted videos.
- Provide exactly 10 clickable title ideas, 5 strongest title options, 1 best recommended title, an SEO-friendly description, 15 relevant hashtags (with # prefix), 20 relevant keyword tags, a compelling first 2-second hook, and a clear thumbnail concept.
- NEVER promise rankings, CTR percentages, or viral performance.
Return JSON with keys: titleIdeas, strongestTitles, recommendedTitle, description, hashtags, tags, firstTwoSecondHook, thumbnailConcept.

SCRIPT EXCERPT:
"""
${script.slice(0, 8000)}
"""`;

      const response = await modelRouter.generateText({
        prompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            titleIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
            strongestTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedTitle: { type: Type.STRING },
            description: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            firstTwoSecondHook: { type: Type.STRING },
            thumbnailConcept: { type: Type.STRING },
          },
          required: [
            'titleIdeas',
            'strongestTitles',
            'recommendedTitle',
            'description',
            'hashtags',
            'tags',
            'firstTwoSecondHook',
            'thumbnailConcept',
          ],
        },
      });

      const parsed = parseJsonResponse(response.text);
      res.json({
        seo: {
          ...parsed,
          generatedAt: Date.now(),
        },
        providerMeta: response.meta,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'SEO generation failed.',
      });
    }
  });

  return router;
}
