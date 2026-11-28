import type { ScriptProject } from '../types/scriptwriter';
import { createSeedScriptProjects } from './scriptLogic';

const SCRIPTS_KEY = 'my_ai_scripts_v1';
const ACTIVE_SCRIPT_KEY = 'my_ai_active_script_v1';

export function loadScriptProjects(): ScriptProject[] {
  try {
    const raw = localStorage.getItem(SCRIPTS_KEY);
    if (!raw) {
      const seeded = createSeedScriptProjects();
      saveScriptProjects(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return createSeedScriptProjects();
    }
    return parsed;
  } catch {
    return createSeedScriptProjects();
  }
}

export function saveScriptProjects(projects: ScriptProject[]): void {
  try {
    localStorage.setItem(SCRIPTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore storage quota issues gracefully
  }
}

export function loadActiveScriptId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SCRIPT_KEY);
  } catch {
    return null;
  }
}

export function saveActiveScriptId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_SCRIPT_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_SCRIPT_KEY);
    }
  } catch {
    // ignore
  }
}
