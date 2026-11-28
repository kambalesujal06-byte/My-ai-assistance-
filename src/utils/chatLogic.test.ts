import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyUploadFile,
  createConversation,
  deleteConversationById,
  deleteMessageFromConversation,
  deriveTitleFromPrompt,
  editUserMessageAndTruncate,
  filterAndSortConversations,
  parseMessageContentAndArtifacts,
  prepareRegenerateFromAssistantMessage,
  renameConversation,
  toggleArchiveConversation,
  togglePinConversation,
} from './chatLogic';

test('conversation rename, pin, archive, and delete workflows', () => {
  const c1 = createConversation('First Chat', 'gemini-4-hydrogen', 1000);
  const c2 = createConversation('Second Chat', 'gemini-4-hydrogen', 2000);
  let list = [c1, c2];

  // Rename
  list = renameConversation(list, c1.id, 'Renamed Alpha');
  assert.equal(list.find((c) => c.id === c1.id)?.title, 'Renamed Alpha');

  // Empty rename is ignored
  list = renameConversation(list, c1.id, '   ');
  assert.equal(list.find((c) => c.id === c1.id)?.title, 'Renamed Alpha');

  // Pin moves c1 ahead of newer c2
  list = togglePinConversation(list, c1.id);
  const sortedActive = filterAndSortConversations(list, '', false);
  assert.equal(sortedActive[0].id, c1.id);
  assert.equal(sortedActive[0].pinned, true);

  // Archive hides from active list and unpins
  list = toggleArchiveConversation(list, c1.id);
  assert.equal(filterAndSortConversations(list, '', false).length, 1);
  const archived = filterAndSortConversations(list, '', true);
  assert.equal(archived.length, 1);
  assert.equal(archived[0].pinned, false);

  // Delete removes completely
  list = deleteConversationById(list, c1.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, c2.id);
});

test('search filters across titles, message content, and attachment names', () => {
  const c1 = createConversation('Architecture Notes', 'gemini-4-hydrogen', 1000);
  c1.messages.push({
    id: 'm1',
    role: 'user',
    content: 'Please summarize the quarterly financial report.',
    createdAt: 1001,
  });

  const c2 = createConversation('Design Review', 'gemini-4-hydrogen', 2000);
  c2.messages.push({
    id: 'm2',
    role: 'user',
    content: 'Check this document.',
    createdAt: 2001,
    attachments: [
      {
        id: 'att1',
        name: 'roadmap_2026.pdf',
        mimeType: 'application/pdf',
        size: 1200,
        kind: 'pdf',
        data: 'abc',
      },
    ],
  });

  assert.equal(filterAndSortConversations([c1, c2], 'quarterly', false).length, 1);
  assert.equal(filterAndSortConversations([c1, c2], 'roadmap_2026', false)[0].id, c2.id);
  assert.equal(filterAndSortConversations([c1, c2], 'nonexistent', false).length, 0);
});

test('editing user message truncates trailing messages and deleting single message works', () => {
  const conv = createConversation('Edit Test', 'gemini-4-hydrogen', 1000);
  conv.messages = [
    { id: 'u1', role: 'user', content: 'Hello', createdAt: 1001 },
    { id: 'a1', role: 'assistant', content: 'Hi there!', createdAt: 1002 },
    { id: 'u2', role: 'user', content: 'Explain gravity', createdAt: 1003 },
    { id: 'a2', role: 'assistant', content: 'Gravity is...', createdAt: 1004 },
  ];

  // Delete single message
  const afterDelete = deleteMessageFromConversation(conv, 'a1', 1500);
  assert.equal(afterDelete.messages.length, 3);
  assert.equal(afterDelete.messages.some((m) => m.id === 'a1'), false);

  // Edit u1 truncates everything after u1
  const afterEdit = editUserMessageAndTruncate(conv, 'u1', 'Updated prompt', 2000);
  assert.equal(afterEdit.messages.length, 1);
  assert.equal(afterEdit.messages[0].content, 'Updated prompt');
  assert.equal(afterEdit.messages[0].editedAt, 2000);

  // Regenerate from a2 removes a2 and keeps u1, a1, u2
  const afterRegen = prepareRegenerateFromAssistantMessage(conv, 'a2', 3000);
  assert.equal(afterRegen.messages.length, 3);
  assert.equal(afterRegen.messages[2].id, 'u2');
});

test('artifact parser extracts explicit artifact tags and substantive code blocks', () => {
  const explicitMd = `Sure, here is a card:\n\n<artifact id="card1" type="html" title="Profile Card">\n<div>Hello</div>\n</artifact>\n\nLet me know if you want changes.`;
  const parsedExplicit = parseMessageContentAndArtifacts(explicitMd, 'msg_1');
  assert.equal(parsedExplicit.artifacts.length, 1);
  assert.equal(parsedExplicit.artifacts[0].title, 'Profile Card');
  assert.equal(parsedExplicit.artifacts[0].type, 'html');
  assert.equal(parsedExplicit.artifacts[0].content, '<div>Hello</div>');

  const streamingUnclosed = `Drafting now:\n\n<artifact id="draft" type="svg" title="Logo Mark">\n<svg viewBox="0 0 10 10">`;
  const parsedStream = parseMessageContentAndArtifacts(streamingUnclosed, 'msg_2');
  assert.equal(parsedStream.artifacts.length, 1);
  assert.equal(parsedStream.artifacts[0].type, 'svg');

  const longCode = [
    '```typescript',
    ...Array.from({ length: 14 }, (_, i) => `const line${i} = ${i};`),
    '```',
  ].join('\n');
  const parsedCode = parseMessageContentAndArtifacts(longCode, 'msg_3');
  assert.equal(parsedCode.artifacts.length, 1);
  assert.equal(parsedCode.artifacts[0].type, 'code');
  assert.equal(parsedCode.artifacts[0].language, 'typescript');
});

test('file upload classification validates images, PDFs, text files, and rejects invalid/oversized', () => {
  assert.deepEqual(classifyUploadFile('photo.png', 'image/png', 1024), {
    valid: true,
    kind: 'image',
  });
  assert.deepEqual(classifyUploadFile('spec.pdf', 'application/pdf', 2048), {
    valid: true,
    kind: 'pdf',
  });
  assert.deepEqual(classifyUploadFile('notes.md', '', 500), {
    valid: true,
    kind: 'text',
  });
  assert.equal(classifyUploadFile('empty.txt', 'text/plain', 0).valid, false);
  assert.equal(classifyUploadFile('huge.pdf', 'application/pdf', 15 * 1024 * 1024).valid, false);
  assert.equal(classifyUploadFile('malware.exe', 'application/x-msdownload', 500).valid, false);
  assert.equal(deriveTitleFromPrompt('   Build a **React** dashboard   '), 'Build a React dashboard');
});
