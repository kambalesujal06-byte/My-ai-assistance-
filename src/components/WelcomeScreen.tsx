import React from 'react';
import { Code2, FileText, Globe, Sparkles } from 'lucide-react';

interface StarterPrompt {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  webSearch?: boolean;
  icon: 'artifact' | 'search' | 'doc' | 'code';
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'starter-artifact',
    title: 'Build an interactive habit tracker',
    subtitle: 'Creates a live HTML artifact you can preview',
    prompt:
      'Create a clean, interactive daily habit tracker widget as an HTML artifact with add/toggle/delete support.',
    icon: 'artifact',
  },
  {
    id: 'starter-search',
    title: 'Search recent AI & web trends',
    subtitle: 'Uses live web search with cited sources',
    prompt:
      'What are the biggest web platform and browser feature updates released recently? Cite your sources.',
    webSearch: true,
    icon: 'search',
  },
  {
    id: 'starter-doc',
    title: 'Draft a concise product brief',
    subtitle: 'Generates a structured Markdown document',
    prompt:
      'Write a crisp one-page product brief for a mobile expense-splitting app as a Markdown document artifact.',
    icon: 'doc',
  },
  {
    id: 'starter-code',
    title: 'Write a TypeScript retry utility',
    subtitle: 'Clean production code with exponential backoff',
    prompt:
      'Write a clean TypeScript exponential backoff retry helper with jitter and cancellation support.',
    icon: 'code',
  },
];

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string, enableWebSearch?: boolean) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt }) => {
  const renderIcon = (kind: StarterPrompt['icon']) => {
    switch (kind) {
      case 'artifact':
        return <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />;
      case 'search':
        return <Globe className="w-4 h-4 text-teal-700 dark:text-teal-400" />;
      case 'doc':
        return <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400" />;
      case 'code':
        return <Code2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />;
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
      <div className="w-full max-w-2xl space-y-8">
        <div className="text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-700/10 dark:bg-teal-500/15 border border-teal-700/20 dark:border-teal-500/25 text-teal-700 dark:text-teal-400 flex items-center justify-center mx-auto">
            <Sparkles className="w-5 h-5" />
          </div>
          <h1
            className="text-2xl sm:text-4xl font-medium tracking-tight text-zinc-900 dark:text-zinc-50 text-balance"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            What would you like to work on?
          </h1>
          <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto leading-relaxed">
            Ask a question, attach PDFs, images, or code files, search the web, or generate live interactive artifacts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STARTER_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.prompt, item.webSearch)}
              className="text-left p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-[#1C1D22] transition-colors cursor-pointer flex items-start gap-3 min-h-[72px]"
            >
              <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                {renderIcon(item.icon)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
                  {item.title}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {item.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
