import type {
  ScriptCategory,
  ScriptDashboardFilter,
  ScriptEditAction,
  ScriptInputs,
  ScriptPreset,
  ScriptProject,
} from '../types/scriptwriter';
import { generateId } from './chatLogic';

export const SCRIPT_CATEGORIES: Array<{
  id: ScriptCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'what-if',
    label: 'What If / Speculative Fiction',
    shortLabel: 'What If',
    description: 'Second-person immersive scenarios with escalating stakes and twists',
  },
  {
    id: 'horror',
    label: 'Horror Stories',
    shortLabel: 'Horror',
    description: 'Immediate suspense, creeping dread, and memorable reveals',
  },
  {
    id: 'mystery',
    label: 'Mystery and Thriller',
    shortLabel: 'Mystery',
    description: 'Gradual clue reveals, tension building, and sharp plot twists',
  },
  {
    id: 'historical',
    label: 'Historical Documentary',
    shortLabel: 'Historical Doc',
    description: 'Chronological, fact-verified cinematic historical narration',
  },
  {
    id: 'finance-edu',
    label: 'Finance and Educational Videos',
    shortLabel: 'Finance & Edu',
    description: 'Clear, structured explainers with real-world stakes and takeaways',
  },
  {
    id: 'general',
    label: 'General YouTube Storytelling',
    shortLabel: 'Storytelling',
    description: 'High-retention narrative arcs tailored for YouTube audiences',
  },
];

export const DURATION_OPTIONS = [3, 5, 8, 12, 15, 20, 30];

export const TARGET_COUNTRIES = [
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Global (English)',
  'India',
  'Germany',
  'Spain',
  'Brazil',
];

export const AUDIENCE_AGE_OPTIONS = [
  '18–34',
  '18–24',
  '25–44',
  '35–54',
  '13–24',
  'All Ages',
];

export const SCRIPT_LANGUAGES = [
  'English (US)',
  'English (UK)',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Hindi',
  'Japanese',
];

export const STORY_FORMATS = [
  'Second-Person POV ("You")',
  'Third-Person Cinematic Narrative',
  'First-Person Confessional',
  'Investigative Documentary',
  'Educational Case Study',
];

export const WRITING_STYLES = [
  'Natural American Storytelling',
  'Cinematic & Suspenseful',
  'Authoritative Documentary',
  'Fast-Paced High Retention',
  'Calm & Atmospheric',
  'Sharp & Analytical',
];

export const USA_CREATOR_PRESETS: ScriptPreset[] = [
  {
    id: 'usa-what-if-20',
    label: 'USA What If (20 min)',
    description: 'Ages 18–34 · Second-person immersive · 2,400–3,000 words',
    inputs: {
      category: 'what-if',
      durationMinutes: 20,
      targetCountry: 'United States',
      audienceAge: '18–34',
      language: 'English (US)',
      storyFormat: 'Second-Person POV ("You")',
      writingStyle: 'Natural American Storytelling',
    },
  },
  {
    id: 'usa-doc-15',
    label: 'USA Historical Doc (15 min)',
    description: 'Fact-checked chronology · Cinematic documentary narration',
    inputs: {
      category: 'historical',
      durationMinutes: 15,
      targetCountry: 'United States',
      audienceAge: '25–44',
      language: 'English (US)',
      storyFormat: 'Investigative Documentary',
      writingStyle: 'Authoritative Documentary',
    },
  },
  {
    id: 'usa-horror-12',
    label: 'USA Horror / Mystery (12 min)',
    description: 'Immediate cold open · Gradual clue reveals',
    inputs: {
      category: 'horror',
      durationMinutes: 12,
      targetCountry: 'United States',
      audienceAge: '18–34',
      language: 'English (US)',
      storyFormat: 'First-Person Confessional',
      writingStyle: 'Cinematic & Suspenseful',
    },
  },
  {
    id: 'usa-finance-8',
    label: 'USA Finance Explainer (8 min)',
    description: 'Clear American examples · High-retention pacing',
    inputs: {
      category: 'finance-edu',
      durationMinutes: 8,
      targetCountry: 'United States',
      audienceAge: '18–34',
      language: 'English (US)',
      storyFormat: 'Educational Case Study',
      writingStyle: 'Sharp & Analytical',
    },
  },
];

export const SCRIPT_EDIT_TOOLS: Array<{
  id: ScriptEditAction;
  label: string;
  description: string;
  requiresSelection?: boolean;
}> = [
  { id: 'rewrite_all', label: 'Rewrite Complete Script', description: 'Fresh full pass from top to bottom' },
  { id: 'improve_hook', label: 'Improve Hook', description: 'Sharpen the opening 30 seconds' },
  { id: 'expand', label: 'Expand Script', description: 'Add meaningful depth and scenes' },
  { id: 'shorten', label: 'Shorten Script', description: 'Tighten pacing and cut drag' },
  {
    id: 'rewrite_selection',
    label: 'Rewrite Selected Paragraph',
    description: 'Refine only the selected text',
    requiresSelection: true,
  },
  { id: 'improve_storytelling', label: 'Improve Storytelling', description: 'Deepen stakes and narrative turns' },
  { id: 'improve_retention', label: 'Improve Retention', description: 'Strengthen curiosity loops and transitions' },
  { id: 'fix_repetition', label: 'Fix Repetitive Writing', description: 'Remove repeated phrasing and filler' },
  { id: 'change_language', label: 'Change Language', description: 'Adapt naturally to target language' },
  { id: 'change_tone', label: 'Change Tone', description: 'Shift to a different delivery tone' },
  { id: 'continue_ending', label: 'Continue from Last Paragraph', description: 'Extend the narrative seamlessly' },
];

export function createDefaultScriptInputs(): ScriptInputs {
  return {
    topic: '',
    category: 'what-if',
    durationMinutes: 20,
    targetCountry: 'United States',
    audienceAge: '18–34',
    language: 'English (US)',
    storyFormat: 'Second-Person POV ("You")',
    writingStyle: 'Natural American Storytelling',
    additionalInstructions: '',
  };
}

export function createScriptProject(
  inputs: ScriptInputs,
  content = '',
  title?: string,
  now = Date.now()
): ScriptProject {
  const derivedTitle =
    title?.trim() ||
    (inputs.topic.trim()
      ? inputs.topic.trim().slice(0, 64)
      : 'Untitled YouTube Script');

  return {
    id: generateId('scr'),
    title: derivedTitle,
    inputs: { ...inputs },
    content,
    originalContent: content,
    saved: false,
    createdAt: now,
    updatedAt: now,
    versions: content.trim()
      ? [
          {
            id: generateId('ver'),
            label: 'Initial Draft',
            content,
            createdAt: now,
          },
        ]
      : [],
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Standard natural YouTube narration pacing: ~135 words per minute.
 * 20 minutes => ~2,700 words (within the 2,400-3,000 word target).
 */
export const WORDS_PER_MINUTE = 135;

export function getTargetWordRange(durationMinutes: number): {
  min: number;
  target: number;
  max: number;
} {
  const mins = Math.max(1, durationMinutes);
  const target = Math.round(mins * WORDS_PER_MINUTE);
  const min = Math.round(mins * 120);
  const max = Math.round(mins * 150);
  return { min, target, max };
}

export function estimateNarrationSeconds(text: string, wpm = WORDS_PER_MINUTE): number {
  const words = countWords(text);
  if (words === 0) return 0;
  return Math.round((words / wpm) * 60);
}

export function formatNarrationDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m 00s';
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function validateScriptInputs(inputs: ScriptInputs): {
  valid: boolean;
  error?: string;
} {
  if (!inputs.topic.trim()) {
    return { valid: false, error: 'Please enter a video topic before generating a script.' };
  }
  if (inputs.topic.trim().length < 3) {
    return { valid: false, error: 'Video topic must be at least 3 characters long.' };
  }
  if (!Number.isFinite(inputs.durationMinutes) || inputs.durationMinutes < 1 || inputs.durationMinutes > 60) {
    return { valid: false, error: 'Video duration must be between 1 and 60 minutes.' };
  }
  return { valid: true };
}

export function filterScriptProjects(
  projects: ScriptProject[],
  filter: ScriptDashboardFilter,
  query: string
): ScriptProject[] {
  const q = query.trim().toLowerCase();

  return projects
    .filter((p) => {
      if (filter === 'saved') return p.saved;
      if (filter === 'history') return p.versions.length > 0;
      return true;
    })
    .filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.inputs.topic.toLowerCase().includes(q) ||
        p.inputs.category.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function recordScriptRevision(
  project: ScriptProject,
  newContent: string,
  label: string,
  now = Date.now()
): ScriptProject {
  const updatedVersions = [
    ...project.versions,
    {
      id: generateId('ver'),
      label,
      content: newContent,
      createdAt: now,
    },
  ].slice(-25);

  return {
    ...project,
    content: newContent,
    originalContent: project.originalContent || newContent,
    updatedAt: now,
    versions: updatedVersions,
  };
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
}

/**
 * Simple paragraph/line-level diff for comparing Original vs Revised script versions.
 */
export function computeParagraphDiff(originalText: string, revisedText: string): DiffLine[] {
  const a = originalText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const b = revisedText.split(/\n+/).map((s) => s.trim()).filter(Boolean);

  const m = a.length;
  const n = b.length;

  // Guard for very large texts
  if (m * n > 40_000) {
    return [
      ...a.map((text): DiffLine => ({ type: 'removed', text })),
      ...b.map((text): DiffLine => ({ type: 'added', text })),
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j++] });
  }

  return result;
}

export function formatScriptExportMarkdown(project: ScriptProject): string {
  const words = countWords(project.content);
  const estDuration = formatNarrationDuration(estimateNarrationSeconds(project.content));
  const lines: string[] = [
    `# ${project.title}`,
    '',
    `- Category: ${project.inputs.category}`,
    `- Target Duration: ${project.inputs.durationMinutes} min`,
    `- Target Audience: ${project.inputs.targetCountry} (${project.inputs.audienceAge})`,
    `- Language: ${project.inputs.language}`,
    `- Word Count: ${words} words (~${estDuration} narration)`,
    '',
    '## Script',
    '',
    project.content,
  ];

  if (project.qualityReport) {
    lines.push('', `## Quality Evaluation (${project.qualityReport.overallScore}/100)`, '');
    lines.push(project.qualityReport.summary, '');
    for (const c of project.qualityReport.criteria) {
      lines.push(`- **${c.name}**: ${c.score}/10 — ${c.feedback}`);
    }
  }

  if (project.scenes && project.scenes.length > 0) {
    lines.push('', '## Scene-by-Scene Prompts', '');
    for (const s of project.scenes) {
      lines.push(
        `### Scene ${s.sceneNumber} (${s.sceneDuration})`,
        `- **Narration**: ${s.originalScriptLine}`,
        `- **Visual Description**: ${s.visualDescription}`,
        `- **Camera**: ${s.cameraMovement} · **Style**: ${s.visualStyle}`,
        `- **AI Image Prompt**: ${s.imagePrompt}`,
        `- **AI Video Prompt**: ${s.videoPrompt}`,
        ''
      );
    }
  }

  if (project.seoData) {
    lines.push(
      '',
      '## YouTube SEO Package',
      '',
      `**Recommended Title**: ${project.seoData.recommendedTitle}`,
      '',
      `**First 2-Second Hook**: ${project.seoData.firstTwoSecondHook}`,
      '',
      `**Thumbnail Concept**: ${project.seoData.thumbnailConcept}`,
      '',
      '### Description',
      project.seoData.description,
      '',
      '### Hashtags',
      project.seoData.hashtags.join(' '),
      '',
      '### Tags',
      project.seoData.tags.join(', ')
    );
  }

  return lines.join('\n');
}

export function createSeedScriptProjects(now = Date.now()): ScriptProject[] {
  const sampleScript = `Your phone buzzes once at 6:42 AM, and then the entire city of New York goes dead silent.

No sirens on 5th Avenue. No subway rumble beneath the sidewalk. No planes climbing out of JFK. You step onto your fire escape expecting a blackout or an emergency broadcast, only to see thousands of yellow cabs parked crooked in the middle of empty intersections—doors hanging open, headlights slowly draining into the morning fog.

You are completely alone in a city built for eight million people.

At first, the silence feels like a strange kind of freedom. You walk down the center line of Broadway without looking for traffic. Every coffee shop still smells like espresso that was brewed twenty minutes ago. Inside a corner bodega, the refrigerator hums softly against your fingertips, reminding you that the grid is still running—for now.

That is the part nobody thinks about when they picture an empty world: infrastructure doesn't vanish overnight, it counts down.

Without operators inside Indian Point's substations or the Catskill water tunnels, New York gives you roughly seventy-two hours before the lights begin to flicker out block by block. By Tuesday night, Manhattan won't feel like a playground anymore. It will feel like a maze in pitch darkness, and every choice you make in the first six hours will decide whether you survive the first winter.`;

  const base = createScriptProject(
    {
      topic: 'What If You Woke Up as the Only Person Left in New York City?',
      category: 'what-if',
      durationMinutes: 20,
      targetCountry: 'United States',
      audienceAge: '18–34',
      language: 'English (US)',
      storyFormat: 'Second-Person POV ("You")',
      writingStyle: 'Natural American Storytelling',
      additionalInstructions: 'Keep tension grounded in real NYC infrastructure.',
    },
    sampleScript,
    'What If You Woke Up Alone in NYC?',
    now - 3_600_000
  );

  return [
    {
      ...base,
      id: 'scr_seed_nyc_whatif',
      saved: true,
    },
  ];
}
