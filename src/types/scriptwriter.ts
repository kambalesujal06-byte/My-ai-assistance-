export type ScriptCategory =
  | 'what-if'
  | 'horror'
  | 'mystery'
  | 'historical'
  | 'finance-edu'
  | 'general';

export type ScriptEditAction =
  | 'rewrite_all'
  | 'improve_hook'
  | 'expand'
  | 'shorten'
  | 'rewrite_selection'
  | 'improve_storytelling'
  | 'improve_retention'
  | 'change_language'
  | 'change_tone'
  | 'fix_repetition'
  | 'continue_ending';

export type ScriptDashboardFilter = 'all' | 'saved' | 'recent' | 'history';

export interface ScriptInputs {
  topic: string;
  category: ScriptCategory;
  durationMinutes: number;
  targetCountry: string;
  audienceAge: string;
  language: string;
  storyFormat: string;
  writingStyle: string;
  additionalInstructions: string;
}

export interface ScriptVersion {
  id: string;
  label: string;
  content: string;
  createdAt: number;
}

export interface QualityCriterionScore {
  name: string;
  score: number; // 0 - 10
  feedback: string;
}

export interface QualityReport {
  overallScore: number; // 0 - 100
  summary: string;
  needsRevision: boolean;
  criteria: QualityCriterionScore[];
  evaluatedAt: number;
}

export interface ScenePromptItem {
  sceneNumber: number;
  originalScriptLine: string;
  visualDescription: string;
  imagePrompt: string;
  videoPrompt: string;
  cameraMovement: string;
  sceneDuration: string;
  visualStyle: string;
}

export interface YouTubeSeoData {
  titleIdeas: string[];
  strongestTitles: string[];
  recommendedTitle: string;
  description: string;
  hashtags: string[];
  tags: string[];
  firstTwoSecondHook: string;
  thumbnailConcept: string;
  generatedAt: number;
}

export interface ScriptProject {
  id: string;
  title: string;
  inputs: ScriptInputs;
  content: string;
  originalContent: string;
  saved: boolean;
  createdAt: number;
  updatedAt: number;
  versions: ScriptVersion[];
  qualityReport?: QualityReport;
  scenes?: ScenePromptItem[];
  seoData?: YouTubeSeoData;
}

export interface ScriptPreset {
  id: string;
  label: string;
  description: string;
  inputs: Partial<ScriptInputs>;
}
