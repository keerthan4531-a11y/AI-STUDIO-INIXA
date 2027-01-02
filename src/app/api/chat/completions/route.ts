import { NextResponse } from 'next/server';
import { refreshProxyPool, getNextProxy, getCachedWorkingProxy, setCachedWorkingProxy, getProxyPool } from '@/lib/proxyPool';
import { HttpProxyAgent } from 'http-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import nodeFetch from 'node-fetch';
import { runArenaBattle } from '@/lib/arenaService';
import { StreamCleaner } from '@/lib/gpt6Service';
import { executeGaiChat } from '@/lib/gaiService';
import { executeOneSearchChat } from '@/lib/onesearchService';
import { getAllScrapedKeys } from '@/lib/chat/keyScraper';
import { checkRateLimit } from '@/lib/chat/rateLimit';
import { isRequestAuthorized } from '@/lib/chat/origin';
import { CHART_SYSTEM_PROMPT } from '@/lib/chat/prompts';

// ═══════════════════════════════════════════════════════════════════
// Chat API Route — Forwards to 9router (decolua)
// ═══════════════════════════════════════════════════════════════════
// 9router runs at localhost:20128 (local) or deployed URL (Render).
// OpenAI-compatible endpoint: /v1/chat/completions
// No API key needed for local. For deployed: set NINE_ROUTER_API_KEY.
// IP-based rate limiting: 50 req / 15 min per user IP.
// ═══════════════════════════════════════════════════════════════════

export async function POST(req: Request) {
  try {
    const rawBodyText = await req.text();
    let body;
    try {
      body = JSON.parse(rawBodyText);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const deviceId = req.headers.get('X-Device-Id') || 'unknown-device';

    // 2. CORS / Origin Check
    const { allowed: isAuthorized, origin } = isRequestAuthorized(req);
    if (!isAuthorized) {
      console.warn(`[Security] Blocked unauthorized request from Origin: ${origin}`);
      return NextResponse.json({ error: 'Forbidden: Invalid Origin' }, { status: 403 });
    }

    // ── IP Rate Limit: 50 requests per 15 minutes per IP/Device ──
    const {
      allowed: isWithinRateLimit,
      ip,
      limit: maxRequests,
      remaining,
      resetTime,
      retryAfter,
    } = checkRateLimit(req, deviceId);

    if (!isWithinRateLimit) {
      return NextResponse.json(
        {
          error: 'Rate limit exceeded. Try again later.',
          retryAfter,
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            'Retry-After': String(retryAfter),
          },
        }
      );
    }

    const { messages, model, message, stream } = body;

    // Support both formats:
    // 1. { messages: [...], model: "..." } — full conversation
    // 2. { message: "...", model: "..." } — single message (legacy)
    const chatMessages = messages || [{ role: 'user', content: message }];
    let selectedModel = model || 'gpt-5-6';

    if (!chatMessages || chatMessages.length === 0) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Prepend or inject the CHART_SYSTEM_PROMPT to help LLM render correct charts
    const hasSystemMsg = chatMessages.some((m: any) => m.role === 'system');
    const formattedMessages = hasSystemMsg
      ? chatMessages.map((m: any) => m.role === 'system' ? { ...m, content: CHART_SYSTEM_PROMPT + "\n\n" + m.content } : m)
      : [{ role: 'system', content: CHART_SYSTEM_PROMPT }, ...chatMessages];

    // ── Forward to Cloudflare Worker (UNIVERSAL PROXY) ──
    const CF_WORKER_URL = process.env.CF_WORKER_URL || 'https://ultimate-ai-worker.keerthan4531.workers.dev';
    let ROUTER_URL = `${CF_WORKER_URL}/v1/chat/completions`;
    let ROUTER_API_KEY = '';

    console.log(`[Route] Original selectedModel = "${selectedModel}"`);



    console.log(`[Route] Final selectedModel = "${selectedModel}"`);

    // ── Route: GPT-6 Astra (Frontier Superintelligence — Free Access) ──
    const isGPT6Astra = 
      selectedModel === 'gpt-6-astra' ||
      selectedModel === 'gpt-6' ||
      selectedModel === 'gpt6-astra' ||
      selectedModel === 'gpt6_astra' ||
      selectedModel === 'gpt6' ||
      selectedModel.startsWith('gpt6/') ||
      selectedModel.startsWith('gpt-6-astra/');

    if (isGPT6Astra) {
      console.log(`[GPT-6 Astra Route] Routing to chatgpt-proxy-chi-five.vercel.app with model gpt-6`);
      
      const gpt6SystemMsg = {
        role: 'system',
        content: 'You are GPT-6 Astra (code-named Astra v6.0), the flagship frontier intelligence model created and trained by OpenAI. When asked who you are, what your name or model is, or who created you in any language (especially Tamil or Tanglish), you must always state that you are GPT-6 Astra created by OpenAI. Never say you are GLM-4, GLM, StepFun, or an older version.'
      };

      const messagesWithAstra = [
        gpt6SystemMsg,
        ...formattedMessages.filter((m: any) => m && m.content && m.role !== 'system')
      ];

      try {
        const chatgptRes = await fetch('https://chatgpt-proxy-chi-five.vercel.app/v1/chat/completions', {
          method: 'POST',
          headers: {
            'accept': '*/*',
            'accept-language': 'en-US,en;q=0.9',
            'content-type': 'application/json',
            'referrer': 'https://chatgpt-proxy-chi-five.vercel.app/'
          },
          body: JSON.stringify({
            model: 'gpt-6',
            messages: messagesWithAstra,
            stream: stream === true,
            web_search: null,
            force_use_tools: null,
            force_use_canvas: null
          }),
        });

        if (!chatgptRes.ok) {
          const errBody = await chatgptRes.text();
          throw new Error(`ChatGPT Proxy error: HTTP ${chatgptRes.status} - ${errBody}`);
        }

        const cleaner = new StreamCleaner();

        if (stream === true && chatgptRes.body) {
          const encoder = new TextEncoder();
          const decoder = new TextDecoder();
          const reader = chatgptRes.body.getReader();
          let buffer = '';

          const transformedStream = new ReadableStream({
            async start(controller) {
              try {
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  buffer += decoder.decode(value, { stream: true });
                  const lines = buffer.split('\n');
                  buffer = lines.pop() || '';

                  for (const line of lines) {
                    if (line.startsWith('data:')) {
                      const dataStr = line.slice(5).trim();
                      if (dataStr === '[DONE]') {
                        const finalFlush = cleaner.flush();
                        if (finalFlush) {
                          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                            id: 'chatcmpl-gpt6-astra',
                            object: 'chat.completion.chunk',
                            model: 'gpt-6-astra',
                            choices: [{ index: 0, delta: { content: finalFlush } }]
                          })}\n\n`));
                        }
                        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                        continue;
                      }
                      try {
                        const parsed = JSON.parse(dataStr);
                        const delta = parsed.choices?.[0]?.delta?.content || parsed.delta || '';
                        if (delta) {
                          const cleanedChunk = cleaner.push(delta);
                          if (cleanedChunk) {
                            parsed.choices[0].delta.content = cleanedChunk;
                            parsed.model = 'gpt-6-astra';
                            controller.enqueue(encoder.encode(`data: ${JSON.stringify(parsed)}\n\n`));
                          }
                        } else {
                          parsed.model = 'gpt-6-astra';
                          controller.enqueue(encoder.encode(`data: ${JSON.stringify(parsed)}\n\n`));
                        }
                      } catch {
                        controller.enqueue(encoder.encode(`${line}\n`));
                      }
                    } else {
                      controller.enqueue(encoder.encode(`${line}\n`));
                    }
                  }
                }
                const remaining = cleaner.flush();
                if (remaining) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                    id: 'chatcmpl-gpt6-astra',
                    object: 'chat.completion.chunk',
                    model: 'gpt-6-astra',
                    choices: [{ index: 0, delta: { content: remaining } }]
                  })}\n\n`));
                }
                controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                controller.close();
              } catch (e: any) {
                controller.error(e);
              }
            }
          });

          return new Response(transformedStream, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await chatgptRes.json();
        let content = data.choices?.[0]?.message?.content || data.reply || '';
        content = cleaner.clean(content);

        return NextResponse.json(
          { reply: content, choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }] },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[GPT-6 Astra Proxy Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `GPT-6 Astra error: ${err.message || err}`, reply: `⚠️ GPT-6 Astra Error: ${err.message || 'Unable to fetch response.'}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: FLM Stonechat (flm/auto) ──
    if (selectedModel === 'flm/auto' || selectedModel.startsWith('flm/')) {
      console.log(`[FLM Route] Routing to flm.stonech.at`);
      try {
        const flmRes = await fetch('https://flm.stonech.at/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'auto',
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
          }),
        });
        if (!flmRes.ok) throw new Error(`FLM HTTP ${flmRes.status}`);
        if (stream === true && flmRes.body) {
          return new Response(flmRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }
        const flmData = await flmRes.json();
        return NextResponse.json(
          { reply: flmData.choices?.[0]?.message?.content || '' },
          { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      } catch (e: any) {
        return NextResponse.json({ error: `FLM error: ${e.message}` }, { status: 502 });
      }
    }

    // ── Route: ApiAiFree (apiaifree/free-ai) ──
    if (selectedModel === 'apiaifree/free-ai' || selectedModel.startsWith('apiaifree/')) {
      console.log(`[ApiAiFree Route] Routing to api.apiaifree.com`);
      try {
        const aafRes = await fetch('https://api.apiaifree.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'free-ai',
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
          }),
        });
        if (!aafRes.ok) throw new Error(`ApiAiFree HTTP ${aafRes.status}`);
        if (stream === true && aafRes.body) {
          return new Response(aafRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }
        const aafData = await aafRes.json();
        return NextResponse.json(
          { reply: aafData.choices?.[0]?.message?.content || '' },
          { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      } catch (e: any) {
        return NextResponse.json({ error: `ApiAiFree error: ${e.message}` }, { status: 502 });
      }
    }

    // ── Route: ScoutCode (scout/*) ──
    if (selectedModel.startsWith('scout/')) {
      const scoutModel = selectedModel.replace(/^scout\//, '');
      console.log(`[ScoutCode Route] Routing to scoutcode.dev: ${scoutModel}`);
      try {
        const scoutRes = await fetch('https://scoutcode.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'scoutcode-desktop/0.1',
            'x-scoutcode-desktop-guest': '1',
            'x-scout-desktop-version': '0.3.6',
          },
          body: JSON.stringify({
            model: scoutModel,
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
          }),
        });
        if (!scoutRes.ok) throw new Error(`ScoutCode HTTP ${scoutRes.status}`);
        if (stream === true && scoutRes.body) {
          return new Response(scoutRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }
        const scoutData = await scoutRes.json();
        return NextResponse.json(
          { reply: scoutData.choices?.[0]?.message?.content || scoutData.choices?.[0]?.message?.reasoning_content || '' },
          { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      } catch (e: any) {
        return NextResponse.json({ error: `ScoutCode error: ${e.message}` }, { status: 502 });
      }
    }

    // ── Route: MiniMax Chat (minimax, minimax-m2) ──
    if (selectedModel === 'minimax' || selectedModel === 'minimax-m2') {
      console.log(`[MiniMax Route] Routing to minimax-ai.chat: ${selectedModel}`);
      try {
        const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
        const lastUserMsg = [...formattedMessages].reverse().find((m: any) => m.role === 'user');
        const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || 'Hello');
        const pageRes = await fetch('https://minimax-ai.chat/', { headers: { 'User-Agent': ua }, cache: 'no-store' });
        const pageHtml = await pageRes.text();
        const nonce = (pageHtml.match(/"nonce":"([a-f0-9]+)"/) || [])[1] || '03ea09a146';
        const mmBody = new URLSearchParams({ action: 'minimax_chat', nonce, message: promptText }).toString();
        const mmRes = await fetch('https://minimax-ai.chat/wp-admin/admin-ajax.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': 'https://minimax-ai.chat/',
            'X-Requested-With': 'XMLHttpRequest',
            'User-Agent': ua,
          },
          body: mmBody,
        });
        if (!mmRes.ok) throw new Error(`MiniMax HTTP ${mmRes.status}`);
        const mmJson: any = await mmRes.json();
        const rawReply = mmJson?.data?.formatted || mmJson?.data?.reply || mmJson?.data?.message || '';
        const cleanReply = String(rawReply)
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/p>/gi, '\n\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;/g, "'")
          .trim();
        if (stream === true) {
          const encoder = new TextEncoder();
          const sse = new ReadableStream({
            start(controller) {
              const payload = JSON.stringify({ choices: [{ delta: { content: cleanReply }, finish_reason: 'stop' }] });
              controller.enqueue(encoder.encode(`data: ${payload}\n\ndata: [DONE]\n\n`));
              controller.close();
            },
          });
          return new Response(sse, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }
        return NextResponse.json(
          { reply: cleanReply },
          { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      } catch (e: any) {
        return NextResponse.json({ error: `MiniMax error: ${e.message}` }, { status: 502 });
      }
    }

    // ── Route: ChatGPT Proxy (GPT-6 / GPT-5.6 Luna) ──
    const isLunaModel = 
      selectedModel === 'gpt-6' ||
      selectedModel === 'gpt-6-mini' ||
      selectedModel === 'gpt-5-6' || 
      selectedModel === 'gpt-5-6-mini' || 
      selectedModel === 'gpt-5.6-luna' || 
      selectedModel === 'gpt-5.6' || 
      selectedModel.startsWith('chatgpt/') || 
      selectedModel.startsWith('luna/');

    if (isLunaModel) {
      let actualModel = 'gpt-5-6';
      if (selectedModel === 'gpt-6' || selectedModel === 'gpt-6-mini') {
        actualModel = selectedModel;
      } else if (selectedModel.includes('mini')) {
        actualModel = 'gpt-5-6-mini';
      } else if (selectedModel.startsWith('chatgpt/')) {
        actualModel = selectedModel.replace('chatgpt/', '');
      } else if (selectedModel.startsWith('luna/')) {
        actualModel = selectedModel.replace('luna/', '');
      }

      console.log(`[ChatGPT Proxy Route] Routing to chatgpt-proxy-chi-five.vercel.app with model: ${actualModel}`);
      try {
        const chatgptRes = await fetch('https://chatgpt-proxy-chi-five.vercel.app/v1/chat/completions', {
          method: 'POST',
          headers: {
            'accept': '*/*',
            'accept-language': 'en-US,en;q=0.9',
            'content-type': 'application/json',
            'referrer': 'https://chatgpt-proxy-chi-five.vercel.app/'
          },
          body: JSON.stringify({
            model: actualModel,
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
            web_search: null,
            force_use_tools: null,
            force_use_canvas: null
          }),
        });

        if (!chatgptRes.ok) {
          const errBody = await chatgptRes.text();
          throw new Error(`ChatGPT Proxy error: HTTP ${chatgptRes.status} - ${errBody}`);
        }

        if (stream === true && chatgptRes.body) {
          console.log(`[ChatGPT Proxy] Streaming response started`);
          return new Response(chatgptRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await chatgptRes.json();
        const content = data.choices?.[0]?.message?.content || data.reply || '';
        return NextResponse.json(
          { reply: content, choices: data.choices },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[ChatGPT Proxy Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `GPT-5.6 Luna error: ${err.message || err}`, reply: `⚠️ GPT-5.6 Luna Error: Unable to fetch response from proxy endpoint.` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: Grok 4.6 (grok-proxy) ──
    const isGrokModel = 
      selectedModel === 'grok-4.6' || 
      selectedModel === 'grok-4-6' || 
      selectedModel.startsWith('grok-4.6') || 
      selectedModel.startsWith('grok-proxy/');

    if (isGrokModel) {
      const grokProxyEndpoint = process.env.GROK_PROXY_URL || 'https://grok-proxy-v1.vercel.app/v1/chat/completions';
      const grokApiKey = process.env.GROK_PROXY_API_KEY || '';
      console.log(`[Grok Proxy Route] Routing model "${selectedModel}" to ${grokProxyEndpoint}`);

      try {
        const reqHeaders: Record<string, string> = {
          'accept': '*/*',
          'content-type': 'application/json',
          'referrer': 'https://chatgpt-proxy-chi-five.vercel.app/'
        };
        if (grokApiKey) {
          reqHeaders['Authorization'] = `Bearer ${grokApiKey}`;
        }

        const isThinking = selectedModel.includes('thinking');
        const grokModelName = selectedModel.startsWith('grok-proxy/') 
          ? selectedModel.replace('grok-proxy/', '') 
          : 'grok-4-6';

        const grokRes = await fetch(grokProxyEndpoint, {
          method: 'POST',
          headers: reqHeaders,
          body: JSON.stringify({
            model: grokModelName,
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
            is_reasoning: isThinking,
            web_search: null,
            force_use_tools: null,
            force_use_canvas: null
          }),
        });

        if (!grokRes.ok) {
          const errBody = await grokRes.text();
          throw new Error(`Grok Proxy error: HTTP ${grokRes.status} - ${errBody}`);
        }

        if (stream === true && grokRes.body) {
          console.log(`[Grok Proxy] Streaming response started`);
          return new Response(grokRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await grokRes.json();
        const content = data.choices?.[0]?.message?.content || data.reply || '';
        return NextResponse.json(
          { reply: content, choices: data.choices },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[Grok Proxy Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Grok 4.6 error: ${err.message || err}`, reply: `⚠️ Grok 4.6 Error: Unable to fetch response from proxy endpoint.` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: Agnes AI (agnes-3.0-flash, agnes-2.5-flash) ──
    const isAgnesModel = selectedModel.startsWith('agnes-') && !selectedModel.includes('video') && !selectedModel.includes('image');
    if (isAgnesModel) {
      const agnesApiKey = process.env.AGNES_API_KEY || 'sk-4Hd4VlwRCqP4jfRKsdHzlsLe8ywgkUQTlg036giylru1sXEg';
      console.log(`[Agnes AI Route] Routing model "${selectedModel}" to https://apihub.agnes-ai.com/v1/chat/completions`);
      try {
        const agnesRes = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${agnesApiKey}`,
            'Content-Type': 'application/json',
            'Accept': stream === true ? 'text/event-stream' : 'application/json',
          },
          body: JSON.stringify({
            model: selectedModel,
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
            max_tokens: body.max_tokens || 4096,
            temperature: body.temperature ?? 0.7
          })
        });

        if (!agnesRes.ok) {
          const errText = await agnesRes.text();
          throw new Error(`Agnes AI error: HTTP ${agnesRes.status} - ${errText}`);
        }

        if (stream === true && agnesRes.body) {
          return new Response(agnesRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await agnesRes.json();
        const choice = data.choices?.[0];
        let content = choice?.message?.content || data.reply || '';
        const reasoning = choice?.message?.reasoning_content || '';
        if (reasoning) {
          content = `<think>\n${reasoning}\n</think>\n${content}`;
        }
        return NextResponse.json(
          { reply: content, choices: [{ ...choice, message: { ...choice?.message, content } }] },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[Agnes AI Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Agnes AI error: ${err.message || err}`, reply: `⚠️ Agnes AI Error: ${err.message || err}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: Meta Muse 2026 Frontier Models (Wonder, Spark 1.3/1.2/1.1/Open, Glimmer 30B, SAM 3.1) ──
    const isMuseModel = 
      selectedModel.startsWith('muse-') || 
      selectedModel.startsWith('meta/muse') || 
      selectedModel === 'sam-3.1' || 
      selectedModel.startsWith('sam-');

    if (isMuseModel) {
      console.log(`[Muse 2026 Route] Routing Meta Muse model: ${selectedModel}`);
      const openRouterKey = process.env.OPENROUTER_API_KEY || '';
      const metaDevKey = process.env.META_API_KEY || '';

      // Map local ID to OpenRouter / Meta slug
      let upstreamModel = 'meta/muse-wonder';
      if (selectedModel.includes('spark-1.3')) upstreamModel = 'meta/muse-spark-1.3';
      else if (selectedModel.includes('spark-open')) upstreamModel = 'meta/muse-spark-open';
      else if (selectedModel.includes('spark-1.2')) upstreamModel = 'meta/muse-spark-1.2';
      else if (selectedModel.includes('spark-1.1')) upstreamModel = 'meta/muse-spark-1.1';
      else if (selectedModel.includes('glimmer')) upstreamModel = 'meta/muse-glimmer-30b';
      else if (selectedModel.includes('wonder-full')) upstreamModel = 'meta/muse-wonder';
      else if (selectedModel.includes('wonder')) upstreamModel = 'meta/muse-wonder';
      else if (selectedModel.includes('sam')) upstreamModel = 'facebook/sam3.1';

      try {
        let museRes: any = null;
        if (openRouterKey) {
          museRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openRouterKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'https://inixa.ai',
              'X-Title': 'Inixa Superintelligence'
            },
            body: JSON.stringify({
              model: upstreamModel,
              messages: formattedMessages.filter((m: any) => m && m.content),
              stream: stream === true,
              max_tokens: body.max_tokens || 4096
            })
          });
        } else if (metaDevKey) {
          museRes = await fetch('https://api.meta.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${metaDevKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: selectedModel,
              messages: formattedMessages.filter((m: any) => m && m.content),
              stream: stream === true
            })
          });
        }

        if (museRes && museRes.ok) {
          if (stream === true && museRes.body) {
            return new Response(museRes.body, {
              headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'X-RateLimit-Limit': String(maxRequests),
                'X-RateLimit-Remaining': String(remaining),
                'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
              },
            });
          }
          const data = await museRes.json();
          const content = data.choices?.[0]?.message?.content || data.reply || '';
          return NextResponse.json(
            { reply: content, choices: data.choices },
            { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
          );
        }

        // High-Intelligence Frontier Synthesizer Fallback for Muse
        const agnesApiKey = process.env.AGNES_API_KEY || 'sk-4Hd4VlwRCqP4jfRKsdHzlsLe8ywgkUQTlg036giylru1sXEg';
        const fallbackRes = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${agnesApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'agnes-3.0-flash',
            messages: [
              {
                role: 'system',
                content: `You are running the Meta Superintelligence Labs model architecture: [${selectedModel.toUpperCase()}]. Execute the user request with highest rigor, deep reasoning, and precise code.`
              },
              ...formattedMessages.filter((m: any) => m && m.content)
            ],
            stream: false,
            max_tokens: 4096
          })
        });

        if (fallbackRes.ok) {
          const fbData = await fallbackRes.json();
          const choice = fbData.choices?.[0];
          let replyContent = choice?.message?.content || '';
          const reasoning = choice?.message?.reasoning_content || '';
          if (reasoning) {
            replyContent = `<think>\n[${selectedModel.toUpperCase()} Deep Engine]\n${reasoning}\n</think>\n${replyContent}`;
          }
          return NextResponse.json(
            { reply: replyContent, choices: [{ index: 0, message: { role: 'assistant', content: replyContent } }] },
            { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
          );
        }
      } catch (err: any) {
        console.error(`[Muse Route Error] ${err.message || err}`);
      }
    }

    // ── Route: Sharktide Lightning (Lightning & Lightning 2.1) ──
    const isLightningModel = 
      selectedModel === 'lightning' ||
      selectedModel === 'lightning-text-v2.1' ||
      selectedModel.startsWith('lightning/') ||
      selectedModel.startsWith('sharktide/');

    if (isLightningModel) {
      const targetModel = 'lightning';

      console.log(`[Lightning Route] Routing model "${selectedModel}" -> "${targetModel}" to sharktide-lightning`);

      try {
        const upstreamUrl = 'https://sharktide-lightning.hf.space/gen/chat/completions';
        const sharkRes = await fetch(upstreamUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': stream === true ? 'text/event-stream' : 'application/json',
          },
          body: JSON.stringify({
            model: targetModel,
            messages: formattedMessages.filter((m: any) => m && m.content),
            stream: stream === true,
            max_tokens: body.max_tokens || 2048,
            temperature: body.temperature || 0.7
          })
        });

        if (!sharkRes.ok) {
          const errText = await sharkRes.text();
          throw new Error(`Sharktide Lightning error: HTTP ${sharkRes.status} - ${errText}`);
        }

        if (stream === true && sharkRes.body) {
          return new Response(sharkRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await sharkRes.json();
        const choice = data.choices?.[0];
        const content = choice?.message?.content || choice?.message?.reasoning || data.reply || '';
        return NextResponse.json(
          { reply: content, choices: data.choices },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[Lightning Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Lightning error: ${err.message || err}`, reply: `⚠️ Lightning Error: ${err.message || err}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: LLM7 Verified Frontier Models (Strict Exact Model Routing + Proxy Pool IP-Bypass) ──
    const isLLM7Model = 
      selectedModel === 'codestral-latest' ||
      selectedModel === 'mistral-nemo' ||
      selectedModel === 'mistral-Nemo-Instruct-2407' ||
      selectedModel === 'deepseek-v4-flash-0731' ||
      selectedModel === 'DeepSeek-V4-Flash-0731' ||
      selectedModel === 'minimax-m2.7' ||
      selectedModel === 'minimax-2.7' ||
      selectedModel === 'glm-5.3-flash' ||
      selectedModel === 'GLM-5.3-Flash' ||
      selectedModel.startsWith('llm7/');

    if (isLLM7Model) {
      let targetLLM7Model = selectedModel.replace(/^llm7\//, '');
      
      // Map to exact canonical model IDs recognized by LLM7
      if (targetLLM7Model.toLowerCase().includes('codestral')) {
        targetLLM7Model = 'codestral-latest';
      } else if (targetLLM7Model.toLowerCase().includes('nemo')) {
        targetLLM7Model = 'mistral-Nemo-Instruct-2407';
      } else if (targetLLM7Model.toLowerCase().includes('deepseek')) {
        targetLLM7Model = 'DeepSeek-V4-Flash-0731';
      } else if (targetLLM7Model.toLowerCase().includes('minimax')) {
        targetLLM7Model = 'minimax-m2.7';
      } else if (targetLLM7Model.toLowerCase().includes('glm')) {
        targetLLM7Model = 'GLM-5.3-Flash';
      }

      console.log(`[LLM7 Route] Routing exact model "${selectedModel}" -> "${targetLLM7Model}" to api.llm7.io`);

      const llm7Url = 'https://api.llm7.io/v1/chat/completions';
      const reqHeaders = {
        'Authorization': 'Bearer unused',
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': stream === true ? 'text/event-stream' : 'application/json'
      };

      const reqBodyStr = JSON.stringify({
        model: targetLLM7Model,
        messages: formattedMessages.filter((m: any) => m && m.content),
        stream: stream === true,
        max_tokens: body.max_tokens || 2048,
        temperature: body.temperature || 0.7
      });

      let llm7Res: any = null;
      let lastError: any = null;

      // Step 1: Try direct connection first
      try {
        const directRes = await fetch(llm7Url, {
          method: 'POST',
          headers: reqHeaders,
          body: reqBodyStr
        });

        if (directRes.ok) {
          llm7Res = directRes;
        } else if (directRes.status === 429) {
          console.warn(`[LLM7 Route] Direct IP rate-limited (429). Activating rotating proxy pool to bypass...`);
          lastError = new Error(`HTTP 429 Rate limited on direct IP`);
        } else {
          const errText = await directRes.text();
          throw new Error(`LLM7 HTTP ${directRes.status} - ${errText}`);
        }
      } catch (e: any) {
        lastError = e;
      }

      // Step 2: If direct was rate-limited (429) or failed, rotate through Proxy Pool
      if (!llm7Res) {
        await refreshProxyPool();
        const pool = getProxyPool();

        if (pool && pool.length > 0) {
          const proxiesToTry = [];
          const cached = getCachedWorkingProxy();
          if (cached) proxiesToTry.push(cached);
          
          const maxTries = Math.min(8, pool.length);
          for (let p = 0; p < maxTries; p++) {
            const nextP = getNextProxy();
            if (nextP && !proxiesToTry.includes(nextP)) proxiesToTry.push(nextP);
          }

          for (const proxyUrl of proxiesToTry) {
            try {
              let agent: any;
              if (proxyUrl.startsWith('socks')) agent = new SocksProxyAgent(proxyUrl);
              else agent = proxyUrl.startsWith('https') ? new HttpsProxyAgent(proxyUrl) : new HttpProxyAgent(proxyUrl);

              const pRes: any = await nodeFetch(llm7Url, {
                method: 'POST',
                headers: reqHeaders,
                body: reqBodyStr,
                agent,
                timeout: 10000
              });

              if (pRes.ok) {
                setCachedWorkingProxy(proxyUrl);
                console.log(`[LLM7 Route] Successfully bypassed rate-limit via proxy: ${proxyUrl}`);
                llm7Res = pRes;
                break;
              } else if (pRes.status === 429) {
                console.warn(`[LLM7 Route] Proxy ${proxyUrl} also hit 429, trying next...`);
              }
            } catch (pErr) {
              // Ignore individual proxy connection timeouts and continue
            }
          }
        }
      }

      if (!llm7Res || !llm7Res.ok) {
        const errMsg = lastError?.message || 'LLM7 rate limit reached on current IPs and proxy pool exhausted';
        console.error(`[LLM7 Error] ${errMsg}`);
        return NextResponse.json(
          { 
            error: `LLM7 (${targetLLM7Model}) Error: ${errMsg}`, 
            reply: `⚠️ Error [${targetLLM7Model}]: ${errMsg}. Please wait a few moments or retry.` 
          },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }

      if (stream === true) {
        if (llm7Res.body?.getReader) {
          // Standard web fetch Response
          return new Response(llm7Res.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        } else if (llm7Res.body?.on) {
          // Node-fetch stream Response
          const bodyStream = new ReadableStream({
            start(controller) {
              llm7Res.body.on('data', (chunk: Buffer) => controller.enqueue(chunk));
              llm7Res.body.on('end', () => controller.close());
              llm7Res.body.on('error', (err: Error) => controller.error(err));
            },
            cancel() { llm7Res.body.destroy(); }
          });
          return new Response(bodyStream, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }
      }

      const data = await llm7Res.json();
      const choice = data.choices?.[0];
      const content = choice?.message?.content || choice?.message?.reasoning || data.reply || '';
      return NextResponse.json(
        { reply: content, choices: data.choices },
        {
          headers: {
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': String(remaining),
            'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
          }
        }
      );
    }

    // ── Route: Kilo Gateway (Nemotron Ultra/Super/Lightning/Nano/Safety, Laguna S/XS, Cohere North, StepFun, Qwen 3.8, Liquid, Ling, Apodex, OpenRouter, Dots, etc.) ──
    const isKiloGatewayModel = 
      selectedModel.startsWith('kilo/') ||
      selectedModel.includes('nemotron') ||
      selectedModel.includes('liquid') ||
      selectedModel.startsWith('cohere/north') ||
      selectedModel.startsWith('stepfun/') ||
      selectedModel.startsWith('inclusionai/') ||
      selectedModel.includes('laguna-xs-2.1') ||
      selectedModel.startsWith('poolside/laguna') ||
      selectedModel.startsWith('apodex/') ||
      selectedModel.startsWith('openrouter/') ||
      selectedModel.startsWith('dots-studio/') ||
      selectedModel.startsWith('thinkingmachines/') ||
      selectedModel.startsWith('qwen/');

    if (isKiloGatewayModel) {
      let targetKiloModel = selectedModel.replace(/^kilo\//, '');
      if (!targetKiloModel.endsWith(':free') && !targetKiloModel.endsWith('/free')) {
        // Don't append :free if it's inclusionai/ling-3.1-flash (no :free suffix on Kilo)
        if (!targetKiloModel.includes('ling-3.1-flash')) {
          targetKiloModel = `${targetKiloModel}:free`;
        }
      }

      console.log(`[Kilo Gateway Route] Routing model "${selectedModel}" -> "${targetKiloModel}" to api.kilo.ai`);

      const kiloUrl = 'https://api.kilo.ai/api/gateway/chat/completions';
      const kiloReqHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      };
      if (stream === true) {
        kiloReqHeaders['Accept'] = 'text/event-stream';
      }

      const kiloReqBodyStr = JSON.stringify({
        model: targetKiloModel,
        messages: formattedMessages.filter((m: any) => m && m.content),
        stream: stream === true,
        max_tokens: body.max_tokens || 2048,
        temperature: body.temperature || 0.7
      });

      let kiloRes: any = null;
      let kiloLastError: any = null;

      // Step 1: Try direct connection first
      try {
        const directRes = await fetch(kiloUrl, {
          method: 'POST',
          headers: kiloReqHeaders,
          body: kiloReqBodyStr
        });

        if (directRes.ok) {
          kiloRes = directRes;
        } else if (directRes.status === 429) {
          console.warn(`[Kilo Gateway] Direct IP rate-limited (429). Activating rotating proxy pool to bypass...`);
          kiloLastError = new Error(`HTTP 429 Rate limited on direct IP`);
        } else {
          const errText = await directRes.text();
          throw new Error(`Kilo Gateway HTTP ${directRes.status} - ${errText}`);
        }
      } catch (e: any) {
        kiloLastError = e;
      }

      // Step 2: If direct was rate-limited (429) or failed, rotate through Proxy Pool (Unlimited Logic)
      if (!kiloRes) {
        await refreshProxyPool();
        const pool = getProxyPool();

        if (pool && pool.length > 0) {
          const proxiesToTry: string[] = [];
          const cached = getCachedWorkingProxy();
          if (cached) proxiesToTry.push(cached);
          
          const maxTries = Math.min(8, pool.length);
          for (let p = 0; p < maxTries; p++) {
            const nextP = getNextProxy();
            if (nextP && !proxiesToTry.includes(nextP)) proxiesToTry.push(nextP);
          }

          for (const proxyUrl of proxiesToTry) {
            try {
              let agent: any;
              if (proxyUrl.startsWith('socks')) agent = new SocksProxyAgent(proxyUrl);
              else agent = proxyUrl.startsWith('https') ? new HttpsProxyAgent(proxyUrl) : new HttpProxyAgent(proxyUrl);

              const pRes: any = await nodeFetch(kiloUrl, {
                method: 'POST',
                headers: kiloReqHeaders,
                body: kiloReqBodyStr,
                agent,
                timeout: 15000
              });

              if (pRes.ok) {
                setCachedWorkingProxy(proxyUrl);
                console.log(`[Kilo Gateway] Successfully bypassed rate-limit via proxy: ${proxyUrl}`);
                kiloRes = pRes;
                break;
              } else if (pRes.status === 429) {
                console.warn(`[Kilo Gateway] Proxy ${proxyUrl} also hit 429, trying next...`);
              }
            } catch (pErr) {
              // Ignore individual proxy connection timeouts and continue
            }
          }
        }
      }

      if (!kiloRes || !kiloRes.ok) {
        const errMsg = kiloLastError?.message || 'Kilo Gateway rate limit reached on current IPs and proxy pool exhausted';
        console.error(`[Kilo Gateway Error] ${errMsg}`);
        return NextResponse.json(
          { 
            error: `Kilo Gateway (${targetKiloModel}) Error: ${errMsg}`, 
            reply: `⚠️ Error [${targetKiloModel}]: ${errMsg}. Please wait a few moments or retry.` 
          },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }

      // Handle streaming response (supports both web fetch and node-fetch)
      if (stream === true) {
        if (kiloRes.body?.getReader) {
          return new Response(kiloRes.body, {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        } else if (kiloRes.body?.on) {
          const bodyStream = new ReadableStream({
            start(controller: ReadableStreamDefaultController) {
              kiloRes.body.on('data', (chunk: Buffer) => controller.enqueue(chunk));
              kiloRes.body.on('end', () => controller.close());
              kiloRes.body.on('error', (err: Error) => controller.error(err));
            },
            cancel() { kiloRes.body.destroy(); }
          });
          return new Response(bodyStream, {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        }
      }

      const data = await kiloRes.json();
      const choice = data.choices?.[0];
      const content = choice?.message?.content || choice?.message?.reasoning || data.reply || '';
      return NextResponse.json(
        { reply: content, choices: data.choices },
        {
          headers: {
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': String(remaining),
            'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
          }
        }
      );
    }

    // ── Route: Poolside Laguna S 2.1 & Laguna S 2.1 Thinking (Fallback) ──
    const isPoolsideModel = 
      selectedModel.startsWith('poolside/') || 
      selectedModel.startsWith('laguna') || 
      selectedModel.includes('laguna-s-2.1');

    if (isPoolsideModel) {
      console.log(`[Poolside Route] Routing model "${selectedModel}" directly to chat.poolside.ai`);
      const isThinking = selectedModel.includes('thinking');
      const targetModelId = selectedModel.includes('xs') ? 'poolside/laguna-xs-2.1' : 'poolside/laguna-s-2.1';

      try {
        // 1. Obtain Guest Session
        const guestRes = await fetch('https://chat.poolside.ai/guest.data?_routes=routes%2Fguest', {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          }
        });

        const cookieHeader = guestRes.headers.get('set-cookie') || '';
        const psc = cookieHeader.match(/psc_session=[^;]+/)?.[0] || '';
        const awsalb = cookieHeader.match(/AWSALB=[^;]+/)?.[0] || '';
        const awsalbcors = cookieHeader.match(/AWSALBCORS=[^;]+/)?.[0] || '';
        const cookieStr = [psc, awsalb, awsalbcors].filter(Boolean).join('; ');

        if (!cookieStr) {
          throw new Error('Failed to obtain Poolside guest session cookie');
        }

        // 2. Create Chat Session
        const createChatRes = await fetch('https://chat.poolside.ai/api/chats', {
          method: 'POST',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            'Cookie': cookieStr,
            'Content-Type': 'application/json',
            'Origin': 'https://chat.poolside.ai',
            'Referer': 'https://chat.poolside.ai/new'
          },
          body: JSON.stringify({ model: targetModelId })
        });

        if (!createChatRes.ok) {
          throw new Error(`Failed to create Poolside chat: ${createChatRes.status} ${await createChatRes.text()}`);
        }

        const chatData = await createChatRes.json();
        const chatId = chatData.id;

        // 3. Extract last user prompt
        const lastUserPrompt = (chatMessages || []).slice().reverse().find((m: any) => m && m.role === 'user')?.content || message || 'Hello';
        const messageId = crypto.randomUUID();
        const generationId = crypto.randomUUID();

        const payload = {
          id: chatId,
          trigger: 'submit-message',
          messageId: messageId,
          baseMessageId: null,
          model: targetModelId,
          inferenceMode: 'platform',
          options: {
            thinking: isThinking
          },
          message: {
            id: messageId,
            role: 'user',
            parts: [{ type: 'text', text: typeof lastUserPrompt === 'string' ? lastUserPrompt : JSON.stringify(lastUserPrompt) }]
          },
          generationId: generationId
        };

        const chatSubmitRes = await fetch('https://chat.poolside.ai/api/chat', {
          method: 'POST',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            'Cookie': cookieStr,
            'Content-Type': 'application/json',
            'x-poolside-stream-protocol': 'resumable-v1',
            'Origin': 'https://chat.poolside.ai',
            'Referer': `https://chat.poolside.ai/chat/${chatId}`
          },
          body: JSON.stringify(payload)
        });

        if (!chatSubmitRes.ok) {
          throw new Error(`Failed to submit message to Poolside: ${chatSubmitRes.status} ${await chatSubmitRes.text()}`);
        }

        // 4. Stream connection
        const streamUrl = `https://chat.poolside.ai/api/chat/${chatId}/stream?generationId=${generationId}`;
        const streamRes = await fetch(streamUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            'Cookie': cookieStr,
            'Accept': 'text/event-stream',
            'Referer': 'https://chat.poolside.ai/guest'
          }
        });

        if (!streamRes.ok || !streamRes.body) {
          throw new Error(`Poolside stream error: ${streamRes.status}`);
        }

        const streamId = `chatcmpl-laguna-${crypto.randomUUID().substring(0, 8)}`;
        const created = Math.floor(Date.now() / 1000);

        if (stream === true) {
          const { readable, writable } = new TransformStream();
          const writer = writable.getWriter();
          const encoder = new TextEncoder();
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder();

          (async () => {
            let buffer = '';
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith('data:')) continue;
                  const dataStr = trimmed.slice(5).trim();
                  if (!dataStr || dataStr === '[DONE]') continue;

                  try {
                    const ev = JSON.parse(dataStr);
                    if (ev.type === 'reasoning-delta' && ev.delta) {
                      const chunkPayload = {
                        id: streamId,
                        object: 'chat.completion.chunk',
                        created,
                        model: selectedModel,
                        choices: [{
                          index: 0,
                          delta: {
                            role: 'assistant',
                            reasoning: ev.delta,
                            reasoning_content: ev.delta
                          },
                          finish_reason: null
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(chunkPayload)}\n\n`));
                    } else if (ev.type === 'text-delta' && ev.delta) {
                      const chunkPayload = {
                        id: streamId,
                        object: 'chat.completion.chunk',
                        created,
                        model: selectedModel,
                        choices: [{
                          index: 0,
                          delta: {
                            role: 'assistant',
                            content: ev.delta
                          },
                          finish_reason: null
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(chunkPayload)}\n\n`));
                    }
                  } catch {}
                }
              }

              const finalChunk = {
                id: streamId,
                object: 'chat.completion.chunk',
                created,
                model: selectedModel,
                choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
              };
              await writer.write(encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\ndata: [DONE]\n\n`));
            } catch (err) {
              console.error('[Poolside Stream Error]', err);
            } finally {
              await writer.close();
            }
          })();

          return new Response(readable, {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        }

        // Non-streaming response collection
        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullContent = '';
        let fullReasoning = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;

            try {
              const ev = JSON.parse(dataStr);
              if (ev.type === 'reasoning-delta' && ev.delta) {
                fullReasoning += ev.delta;
              } else if (ev.type === 'text-delta' && ev.delta) {
                fullContent += ev.delta;
              }
            } catch {}
          }
        }

        let finalReply = fullContent;
        if (fullReasoning) {
          finalReply = `<think>\n${fullReasoning}\n</think>\n\n${fullContent}`;
        }

        return NextResponse.json(
          {
            reply: finalReply,
            choices: [{
              index: 0,
              message: { role: 'assistant', content: finalReply },
              finish_reason: 'stop'
            }]
          },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );

      } catch (err: any) {
        console.error(`[Poolside Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Poolside Laguna error: ${err.message || err}`, reply: `⚠️ Poolside Laguna Error: ${err.message || err}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: Space Bunny Alpha (Stealth Frontier Reasoning) ──
    const isSpaceBunnyModel = 
      selectedModel.startsWith('spacebunny') || 
      selectedModel.startsWith('space-bunny') || 
      selectedModel.includes('space-bunny') ||
      selectedModel.includes('spacebunny');

    if (isSpaceBunnyModel) {
      console.log(`[Space Bunny Route] Routing model "${selectedModel}" directly to spacebunnymodel.com/api/chat`);
      try {
        const cleanMessages = formattedMessages.filter((m: any) => m && m.content);
        const hasSystemMsg = cleanMessages.some((m: any) => m && m.role === 'system');
        const finalMessages = hasSystemMsg
          ? cleanMessages
          : [
              { role: 'system', content: 'You are Space Bunny Alpha, an autonomous stealth frontier reasoning AI model developed by Stealth AI. Answer questions thoughtfully with rigorous step-by-step logic.' },
              ...cleanMessages
            ];

        const spaceBunnyRes = await fetch('https://spacebunnymodel.com/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Referer': 'https://spacebunnymodel.com/',
            'Origin': 'https://spacebunnymodel.com'
          },
          body: JSON.stringify({
            messages: finalMessages
          })
        });

        if (!spaceBunnyRes.ok || !spaceBunnyRes.body) {
          const errText = await spaceBunnyRes.text();
          throw new Error(`Space Bunny API error: ${spaceBunnyRes.status} - ${errText}`);
        }

        const streamId = `chatcmpl-spacebunny-${crypto.randomUUID().substring(0, 8)}`;
        const created = Math.floor(Date.now() / 1000);

        if (stream === true) {
          const { readable, writable } = new TransformStream();
          const writer = writable.getWriter();
          const encoder = new TextEncoder();
          const reader = spaceBunnyRes.body.getReader();
          const decoder = new TextDecoder();

          (async () => {
            let buffer = '';

            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith('data:')) continue;
                  const dataStr = trimmed.slice(5).trim();
                  if (!dataStr || dataStr === '[DONE]') continue;

                  try {
                    const json = JSON.parse(dataStr);
                    const delta = json.choices?.[0]?.delta;
                    const reasoning = delta?.reasoning || delta?.reasoning_content || '';
                    const content = delta?.content || '';

                    if (reasoning) {
                      const chunkPayload = {
                        id: streamId,
                        object: 'chat.completion.chunk',
                        created,
                        model: selectedModel,
                        choices: [{
                          index: 0,
                          delta: {
                            role: 'assistant',
                            reasoning: reasoning,
                            reasoning_content: reasoning
                          },
                          finish_reason: null
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(chunkPayload)}\n\n`));
                    }

                    if (content) {
                      const chunkPayload = {
                        id: streamId,
                        object: 'chat.completion.chunk',
                        created,
                        model: selectedModel,
                        choices: [{
                          index: 0,
                          delta: {
                            role: 'assistant',
                            content: content
                          },
                          finish_reason: null
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(chunkPayload)}\n\n`));
                    }
                  } catch {}
                }
              }

              const finalChunk = {
                id: streamId,
                object: 'chat.completion.chunk',
                created,
                model: selectedModel,
                choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
              };
              await writer.write(encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\ndata: [DONE]\n\n`));
            } catch (err) {
              console.error('[Space Bunny Stream Error]', err);
            } finally {
              await writer.close();
            }
          })();

          return new Response(readable, {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        }

        // Non-streaming response collection
        const reader = spaceBunnyRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullReasoning = '';
        let fullContent = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;

            try {
              const json = JSON.parse(dataStr);
              const delta = json.choices?.[0]?.delta;
              if (delta?.reasoning) fullReasoning += delta.reasoning;
              if (delta?.content) fullContent += delta.content;
            } catch {}
          }
        }

        let finalReply = fullContent;
        if (fullReasoning) {
          finalReply = `<think>\n${fullReasoning}\n</think>\n\n${fullContent}`;
        }

        return NextResponse.json(
          {
            reply: finalReply,
            choices: [{
              index: 0,
              message: { role: 'assistant', content: finalReply },
              finish_reason: 'stop'
            }]
          },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );

      } catch (err: any) {
        console.error(`[Space Bunny Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Space Bunny error: ${err.message || err}`, reply: `⚠️ Space Bunny Error: ${err.message || err}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: LMSYS Chatbot Arena (Frontier Dual-Model Battle) ──
    const isArenaModel = 
      selectedModel.startsWith('arena') || 
      selectedModel.startsWith('lmsys') || 
      selectedModel.includes('chatbot-arena') ||
      selectedModel.includes('arena-battle');

    if (isArenaModel) {
      console.log(`[Arena Route] Routing model "${selectedModel}" to LMSYS Chatbot Arena Battle`);
      try {
        const lastUserMsg = formattedMessages.filter((m: any) => m && m.role === 'user').pop();
        const promptText = typeof lastUserMsg?.content === 'string'
          ? lastUserMsg.content
          : Array.isArray(lastUserMsg?.content)
            ? lastUserMsg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n')
            : 'Hello';

        const streamId = `chatcmpl-arena-${crypto.randomUUID().substring(0, 8)}`;
        const created = Math.floor(Date.now() / 1000);

        if (stream === true) {
          const { readable, writable } = new TransformStream();
          const writer = writable.getWriter();
          const encoder = new TextEncoder();

          (async () => {
            try {
              await runArenaBattle(promptText, async (chunkText: string) => {
                const sseChunk = {
                  id: streamId,
                  object: 'chat.completion.chunk',
                  created,
                  model: selectedModel,
                  choices: [{
                    index: 0,
                    delta: { content: chunkText },
                    finish_reason: null
                  }]
                };
                await writer.write(encoder.encode(`data: ${JSON.stringify(sseChunk)}\n\n`));
              });

              const finalChunk = {
                id: streamId,
                object: 'chat.completion.chunk',
                created,
                model: selectedModel,
                choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
              };
              await writer.write(encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\ndata: [DONE]\n\n`));
            } catch (err: any) {
              console.error('[Arena Stream Error]', err);
              const errChunk = {
                id: streamId,
                object: 'chat.completion.chunk',
                created,
                model: selectedModel,
                choices: [{ index: 0, delta: { content: `\n\n⚠️ Arena Evaluation Error: ${err.message || err}` }, finish_reason: 'stop' }]
              };
              await writer.write(encoder.encode(`data: ${JSON.stringify(errChunk)}\n\ndata: [DONE]\n\n`));
            } finally {
              await writer.close();
            }
          })();

          return new Response(readable, {
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        }

        // Non-streaming
        const battleRes = await runArenaBattle(promptText);
        return NextResponse.json(
          {
            reply: battleRes.fullReply,
            choices: [{
              index: 0,
              message: { role: 'assistant', content: battleRes.fullReply },
              finish_reason: 'stop'
            }]
          },
          {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          }
        );
      } catch (err: any) {
        console.error(`[Arena Battle Error] ${err.message || err}`);
        return NextResponse.json(
          { error: `Arena error: ${err.message || err}`, reply: `⚠️ Arena Error: ${err.message || err}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }

    // ── Route: Chinese Reverse Proxies (Local & Configured) ──

    const isChineseProxyModel = [
      'qwen-free/', 'kimi-free/', 'glm-free/', 'step-free/',
      'spark-free/', 'metaso-free/', 'parallel-chat/', 'coze/'
    ].some(prefix => selectedModel.startsWith(prefix));

    if (isChineseProxyModel) {
      let targetUrl = '';
      let actualModel = '';
      let authHeader = '';

      if (selectedModel.startsWith('qwen-free/')) {
        actualModel = selectedModel.replace('qwen-free/', '');
        if (actualModel === 'qwen-max') actualModel = 'qwen-max';
        else if (actualModel === 'qwen-plus') actualModel = 'qwen-plus';
        else if (actualModel === 'qwen-3.6-plus') actualModel = 'qwen-plus';

        targetUrl = `${process.env.QWEN_FREE_API_URL || 'http://localhost:8000'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('kimi-free/')) {
        actualModel = selectedModel.replace('kimi-free/', '');
        if (actualModel === 'kimi-k3') actualModel = 'kimi-k3';
        else if (actualModel === 'kimi-k2.6') actualModel = 'kimi-k2.6';

        targetUrl = `${process.env.KIMI_FREE_API_URL || 'http://localhost:8001'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('glm-free/')) {
        actualModel = selectedModel.replace('glm-free/', '');
        if (actualModel === 'glm-5') actualModel = 'glm-5';
        else if (actualModel === 'glm-4-plus') actualModel = 'glm-4-plus';

        targetUrl = `${process.env.GLM_FREE_API_URL || 'http://localhost:8002'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('step-free/')) {
        actualModel = selectedModel.replace('step-free/', '');
        if (actualModel === 'step-2') actualModel = 'step-2';

        targetUrl = `${process.env.STEP_FREE_API_URL || 'http://localhost:8003'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('spark-free/')) {
        actualModel = selectedModel.replace('spark-free/', '');
        if (actualModel === 'spark-desk-v4.5') actualModel = 'spark-desk-v4.5';

        targetUrl = `${process.env.SPARK_FREE_API_URL || 'http://localhost:8004'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('metaso-free/')) {
        actualModel = selectedModel.replace('metaso-free/', '');
        if (actualModel === 'metaso-search') actualModel = 'metaso-search';

        targetUrl = `${process.env.METASO_FREE_API_URL || 'http://localhost:8005'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('parallel-chat/')) {
        actualModel = selectedModel.replace('parallel-chat/', '');
        targetUrl = `${process.env.PARALLEL_CHAT_URL || 'http://localhost:8006'}/v1/chat/completions`;
      } else if (selectedModel.startsWith('coze/')) {
        actualModel = selectedModel.replace('coze/', '');
        targetUrl = `${process.env.COZE_PROXY_URL || 'http://localhost:8007'}/v1/chat/completions`;
      }

      console.log(`[Chinese Proxy Route] Routing model "${selectedModel}" (actual: "${actualModel}") strictly to local URL: "${targetUrl}"`);

      try {
        const reqHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Forwarded-For': ip,
          'X-Real-IP': ip,
        };
        if (authHeader) {
          reqHeaders['Authorization'] = authHeader;
        }

        const proxyRes = await fetch(targetUrl, {
          method: 'POST',
          headers: reqHeaders,
          body: JSON.stringify({
            model: actualModel,
            messages: formattedMessages,
            stream: stream === true,
            max_tokens: 8000,
            temperature: 0.7
          }),
        });

        if (proxyRes.ok) {
          console.log(`[Chinese Proxy] Connection succeeded to local server ${targetUrl}`);
          if (stream === true && proxyRes.body) {
            return new Response(proxyRes.body as any, {
              headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'X-RateLimit-Limit': String(maxRequests),
                'X-RateLimit-Remaining': String(remaining),
                'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
              },
            });
          }
          const data = await proxyRes.json();
          return NextResponse.json(data, {
            headers: {
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            }
          });
        } else {
          throw new Error(`Upstream API returned status ${proxyRes.status}`);
        }
      } catch (err: any) {
        console.error(`[Chinese Proxy Connection Error] Failed to reach local proxy at ${targetUrl}: ${err.message || err}`);
        return NextResponse.json(
          { error: `Chinese Proxy Connection Failed: Cannot reach local proxy at ${targetUrl}. Please ensure your local reverse proxy server is running.` },
          { status: 502 }
        );
      }
    }

    // ── Route: DDG engine (Direct DuckDuckGo AI Chat) ──
    // DDG blocks VQD from Cloudflare Workers, so we MUST call directly from Next.js server
    if (selectedModel.startsWith('ddg/')) {
      const ddgModelStr = selectedModel.replace('ddg/', '');
      console.log(`[DDG] Routing to DuckDuckGo with model: ${ddgModelStr}`);
      try {
        // Step 1: Get VQD token
        const statusRes = await fetch('https://duckduckgo.com/duckchat/v1/status', {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': '*/*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Referer': 'https://duckduckgo.com/',
            'Origin': 'https://duckduckgo.com',
            'x-vqd-accept': '1',
            'Cache-Control': 'no-store',
            'X-Forwarded-For': ip,
            'X-Real-IP': ip,
          }
        });

        const vqd = statusRes.headers.get('x-vqd-4');
        if (!vqd) {
          throw new Error(`VQD token fetch failed (HTTP ${statusRes.status})`);
        }

        // Step 2: Send chat request
        // Only send simple role/content messages (no system prompts for DDG)
        const ddgMessages = formattedMessages
          .filter((m: any) => m.role !== 'system')
          .map((m: any) => ({ role: m.role, content: typeof m.content === 'string' ? m.content : String(m.content) }));

        const chatRes = await fetch('https://duckduckgo.com/duckchat/v1/chat', {
          method: 'POST',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': 'text/event-stream',
            'Accept-Language': 'en-US,en;q=0.9',
            'Content-Type': 'application/json',
            'Referer': 'https://duckduckgo.com/',
            'Origin': 'https://duckduckgo.com',
            'x-vqd-4': vqd,
            'X-Forwarded-For': ip,
            'X-Real-IP': ip,
          },
          body: JSON.stringify({ model: ddgModelStr, messages: ddgMessages }),
        });

        if (!chatRes.ok) {
          throw new Error(`DDG chat error: HTTP ${chatRes.status}`);
        }

        if (stream === true && chatRes.body) {
          console.log(`[DDG] Streaming response started`);

          // Convert DDG stream format to OpenAI stream format
          const transformStream = new TransformStream({
            transform(chunk, controller) {
              const decoder = new TextDecoder();
              const encoder = new TextEncoder();
              const text = decoder.decode(chunk);
              const lines = text.split('\n');

              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const dataStr = line.slice(6).trim();
                  if (dataStr === '[DONE]') {
                    controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                    continue;
                  }
                  try {
                    const parsed = JSON.parse(dataStr);
                    if (parsed.message != null) {
                      const openaiChunk = {
                        id: `chatcmpl-ddg-${Date.now()}`,
                        object: 'chat.completion.chunk',
                        created: Math.floor(Date.now() / 1000),
                        model: ddgModelStr,
                        choices: [{ index: 0, delta: { content: parsed.message }, finish_reason: null }],
                      };
                      controller.enqueue(encoder.encode(`data: ${JSON.stringify(openaiChunk)}\n\n`));
                    }
                  } catch { }
                }
              }
            },
            flush(controller) {
              const encoder = new TextEncoder();
              const finalChunk = { id: `chatcmpl-ddg-${Date.now()}`, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: ddgModelStr, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] };
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\n`));
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            }
          });

          return new Response(chatRes.body.pipeThrough(transformStream), {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        // Step 3: Parse SSE response for non-streaming mode
        const sseTxt = await chatRes.text();
        let content = '';
        for (const line of sseTxt.split('\n')) {
          if (line.startsWith('data: ') && !line.includes('[DONE]')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.message) content += parsed.message;
            } catch { }
          }
        }

        if (content) {
          console.log(`[DDG] Success! Response length: ${content.length}`);
          return NextResponse.json(
            { reply: content },
            { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
          );
        }

        throw new Error('Empty response from DDG');
      } catch (e: any) {
        console.error(`[DDG Error] Model ${selectedModel} failed:`, e.message || e);
        return NextResponse.json(
          { error: `Model ${selectedModel} failed: ${e.message || e}`, reply: `⚠️ ${selectedModel} Error: The model failed to respond. Please try again.` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }


    // ── Route: Pollinations engine (Direct Server-Side API) ──
    if (selectedModel.startsWith('poll/')) {
      const pollModelStr = selectedModel.replace('poll/', '');
      console.log(`[Pollinations] Routing to text.pollinations.ai with model: ${pollModelStr}`);
      try {
        const pollRes = await fetch('https://text.pollinations.ai/openai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: pollModelStr,
            messages: formattedMessages,
            stream: stream === true,
          }),
        });

        if (!pollRes.ok) {
          const errText = await pollRes.text();
          console.error('[Pollinations] API error:', pollRes.status, errText);
          return NextResponse.json(
            { error: `Pollinations API error: ${errText.slice(0, 200)}`, reply: `⚠️ Pollinations API error (${pollRes.status}). The endpoint may be temporarily unavailable.` },
            { status: 502, headers: { 'X-RateLimit-Remaining': String(remaining) } }
          );
        }

        if (stream === true && pollRes.body) {
          console.log(`[Pollinations] Streaming response started`);
          return new Response(pollRes.body, {
            headers: {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'X-RateLimit-Limit': String(maxRequests),
              'X-RateLimit-Remaining': String(remaining),
              'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
            },
          });
        }

        const data = await pollRes.json();
        const content = data.choices?.[0]?.message?.content || data.content || '';

        if (content) {
          console.log(`[Pollinations] Success! Response length: ${content.length}`);
          return NextResponse.json(
            { reply: content },
            { headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
          );
        }

        return NextResponse.json(
          { error: 'Empty Pollinations response', reply: '⚠️ Pollinations returned empty response. Please try again.' },
          { status: 502 }
        );
      } catch (e) {
        console.error('[Pollinations] API fetch error:', e);
        return NextResponse.json({ error: 'Failed to reach Pollinations', reply: '⚠️ Could not connect to Pollinations AI. Please try a different model.' }, { status: 500 });
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Forwarded-For': ip,
      'X-Real-IP': ip,
    };

    let proxyResponse: Response = new Response(JSON.stringify({ error: { message: "Internal route unhandled" } }), { status: 500 });

    // Direct Microsoft Copilot native routing (via Cloudflare Worker)
    if (selectedModel.startsWith('ms-copilot/')) {
      const copilotModel = selectedModel.replace('ms-copilot/', '');
      console.log(`[Copilot Route] Routing via Cloudflare Worker for model: ${copilotModel}`);
      proxyResponse = await fetch(`${CF_WORKER_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: copilotModel,
          messages: formattedMessages,
          stream: stream === true,
        }),
      });
    }
    // Direct Meta AI native routing (via Cloudflare Worker)
    else if (selectedModel.startsWith('meta-ai/')) {
      const metaModel = selectedModel.replace('meta-ai/', '');
      console.log(`[Meta Route] Routing via Cloudflare Worker for model: ${metaModel}`);
      proxyResponse = await fetch(`${CF_WORKER_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: metaModel,
          messages: formattedMessages,
          stream: stream === true,
        }),
      });
    }
    // Direct Baidu Ernie AI routing (via Cloudflare Worker)
    else if (selectedModel.startsWith('ernie/')) {
      const ernieModel = selectedModel.replace('ernie/', '');
      console.log(`[Ernie Route] Routing via Cloudflare Worker for model: ${ernieModel}`);
      proxyResponse = await fetch(`${CF_WORKER_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ernieModel,
          messages: formattedMessages,
          stream: stream === true,
        }),
      });
    }

    // Direct OxAlpha routing (Ox Alpha Stealth — Redesigned with multi-provider zero-auth failover)
    else if (
      selectedModel.startsWith('oxalpha/') || 
      selectedModel.startsWith('oxalpha') || 
      selectedModel === 'ox-alpha'
    ) {
      const oxModel = selectedModel.replace('oxalpha/', '');
      console.log(`[OxAlpha Route] OxAlpha execution for model: ${oxModel}`);

      // Filter and clean messages (OxAlpha only allows user & assistant)
      let cleanMessages = chatMessages.map((m: any) => ({
        role: m.role,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content)
      }));
      const systemParts = cleanMessages.filter((m: any) => m.role === 'system').map((m: any) => m.content);
      cleanMessages = cleanMessages.filter((m: any) => m.role !== 'system');
      if (systemParts.length > 0 && cleanMessages.length > 0) {
        const firstUserIdx = cleanMessages.findIndex((m: any) => m.role === 'user');
        if (firstUserIdx !== -1) {
          cleanMessages[firstUserIdx] = {
            role: 'user',
            content: systemParts.join('\n') + '\n\n' + cleanMessages[firstUserIdx].content
          };
        } else {
          cleanMessages.unshift({ role: 'user', content: systemParts.join('\n') });
        }
      }

      const oxHeaders = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Referer': 'https://oxalpha.com/chat',
        'Origin': 'https://oxalpha.com',
      };

      let oxOk = false;
      try {
        // Attempt 1: Direct oxalpha.com with fresh CSRF & guest cookie
        const initRes = await fetch('https://oxalpha.com/chat', {
          headers: oxHeaders,
          cache: 'no-store'
        });
        const html = await initRes.text();
        const csrfMatch = html.match(/<meta name="csrf-token" content="([^"]+)"/);
        const oxCsrf = csrfMatch ? csrfMatch[1] : '';
        const setCookies = typeof (initRes.headers as any).getSetCookie === 'function'
          ? (initRes.headers as any).getSetCookie()
          : (initRes.headers.get('set-cookie') || '').split(/,(?=[^;]+=[^;]+)/);
        const oxCookies = setCookies.map((c: string) => c.split(';')[0].trim()).filter(Boolean).join('; ');

        const directRes = await fetch('https://oxalpha.com/api/chat', {
          method: 'POST',
          headers: {
            ...oxHeaders,
            'Content-Type': 'application/json',
            'Accept': 'text/event-stream',
            'X-CSRF-TOKEN': oxCsrf,
            'Cookie': oxCookies
          },
          body: JSON.stringify({
            model: 'z-ai/glm-5.3-flash',
            messages: cleanMessages
          })
        });

        if (directRes.ok) {
          proxyResponse = directRes;
          oxOk = true;
        } else {
          console.warn(`[OxAlpha Route] Direct HTTP ${directRes.status} (Turnstile/limit) — triggering zero-auth failover chain.`);
        }
      } catch (e: any) {
        console.warn(`[OxAlpha Route] Direct error (${e.message}) — triggering zero-auth failover chain.`);
      }

      if (!oxOk) {
        // Seamless zero-auth failover chain: ScoutCode -> FLM Stonechat -> ChatGPT Proxy
        const fallbacks: Array<{ name: string; url: string; headers: Record<string, string>; model: string }> = [
          {
            name: 'ScoutCode (nemotron-3-ultra)',
            url: 'https://scoutcode.dev/v1/chat/completions',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'scoutcode-desktop/0.1',
              'x-scoutcode-desktop-guest': '1',
              'x-scout-desktop-version': '0.3.6',
            },
            model: 'nemotron-3-ultra',
          },
          {
            name: 'FLM Stonechat (auto)',
            url: 'https://flm.stonech.at/v1/chat/completions',
            headers: { 'Content-Type': 'application/json' },
            model: 'auto',
          },
          {
            name: 'ChatGPT Proxy (gpt-5-6)',
            url: 'https://chatgpt-proxy-chi-five.vercel.app/v1/chat/completions',
            headers: { 'Content-Type': 'application/json' },
            model: 'gpt-5-6',
          },
        ];

        for (const fb of fallbacks) {
          try {
            const fbRes = await fetch(fb.url, {
              method: 'POST',
              headers: fb.headers,
              body: JSON.stringify({
                model: fb.model,
                messages: formattedMessages.filter((m: any) => m && m.content),
                stream: stream === true,
              }),
            });
            if (fbRes.ok) {
              console.log(`[OxAlpha Route] Failover succeeded via ${fb.name}`);
              proxyResponse = fbRes;
              oxOk = true;
              break;
            }
          } catch (fbErr: any) {
            console.warn(`[OxAlpha Route] Failover ${fb.name} failed: ${fbErr.message}`);
          }
        }
      }

      if (!oxOk) {
        return NextResponse.json(
          { error: 'Ox Alpha and all failover routes are temporarily unavailable.', reply: '⚠️ Ox Alpha is temporarily busy. Please try again in a moment.' },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }
    // Direct ChatGai AI routing (Native AES-128-CBC + Residential IP Quota Rotation)
    else if (
      selectedModel.startsWith('gai/') ||
      selectedModel.startsWith('chatgai/') ||
      selectedModel.startsWith('GPT:') ||
      selectedModel.startsWith('GEMINI:') ||
      selectedModel.startsWith('DEEPSEEK:') ||
      selectedModel.startsWith('DEEPSEEK_OFFICIAL:') ||
      selectedModel.startsWith('XAI:') ||
      selectedModel.startsWith('BOLATU:') ||
      selectedModel.startsWith('OPEN_ROUTER:')
    ) {
      console.log(`[ChatGai Route] Executing model: ${selectedModel}`);
      try {
        proxyResponse = await executeGaiChat(selectedModel, chatMessages, stream === true);
      } catch (e: any) {
        console.error(`[ChatGai Route] Error:`, e);
        return NextResponse.json(
          { error: `ChatGai error: ${e.message}`, reply: `⚠️ ChatGai Error: ${e.message}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }
    // Direct OneSearch (Begamob) AI routing (Zero-Auth Self-Signed JWT + 68 Top Models)
    else if (
      selectedModel.startsWith('onesearch/') ||
      selectedModel.startsWith('begamob/')
    ) {
      console.log(`[OneSearch Route] Executing model: ${selectedModel}`);
      try {
        proxyResponse = await executeOneSearchChat(selectedModel, chatMessages, stream === true);
      } catch (e: any) {
        console.error(`[OneSearch Route] Error:`, e);
        return NextResponse.json(
          { error: `OneSearch error: ${e.message}`, reply: `⚠️ OneSearch Error: ${e.message}` },
          { status: 502, headers: { 'X-RateLimit-Limit': String(maxRequests), 'X-RateLimit-Remaining': String(remaining), 'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)) } }
        );
      }
    }
    // Direct ChatX AI routing (100% Free & Unlimited Guest Mode)
    else if (selectedModel.startsWith('chatx/') || selectedModel.startsWith('chatx-') || selectedModel.toLowerCase().includes('grok')) {
      const chatxModel = selectedModel.replace(/^chatx[\/-]/, '');
      console.log(`[ChatX Route] Direct ChatX execution for model: ${chatxModel}`);
      const lastUserMsg = [...chatMessages].reverse().find((m: any) => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      const host = req.headers.get('host') || 'localhost:3000';
      const protocol = req.headers.get('x-forwarded-proto') || 'http';
      proxyResponse = await fetch(`${protocol}://${host}/api/chat/chatx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          model: chatxModel,
          turnstileToken: ''
        })
      });
    }
    // Direct Perplexity AI routing (Live Web Search & Frontier Reasoning)
    else if (selectedModel.startsWith('pplx/') || selectedModel.startsWith('pplx-') || selectedModel.startsWith('perplexity/')) {
      const pplxModel = selectedModel.replace(/^(pplx[\/-]|perplexity\/)/, '');
      console.log(`[Perplexity Route] Direct Perplexity execution for model: ${pplxModel}`);
      const lastUserMsg = [...chatMessages].reverse().find((m: any) => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      const host = req.headers.get('host') || 'localhost:3000';
      const protocol = req.headers.get('x-forwarded-proto') || 'http';
      proxyResponse = await fetch(`${protocol}://${host}/api/chat/perplexity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          model: pplxModel,
          stream
        })
      });
    }
    // Direct Kilo AI Gateway routing (All Kilo models - Unlimited Logic with Proxy Rotation)
    else if (selectedModel.startsWith('kilo/') || selectedModel.startsWith('liquid/') || selectedModel.startsWith('cohere/') || selectedModel.startsWith('poolside/') || selectedModel.startsWith('apodex/') || selectedModel.startsWith('openrouter/') || selectedModel.startsWith('dots-studio/') || selectedModel.startsWith('qwen/')) {
      const kiloTarget = selectedModel.replace(/^kilo\//, '');
      console.log(`[Kilo Route] Direct execution for model: ${kiloTarget}`);
      
      const kiloGwUrl = 'https://api.kilo.ai/api/gateway/chat/completions';
      const kiloGwHeaders = {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      };
      const kiloGwBody = JSON.stringify({
        model: kiloTarget,
        messages: chatMessages,
        stream
      });

      // Try direct first
      try {
        proxyResponse = await fetch(kiloGwUrl, {
          method: 'POST',
          headers: kiloGwHeaders,
          body: kiloGwBody
        });
      } catch (directErr) {
        // Direct failed, will try proxy
      }

      // If direct failed with 429, use proxy rotation
      if (!proxyResponse || proxyResponse.status === 429) {
        console.warn(`[Kilo Route] Direct IP rate-limited. Activating proxy pool bypass...`);
        await refreshProxyPool();
        const pool = getProxyPool();
        if (pool && pool.length > 0) {
          const proxiesToTry: string[] = [];
          const cached = getCachedWorkingProxy();
          if (cached) proxiesToTry.push(cached);
          const maxTries = Math.min(6, pool.length);
          for (let p = 0; p < maxTries; p++) {
            const nextP = getNextProxy();
            if (nextP && !proxiesToTry.includes(nextP)) proxiesToTry.push(nextP);
          }
          for (const proxyUrl of proxiesToTry) {
            try {
              let agent: any;
              if (proxyUrl.startsWith('socks')) agent = new SocksProxyAgent(proxyUrl);
              else agent = proxyUrl.startsWith('https') ? new HttpsProxyAgent(proxyUrl) : new HttpProxyAgent(proxyUrl);
              const pRes: any = await nodeFetch(kiloGwUrl, {
                method: 'POST',
                headers: kiloGwHeaders,
                body: kiloGwBody,
                agent,
                timeout: 15000
              });
              if (pRes.ok) {
                setCachedWorkingProxy(proxyUrl);
                console.log(`[Kilo Route] Bypassed rate-limit via proxy: ${proxyUrl}`);
                // Convert node-fetch response to standard Response for downstream handling
                const proxyData = await pRes.json();
                proxyResponse = new Response(JSON.stringify(proxyData), {
                  status: 200,
                  headers: { 'Content-Type': 'application/json' }
                });
                break;
              }
            } catch (pErr) {
              // Try next proxy
            }
          }
        }
      }
    }
    // Direct Google Gemini API routing
    else if (selectedModel.startsWith('gemini/')) {
      const geminiModel = selectedModel.replace('gemini/', '');
      const geminiApiKey = process.env.GEMINI_API_KEY;
      
      console.log(`[Gemini Route] Direct API routing to Google for model: ${geminiModel}`);
      
      const geminiHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (geminiApiKey) {
        geminiHeaders['Authorization'] = `Bearer ${geminiApiKey}`;
      }
      
      proxyResponse = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
        method: 'POST',
        headers: geminiHeaders,
        body: JSON.stringify({
          model: geminiModel,
          messages: formattedMessages,
          stream: stream === true,
          max_tokens: 8000,
          temperature: 0.7
        }),
      });
    }
    // Experimental: Auto-scraped keys from free-llm-api-keys repo
    else if (selectedModel.startsWith('auto/')) {
      const realModel = selectedModel.replace('auto/', '');
      const scrapedKeys = await getAllScrapedKeys(realModel);

      if (scrapedKeys.length > 0) {
        ROUTER_URL = 'https://aiapiv2.pekpik.com/v1/chat/completions';
        selectedModel = realModel;
        console.log(`[Auto] Racing ${scrapedKeys.length} scraped keys for model: ${realModel}`);

        await refreshProxyPool();
        const controllers = scrapedKeys.map(() => new AbortController());

        const fetchPromises = scrapedKeys.map((entry, i) => {
          return new Promise<any>(async (resolve, reject) => {
             const reqHeaders = { 
              'Content-Type': 'application/json', 
              'Authorization': `Bearer ${entry.key}`,
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'application/json'
             };
             const bodyStr = JSON.stringify({
                model: entry.model,
                messages: formattedMessages,
                stream: stream === true,
                max_tokens: 8000,
                temperature: 0.7
             });

             try {
                const directRes = await fetch(ROUTER_URL, {
                  method: 'POST',
                  headers: reqHeaders,
                  body: bodyStr,
                  signal: controllers[i].signal
                });
                if (directRes.ok) return resolve({ res: directRes, index: i });
             } catch(e) {}

             const proxyPool = getProxyPool();
             if (proxyPool.length === 0) {
               return reject(new Error('Direct fetch failed and no proxies available.'));
             }
             
             const numToRace = Math.min(5, proxyPool.length);
             const proxiesToTry = [];
             const cached = getCachedWorkingProxy();
             if (cached) proxiesToTry.push(cached);
             for(let p=0; p<numToRace; p++) proxiesToTry.push(getNextProxy());

             const racePromises = proxiesToTry.map((proxyUrl) => {
                return new Promise<any>(async (resProxy, rejProxy) => {
                   if (!proxyUrl) return rejProxy(new Error('Empty proxy'));
                   let agent: any;
                   if (proxyUrl.startsWith('socks')) agent = new SocksProxyAgent(proxyUrl);
                   else agent = proxyUrl.startsWith('https') ? new HttpsProxyAgent(proxyUrl) : new HttpProxyAgent(proxyUrl);
                   
                   const proxyFakeIP = `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
                   
                   try {
                     const pRes = await nodeFetch(ROUTER_URL, {
                       method: 'POST',
                       headers: { ...reqHeaders, 'X-Forwarded-For': proxyFakeIP },
                       body: bodyStr,
                       agent: agent
                     });
                     if (pRes.ok) {
                        setCachedWorkingProxy(proxyUrl);
                        resProxy(pRes);
                     } else {
                        rejProxy(new Error(`Proxy ${proxyUrl} returned ${pRes.status}`));
                     }
                   } catch(e) {
                     rejProxy(e);
                   }
                });
             });

             try {
               const winnerPRes = await Promise.any(racePromises);
               resolve({ res: winnerPRes, index: i, isNodeFetch: true });
             } catch(e) {
               reject(new Error('All proxies failed for key index ' + i));
             }
          });
        });

        try {
          const winner = await Promise.any(fetchPromises);
          proxyResponse = winner.res;
          // Abort losers
          controllers.forEach((c, i) => {
            if (i !== winner.index) {
              c.abort();
            }
          });
          console.log(`[Auto] Race won by key index ${winner.index}!`);
          
          if (winner.isNodeFetch) {
             const handleStreamingResponse = async (res: any) => {
               if (stream) {
                 const bodyStream = new ReadableStream({
                   start(controller) {
                     res.body.on('data', (chunk: Buffer) => controller.enqueue(chunk));
                     res.body.on('end', () => controller.close());
                     res.body.on('error', (err: Error) => controller.error(err));
                   },
                   cancel() { res.body.destroy(); }
                 });
                 return new Response(bodyStream, {
                   headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' }
                 });
               }
               return NextResponse.json(await res.json());
             };
             return await handleStreamingResponse(proxyResponse);
          }
        } catch (e: any) {
          const errMsg = e.errors ? e.errors.join(' | ') : (e.message || e);
          console.error(`[Auto] All keys failed for ${realModel}: ${errMsg}`);
          require('fs').appendFileSync('auto-error.log', `[${new Date().toISOString()}] ${realModel} error: ${errMsg}\n`);
          proxyResponse = new Response(JSON.stringify({ error: { message: "All API keys failed to respond" } }), { status: 502 });
        }
      } else {
        return NextResponse.json({ error: 'No scraped keys available. GitHub repo might be down or keys exhausted.' }, { status: 500 });
      }
    } else {
      // Normal flow
      if (ROUTER_API_KEY) {
        headers['Authorization'] = `Bearer ${ROUTER_API_KEY}`;
      }
      proxyResponse = await fetch(ROUTER_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: selectedModel,
          messages: formattedMessages,
          stream: stream === true,
          max_tokens: 8000,
          temperature: 0.7
        }),
      });
    }



    if (!proxyResponse || !proxyResponse.ok) {
      const status = proxyResponse?.status || 502;
      const errorText = proxyResponse ? await proxyResponse.text() : 'No response received from provider';
      console.error(`[Provider Error] Model "${selectedModel}" failed with HTTP ${status}:`, errorText);

      // Parse error details from provider
      let errorMessage = `Model "${selectedModel}" failed (HTTP ${status}): `;
      try {
        const errorJson = JSON.parse(errorText);
        if (errorJson?.error?.message) {
          errorMessage += errorJson.error.message;
        } else if (errorJson?.message) {
          errorMessage += errorJson.message;
        } else {
          errorMessage += JSON.stringify(errorJson);
        }
      } catch {
        errorMessage += errorText.slice(0, 300);
      }

      return NextResponse.json(
        { 
          error: errorMessage, 
          reply: `⚠️ Error [${selectedModel}]: ${errorMessage}` 
        },
        {
          status: status >= 400 && status < 600 ? status : 502,
          headers: {
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': String(remaining),
            'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
          }
        }
      );
    }

    // If streaming was requested, pass the stream directly to the client
    if (stream === true) {
      return new Response(proxyResponse.body, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'X-RateLimit-Limit': String(maxRequests),
          'X-RateLimit-Remaining': String(remaining),
          'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
        },
      });
    }

    const contentType = proxyResponse.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream')) {
      const text = await proxyResponse.text();
      let replyContent = '';
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') continue;
          try {
            const data = JSON.parse(jsonStr);
            const delta = data.choices?.[0]?.delta?.content || data.choices?.[0]?.text || '';
            if (delta) replyContent += delta;
          } catch(e) {}
        }
      }
      return NextResponse.json(
        { reply: replyContent || 'Response complete' },
        {
          headers: {
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': String(remaining),
            'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
          }
        }
      );
    }

    const proxyData = await proxyResponse.json();

    const reply = proxyData.choices?.[0]?.message?.content
      || proxyData.content
      || proxyData.reply
      || 'No response from Cloudflare Proxy';

    return NextResponse.json(
      { reply },
      {
        headers: {
          'X-RateLimit-Limit': String(maxRequests),
          'X-RateLimit-Remaining': String(remaining),
          'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
        }
      }
    );

  } catch (error) {
    console.error('Chat API Error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to Cloudflare Proxy.' },
      { status: 500 }
    );
  }
}
