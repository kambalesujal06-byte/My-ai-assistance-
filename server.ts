import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createScriptwriterRouter } from './server/scriptwriterRoutes';
import { createModelRoutes } from './server/modelRoutes';
import { modelRouter } from './server/modelRouter';
import type { UnifiedMessage } from './server/providers/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_BINARY_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const SYSTEM_INSTRUCTION = `You are My AI, a thoughtful, precise, and helpful AI assistant.

Guidelines for formatting and artifacts:
- Write clear, well-structured Markdown prose using headings, lists, and inline code where appropriate.
- When the user asks you to create a standalone deliverable — such as an interactive HTML/CSS/JS app or component, an SVG illustration or diagram, a substantial document/report/article, or a complete self-contained code file — wrap that deliverable in an <artifact> tag so it renders in the interactive Artifacts preview panel:
  <artifact id="short-kebab-id" type="html|svg|markdown|code" title="Descriptive Title">
  ...complete content...
  </artifact>
- Use type="html" for self-contained HTML+CSS+JS web widgets or pages (must be valid complete HTML ready for iframe preview).
- Use type="svg" for standalone vector graphics (<svg ...>...</svg>).
- Use type="markdown" for rich long-form documents, essays, guides, or reports.
- Use type="code" (with optional language="python|typescript|javascript|css|json|sql") for standalone code modules or scripts.
- Keep brief conversational commentary outside the <artifact> block explaining what you created.
- For short code snippets or quick inline examples (under ~10 lines), use standard Markdown fenced code blocks instead of <artifact>.
- When web search results are available, ground your facts accurately and cite key points naturally.`;

interface IncomingAttachment {
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'text';
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

function validateAndNormalizeMessages(messages: IncomingMessage[]): UnifiedMessage[] {
  const out: UnifiedMessage[] = [];
  for (const msg of messages) {
    const normalizedAttachments: UnifiedMessage['attachments'] = [];
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments.slice(0, 5)) {
        if (!att || typeof att.data !== 'string' || typeof att.name !== 'string') {
          continue;
        }
        if (typeof att.size === 'number' && att.size > MAX_ATTACHMENT_BYTES) {
          throw new Error(`Attachment "${att.name}" exceeds the 10 MB size limit.`);
        }
        if (att.kind === 'image' || att.kind === 'pdf') {
          const mime = (att.mimeType || '').toLowerCase();
          if (!ALLOWED_BINARY_MIMES.has(mime)) {
            throw new Error(`Unsupported binary attachment type: ${att.mimeType}`);
          }
          normalizedAttachments.push({
            name: att.name,
            mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime,
            size: att.size,
            kind: att.kind,
            data: att.data,
          });
        } else if (att.kind === 'text') {
          normalizedAttachments.push({
            name: att.name,
            mimeType: att.mimeType || 'text/plain',
            size: att.size,
            kind: 'text',
            data: att.data,
          });
        }
      }
    }

    out.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: typeof msg.content === 'string' ? msg.content : '',
      attachments: normalizedAttachments.length > 0 ? normalizedAttachments : undefined,
    });
  }
  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const state = modelRouter.getPublicState();
    const configuredSlots = Object.values(state.statuses).filter(
      (s) => s.credentialConfigured
    ).length;
    res.json({
      status: 'ok',
      configured: configuredSlots > 0,
      configuredSlots,
    });
  });

  app.use('/api/models', createModelRoutes());
  app.use('/api/scriptwriter', createScriptwriterRouter());

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const messages = body.messages as IncomingMessage[] | undefined;
    const legacyModel = typeof body.model === 'string' ? body.model : undefined;
    const routingMode =
      body.routingMode === 'manual' || body.routingMode === 'auto'
        ? body.routingMode
        : undefined;
    const manualSlotId =
      typeof body.manualSlotId === 'string' ? body.manualSlotId : undefined;
    const webSearch = Boolean(body.webSearch);
    const thinkingDepth =
      body.thinkingDepth === 'low' || body.thinkingDepth === 'high'
        ? body.thinkingDepth
        : 'medium';

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required and cannot be empty.' });
      return;
    }

    let normalizedMessages: UnifiedMessage[];
    try {
      normalizedMessages = validateAndNormalizeMessages(messages);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid message attachments.',
      });
      return;
    }

    // Configure SSE headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let clientClosed = false;
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      let receivedAnyText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: normalizedMessages,
        systemInstruction: SYSTEM_INSTRUCTION,
        webSearch,
        thinkingDepth,
        routingMode,
        manualSlotId,
        legacyModel,
        signal: abortController.signal,
        onProviderSelected: (meta) => {
          sendEvent({ type: 'provider', meta });
        },
        onChunk: (text) => {
          receivedAnyText = true;
          sendEvent({ type: 'chunk', text });
        },
        onGrounding: (sources, queries) => {
          sendEvent({
            type: 'grounding',
            sources,
            queries,
          });
        },
      });

      if (!clientClosed) {
        if (!receivedAnyText) {
          sendEvent({
            type: 'error',
            error: 'No response was returned by the model. Please retry.',
          });
        } else {
          sendEvent({ type: 'provider', meta: finalMeta });
          sendEvent({ type: 'done' });
        }
      }
    } catch (err) {
      if (!clientClosed) {
        sendEvent({
          type: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while generating a response.',
        });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
