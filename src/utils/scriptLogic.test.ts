import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeParagraphDiff,
  countWords,
  createDefaultScriptInputs,
  createScriptProject,
  estimateNarrationSeconds,
  filterScriptProjects,
  formatNarrationDuration,
  formatScriptExportMarkdown,
  getTargetWordRange,
  recordScriptRevision,
  validateScriptInputs,
} from './scriptLogic';

test('word count, target word range (20 min => 2400-3000), and narration duration math', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  hello   youtube  world '), 3);

  const range20 = getTargetWordRange(20);
  assert.equal(range20.min, 2400);
  assert.equal(range20.max, 3000);
  assert.ok(range20.target >= 2400 && range20.target <= 3000);

  const secs = estimateNarrationSeconds(Array(135).fill('word').join(' '));
  assert.equal(secs, 60);
  assert.equal(formatNarrationDuration(secs), '1m 00s');
  assert.equal(formatNarrationDuration(0), '0m 00s');
});

test('input validation rejects missing topic or invalid duration', () => {
  const inputs = createDefaultScriptInputs();
  assert.equal(validateScriptInputs(inputs).valid, false);

  inputs.topic = 'Hi';
  assert.equal(validateScriptInputs(inputs).valid, false);

  inputs.topic = 'What If Gravity Reversed for 10 Seconds?';
  assert.equal(validateScriptInputs(inputs).valid, true);

  inputs.durationMinutes = 0;
  assert.equal(validateScriptInputs(inputs).valid, false);
});

test('project creation, filtering (saved/history/search), revisions, diffing, and markdown export', () => {
  const inputs = {
    ...createDefaultScriptInputs(),
    topic: 'Fall of Rome Documentary',
    category: 'historical' as const,
  };
  let proj = createScriptProject(inputs, 'Paragraph one.\n\nParagraph two.', undefined, 1000);
  assert.equal(proj.versions.length, 1);
  assert.equal(proj.originalContent, 'Paragraph one.\n\nParagraph two.');

  proj = recordScriptRevision(proj, 'Paragraph one revised.\n\nParagraph two.\n\nParagraph three.', 'Improved Hook', 2000);
  assert.equal(proj.versions.length, 2);
  assert.equal(proj.originalContent, 'Paragraph one.\n\nParagraph two.');

  const diff = computeParagraphDiff(proj.originalContent, proj.content);
  assert.equal(diff.some((d) => d.type === 'removed' && d.text === 'Paragraph one.'), true);
  assert.equal(diff.some((d) => d.type === 'added' && d.text === 'Paragraph three.'), true);
  assert.equal(diff.some((d) => d.type === 'same' && d.text === 'Paragraph two.'), true);

  const savedProj = { ...proj, saved: true };
  const unsavedProj = createScriptProject({ ...inputs, topic: 'Other Topic' }, 'Draft', undefined, 3000);
  assert.equal(filterScriptProjects([savedProj, unsavedProj], 'saved', '').length, 1);
  assert.equal(filterScriptProjects([savedProj, unsavedProj], 'all', 'rome').length, 1);

  const md = formatScriptExportMarkdown(savedProj);
  assert.ok(md.includes('# Fall of Rome Documentary'));
  assert.ok(md.includes('Paragraph one revised.'));
});
