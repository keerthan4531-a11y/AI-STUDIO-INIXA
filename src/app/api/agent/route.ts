import { NextRequest } from 'next/server';
import { executeAgentLoop } from '@/lib/mcp/agentLoop';
import { MCP_TOOLS_REGISTRY } from '@/lib/mcp/toolsRegistry';
import { isRequestAuthorized } from '@/lib/chat/origin';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  const tools = Object.values(MCP_TOOLS_REGISTRY).map((t) => ({
    name: t.name,
    label: t.label,
    description: t.description,
    category: t.category,
    icon: t.icon,
    parameters: t.parameters,
  }));

  return new Response(
    JSON.stringify({
      service: 'Inixa Autonomous Agent MCP Server',
      status: 'online',
      version: '2.0.0',
      toolsCount: tools.length,
      capabilities: ['plan', 'self-heal', 'workspace-vfs', 'abort-steer'],
      tools,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const { allowed: isAuthorized, origin } = isRequestAuthorized(req);
    if (!isAuthorized) {
      console.warn(`[Security] Blocked unauthorized agent request from Origin: ${origin}`);
      return new Response(JSON.stringify({ error: 'Forbidden: Invalid Origin' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    let body: {
      prompt?: unknown;
      model?: unknown;
      enabledTools?: string[];
      chatHistory?: Array<{ role: string; content: string }>;
      workspaceFiles?: Record<string, string>;
      mode?: 'general' | 'workspace';
    };
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gpt-6-astra';
    const { enabledTools, chatHistory = [], workspaceFiles, mode } = body;

    if (!prompt) {
      return new Response(JSON.stringify({ error: 'Prompt is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const encoder = new TextEncoder();
    const host = req.headers.get('host') || '127.0.0.1:3000';
    const protocol = host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;
    const abortController = new AbortController();

    req.signal.addEventListener('abort', () => {
      abortController.abort();
    });

    const stream = new ReadableStream({
      async start(controller) {
        let closed = false;
        const safeClose = () => {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Already closed
            }
          }
        };

        const sendEvent = (eventType: string, data: unknown) => {
          if (closed) return;
          try {
            const sseLine = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
            controller.enqueue(encoder.encode(sseLine));
          } catch {
            closed = true;
          }
        };

        try {
          await executeAgentLoop({
            prompt,
            model,
            enabledTools,
            chatHistory: Array.isArray(chatHistory) ? chatHistory : [],
            workspaceFiles:
              workspaceFiles && typeof workspaceFiles === 'object' ? workspaceFiles : undefined,
            mode: mode === 'workspace' ? 'workspace' : workspaceFiles ? 'workspace' : 'general',
            signal: abortController.signal,
            baseUrl,
            onEvent: ({ type, payload }) => {
              sendEvent(type, payload);
            },
          });
          safeClose();
        } catch (err: unknown) {
          sendEvent('agent_error', { error: err instanceof Error ? err.message : String(err) });
          safeClose();
        }
      },
      cancel() {
        abortController.abort();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err: unknown) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal Server Error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
