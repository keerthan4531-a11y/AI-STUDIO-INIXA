import * as cheerio from 'cheerio';
import vm from 'vm';
import { MCPToolDefinition } from './types';

const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/i;

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (PRIVATE_HOST_RE.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchGitHubTreeFromHtml(
  owner: string,
  repo: string,
  subPath = '',
  branch = 'main'
): Promise<{ items: Array<{ name: string; path: string; type: string }>; branch: string; readme?: string }> {
  const cleanSub = subPath.replace(/^\/+|\/+$/g, '');
  const tryBranches = Array.from(new Set([branch, 'main', 'master']));
  let items: Array<{ name: string; path: string; type: string }> = [];
  let resolvedBranch = branch;

  for (const b of tryBranches) {
    const pageUrl = cleanSub
      ? `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree/${encodeURIComponent(b)}/${cleanSub.split('/').map(encodeURIComponent).join('/')}`
      : `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const res = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) continue;
    const html = await res.text();
    const match = html.match(/"items":(\[\{[^\]]+?\}\])/);
    if (match?.[1]) {
      try {
        const parsed = JSON.parse(match[1]) as Array<{ name?: string; path?: string; contentType?: string }>;
        items = parsed
          .filter((entry) => entry?.name && entry?.path)
          .map((entry) => ({
            name: String(entry.name),
            path: String(entry.path),
            type: entry.contentType === 'directory' ? 'dir' : 'file',
          }));
        resolvedBranch = b;
        break;
      } catch {
        // Continue
      }
    }
  }

  let readme: string | undefined;
  if (!cleanSub) {
    for (const b of [resolvedBranch, 'main', 'master']) {
      try {
        const rm = await fetch(
          `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(b)}/README.md`,
          { signal: AbortSignal.timeout(6000) }
        );
        if (rm.ok) {
          readme = (await rm.text()).slice(0, 2200);
          resolvedBranch = b;
          break;
        }
      } catch {
        // Skip
      }
    }
  }

  return { items, branch: resolvedBranch, readme };
}

async function fetchGitHubRawFile(
  owner: string,
  repo: string,
  filePath: string,
  branch = 'main'
): Promise<{ content: string; branch: string; url: string } | null> {
  const cleanPath = filePath.replace(/^\/+/, '');
  const tryBranches = Array.from(new Set([branch, 'main', 'master']));
  for (const b of tryBranches) {
    const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(b)}/${cleanPath.split('/').map(encodeURIComponent).join('/')}`;
    try {
      const res = await fetch(rawUrl, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const text = await res.text();
        return {
          content: text.length > 6000 ? `${text.slice(0, 6000)}\n... [truncated]` : text,
          branch: b,
          url: rawUrl,
        };
      }
    } catch {
      // Continue
    }
  }
  return null;
}

export const MCP_TOOLS_REGISTRY: Record<string, MCPToolDefinition> = {
  // ── 1. Web Search Tool ──────────────────────────────────────────────
  web_search: {
    name: 'web_search',
    label: 'Live Web Search',
    description: 'Searches the live web (with GitHub, Bing RSS, and Wikipedia fallbacks) for real-time information, repos, docs, or facts.',
    category: 'search',
    icon: 'Globe',
    parameters: {
      query: {
        type: 'string',
        description: 'The search query string to look up.',
        required: true,
      },
      num_results: {
        type: 'number',
        description: 'Maximum number of search results to return (default: 5).',
        required: false,
        default: 5,
      },
    },
    execute: async (args: Record<string, unknown>) => {
      try {
        let query = typeof args === 'string' ? args : String(args.query || args.search || args.q || '');
        if (!query && typeof args === 'object') {
          const firstVal = Object.values(args)[0];
          if (typeof firstVal === 'string') query = firstVal;
        }
        query = query.trim();
        if (!query) {
          return { success: false, error: 'Query parameter is required' };
        }

        const limit = Math.min(Math.max(Number(args.num_results) || 5, 1), 10);
        const results: Array<{ title: string; url: string; snippet: string }> = [];
        const encodedQuery = encodeURIComponent(query);

        // Provider 1: DuckDuckGo HTML (skip silently if blocked by anomaly CAPTCHA)
        try {
          const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodedQuery}`, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
              'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: AbortSignal.timeout(7000),
          });
          if (res.ok) {
            const html = await res.text();
            if (!html.includes('anomaly-modal') && !html.includes('challenge-form')) {
              const $ = cheerio.load(html);
              $('.result').each((_, element) => {
                if (results.length >= limit) return;
                const titleElem = $(element).find('.result__title a');
                const snippetElem = $(element).find('.result__snippet');
                const title = titleElem.text().trim();
                let rawUrl = titleElem.attr('href') || '';
                if (rawUrl.includes('uddg=')) {
                  const match = rawUrl.match(/uddg=([^&]+)/);
                  if (match?.[1]) rawUrl = decodeURIComponent(match[1]);
                }
                const snippet = snippetElem.text().trim();
                if (title && rawUrl && snippet) {
                  results.push({ title, url: rawUrl, snippet });
                }
              });
            }
          }
        } catch {
          // Proceed to fallback providers
        }

        // Provider 2: Direct GitHub repo search if query mentions GitHub / repos
        if (results.length < limit && /github|repo|fastchat|open.?source|\.py\b|\.ts\b/i.test(query)) {
          try {
            const ghQuery = query.replace(/github|https?:\/\/\S+/gi, '').trim() || query;
            const ghRes = await fetch(
              `https://github.com/search?q=${encodeURIComponent(ghQuery)}&type=repositories`,
              {
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                  Accept: 'text/html',
                },
                signal: AbortSignal.timeout(7000),
              }
            );
            if (ghRes.ok) {
              const html = await ghRes.text();
              const slugMatches = html.matchAll(/href="\/([a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+)"[^>]*class="[^"]*prc-Link/g);
              const seen = new Set<string>();
              for (const m of slugMatches) {
                const slug = m[1];
                if (!slug || seen.has(slug) || slug.startsWith('features/') || slug.startsWith('topics/')) continue;
                seen.add(slug);
                results.push({
                  title: slug,
                  url: `https://github.com/${slug}`,
                  snippet: `GitHub repository https://github.com/${slug} (use github_explore to inspect folders and source files).`,
                });
                if (results.length >= limit) break;
              }
            }
          } catch {
            // Continue
          }
        }

        // Provider 3: Bing RSS fallback
        if (results.length < limit) {
          try {
            const bingRes = await fetch(`https://www.bing.com/search?format=rss&q=${encodedQuery}`, {
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              },
              signal: AbortSignal.timeout(7000),
            });
            if (bingRes.ok) {
              const xml = await bingRes.text();
              const $ = cheerio.load(xml, { xmlMode: true });
              $('item').each((_, item) => {
                if (results.length >= limit) return;
                const title = $(item).find('title').text().trim();
                const link = $(item).find('link').text().trim();
                const snippet = $(item).find('description').text().trim();
                if (title && link && !results.some((r) => r.url === link)) {
                  results.push({ title, url: link, snippet });
                }
              });
            }
          } catch {
            // Continue
          }
        }

        // Provider 4: Wikipedia OpenSearch fallback
        if (results.length === 0) {
          try {
            const wikiRes = await fetch(
              `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodedQuery}&limit=${limit}&format=json`,
              { signal: AbortSignal.timeout(6000) }
            );
            if (wikiRes.ok) {
              const data = (await wikiRes.json()) as [string, string[], string[], string[]];
              const titles = data[1] || [];
              const descs = data[2] || [];
              const urls = data[3] || [];
              for (let i = 0; i < titles.length; i++) {
                results.push({
                  title: titles[i],
                  url: urls[i] || '',
                  snippet: descs[i] || `Wikipedia article for ${titles[i]}`,
                });
              }
            }
          } catch {
            // Ignore
          }
        }

        if (results.length === 0) {
          return {
            success: false,
            error: `No live search results found for "${query}". If you know a GitHub repo (e.g. owner/repo) or URL, call github_explore or fetch_web_page directly.`,
          };
        }

        return {
          success: true,
          data: {
            query,
            totalFound: results.length,
            results: results.slice(0, limit),
          },
        };
      } catch (err: unknown) {
        return { success: false, error: `Search failed: ${err instanceof Error ? err.message : String(err)}` };
      }
    },
  },

  // ── 1b. GitHub Public Repository Explorer Tool ──────────────────────
  github_explore: {
    name: 'github_explore',
    label: 'GitHub Repo Explorer',
    description: 'Explores any public GitHub repository folder tree, README, or exact file contents without REST API rate limits.',
    category: 'code',
    icon: 'FolderGit2',
    parameters: {
      repo: {
        type: 'string',
        description: 'Repository slug like "lm-sys/FastChat" or full GitHub URL.',
        required: true,
      },
      path: {
        type: 'string',
        description: 'Optional subfolder or file path inside the repo (e.g. "fastchat/serve/monitor/rating_systems.py").',
        required: false,
      },
      branch: {
        type: 'string',
        description: 'Optional branch name (defaults to main, falls back to master).',
        required: false,
        default: 'main',
      },
    },
    execute: async (args: Record<string, unknown>) => {
      try {
        const rawRepo = String(args.repo || args.url || '').trim();
        const urlMatch = rawRepo.match(/github\.com\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+?)(?:\.git|\/|$)/i);
        const slugMatch = rawRepo.match(/^([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)$/);
        const owner = urlMatch?.[1] || slugMatch?.[1] || '';
        const repo = (urlMatch?.[2] || slugMatch?.[2] || '').replace(/\.git$/i, '');

        if (!owner || !repo) {
          return { success: false, error: 'Provide a valid GitHub repo like "lm-sys/FastChat" or https://github.com/owner/repo' };
        }

        const subPath = String(args.path || '').replace(/^\/+|\/+$/g, '');
        const branch = String(args.branch || 'main').trim() || 'main';

        // If path looks like a file, fetch raw source directly first
        if (subPath && /\.[a-zA-Z0-9]+$/.test(subPath.split('/').pop() || '')) {
          const rawFile = await fetchGitHubRawFile(owner, repo, subPath, branch);
          if (rawFile) {
            return {
              success: true,
              data: {
                repo: `${owner}/${repo}`,
                branch: rawFile.branch,
                path: subPath,
                type: 'file',
                url: rawFile.url,
                content: rawFile.content,
              },
            };
          }
        }

        const treeData = await fetchGitHubTreeFromHtml(owner, repo, subPath, branch);
        return {
          success: true,
          data: {
            repo: `${owner}/${repo}`,
            branch: treeData.branch,
            path: subPath || '/',
            type: 'directory',
            items: treeData.items,
            readme: treeData.readme,
            cloneCommand: `git clone --depth 1 https://github.com/${owner}/${repo}.git`,
          },
        };
      } catch (err: unknown) {
        return {
          success: false,
          error: `GitHub explore failed: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    },
  },

  // ── 2. Fetch Web Page Tool (GitHub-smart) ───────────────────────────
  fetch_web_page: {
    name: 'fetch_web_page',
    label: 'Web Page Reader',
    description: 'Fetches clean text from any public webpage URL, or smartly reads GitHub repos, folders, and source files.',
    category: 'web',
    icon: 'FileText',
    parameters: {
      url: {
        type: 'string',
        description: 'The full URL of the webpage to fetch (must start with http:// or https://).',
        required: true,
      },
    },
    execute: async ({ url }) => {
      try {
        const rawUrl = typeof url === 'string' ? url.trim() : '';
        if (!rawUrl || !isSafePublicUrl(rawUrl)) {
          return { success: false, error: 'A valid public http/https URL is required' };
        }

        // Smart GitHub handler for repo roots, /tree/, and /blob/ URLs
        const ghBlob = rawUrl.match(/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)/i);
        if (ghBlob) {
          const file = await fetchGitHubRawFile(ghBlob[1], ghBlob[2], ghBlob[4], ghBlob[3]);
          if (file) {
            return {
              success: true,
              data: { url: file.url, title: `${ghBlob[1]}/${ghBlob[2]}/${ghBlob[4]}`, length: file.content.length, content: file.content },
            };
          }
        }
        const ghTree = rawUrl.match(/github\.com\/([^/]+)\/([^/]+?)(?:\/tree\/([^/]+)\/?(.*))?(?:\/)?(?:\?.*)?$/i);
        if (ghTree) {
          const info = await fetchGitHubTreeFromHtml(
            ghTree[1],
            ghTree[2].replace(/\.git$/i, ''),
            ghTree[4] || '',
            ghTree[3] || 'main'
          );
          if (info.items.length > 0 || info.readme) {
            return {
              success: true,
              data: {
                url: rawUrl,
                title: `${ghTree[1]}/${ghTree[2]}`,
                branch: info.branch,
                items: info.items,
                readme: info.readme || '',
              },
            };
          }
        }

        const res = await fetch(rawUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(10000),
        });

        if (!res.ok) {
          throw new Error(`Failed to fetch URL. HTTP status: ${res.status}`);
        }

        const rawText = await res.text();
        const contentType = res.headers.get('content-type') || '';
        let title = rawUrl;
        let textContent = rawText;

        if (contentType.includes('text/html') || rawText.trimStart().startsWith('<')) {
          const $ = cheerio.load(rawText);
          $('script, style, noscript, nav, footer, header, svg, iframe, .ads, .cookie-banner').remove();
          title = $('title').text().trim() || $('h1').first().text().trim() || 'Untitled Page';
          textContent = $('main, article, .content, #content, body')
            .first()
            .text()
            .replace(/\s+/g, ' ')
            .trim();
        }

        if (textContent.length > 4500) {
          textContent = textContent.slice(0, 4500) + '... [Content truncated for brevity]';
        }

        return {
          success: true,
          data: {
            url: rawUrl,
            title,
            length: textContent.length,
            content: textContent,
          },
        };
      } catch (err: unknown) {
        return { success: false, error: `Failed to scrape page: ${err instanceof Error ? err.message : String(err)}` };
      }
    },
  },

  // ── 3. Code Interpreter Sandbox ─────────────────────────────────────
  code_interpreter: {
    name: 'code_interpreter',
    label: 'Code Interpreter Sandbox',
    description: 'Safely executes JavaScript / mathematical calculations, algorithms, data formatting, and transformations.',
    category: 'code',
    icon: 'Terminal',
    parameters: {
      code: {
        type: 'string',
        description: 'The JavaScript code to execute. Can calculate math, format strings, transform JSON, or return output.',
        required: true,
      },
    },
    execute: async (args: any) => {
      try {
        let code = typeof args === 'string' ? args : (args.code || args.expression || args.script || args.js || '');
        if (!code && typeof args === 'object') {
          const firstVal = Object.values(args)[0];
          if (typeof firstVal === 'string') code = firstVal;
        }

        if (!code || typeof code !== 'string') {
          return { success: false, error: 'Code or expression parameter is required' };
        }

        // If code is an expression without return or console.log, wrap in return
        const trimmed = code.trim();
        let executableCode = trimmed;
        if (!trimmed.includes('return') && !trimmed.includes('console.log') && !trimmed.includes(';') && !trimmed.includes('\n')) {
          executableCode = `return (${trimmed});`;
        }

        // Sandbox setup
        const logs: string[] = [];
        const formatLogArg = (a: unknown) => {
          if (typeof a === 'bigint') return a.toString();
          if (typeof a === 'object' && a !== null) {
            try {
              return JSON.stringify(a, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
            } catch {
              return String(a);
            }
          }
          return String(a);
        };
        const sandbox = {
          console: {
            log: (...a: unknown[]) => logs.push(a.map(formatLogArg).join(' ')),
            info: (...a: unknown[]) => logs.push(a.map(formatLogArg).join(' ')),
            table: (data: unknown) => {
              if (Array.isArray(data)) {
                logs.push(data.map((row, idx) => `${idx + 1}. ${formatLogArg(row)}`).join('\n'));
              } else {
                logs.push(formatLogArg(data));
              }
            },
            error: (...a: unknown[]) => logs.push('[ERROR] ' + a.map(formatLogArg).join(' ')),
            warn: (...a: unknown[]) => logs.push('[WARN] ' + a.map(formatLogArg).join(' ')),
          },
          Math,
          Date,
          JSON,
          Array,
          Object,
          String,
          Number,
          Boolean,
          RegExp,
          Map,
          Set,
          BigInt,
          parseInt,
          parseFloat,
          isNaN,
          isFinite,
        };

        const context = vm.createContext(sandbox);
        // Always allow top-level return safely
        const runString = executableCode.includes('return') ? `(() => { ${executableCode} })()` : executableCode;
        const script = new vm.Script(runString);

        // Run with strict 3-second timeout to prevent infinite loops
        const result = script.runInContext(context, { timeout: 3000 });

        return {
          success: true,
          data: {
            returnedValue: result !== undefined ? result : null,
            logs,
          },
        };
      } catch (err: any) {
        return { success: false, error: `Execution error: ${err.message || String(err)}` };
      }
    },
  },

  // ── 4. Data Visualizer Tool ─────────────────────────────────────────
  data_visualizer: {
    name: 'data_visualizer',
    label: 'Interactive Chart Generator',
    description: 'Generates structured JSON chart definitions (bar, line, pie, scatter) to render interactive graphics in chat.',
    category: 'data',
    icon: 'BarChart',
    parameters: {
      type: {
        type: 'string',
        description: 'The chart type: "bar", "line", "pie", or "scatter".',
        required: true,
      },
      title: {
        type: 'string',
        description: 'Descriptive title of the visualization.',
        required: true,
      },
      data: {
        type: 'array',
        description: 'Array of data objects to plot (e.g. [{ name: "2024", revenue: 50 }]).',
        required: true,
      },
      dataKeys: {
        type: 'array',
        description: 'Array of numeric key names in data to visualize.',
        required: true,
      },
      colors: {
        type: 'array',
        description: 'Hex color codes for the series (e.g. ["#3b82f6", "#10b981"]).',
        required: false,
      },
    },
    execute: async ({ type, title, data, dataKeys, colors }) => {
      try {
        if (!type || !title || !data || !dataKeys) {
          return { success: false, error: 'Missing required chart properties (type, title, data, dataKeys)' };
        }

        const chartConfig = {
          type,
          title,
          data: Array.isArray(data) ? data : [],
          dataKeys: Array.isArray(dataKeys) ? dataKeys : [],
          colors: Array.isArray(colors) && colors.length > 0 ? colors : ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'],
        };

        return {
          success: true,
          data: {
            chartReady: true,
            chartConfig,
          },
        };
      } catch (err: any) {
        return { success: false, error: `Visualization failed: ${err.message || String(err)}` };
      }
    },
  },

  // ── 5. File & Artifact Generator ────────────────────────────────────
  file_generator: {
    name: 'file_generator',
    label: 'File Artifact Generator',
    description: 'Creates downloadable text, markdown, report, or JSON file artifacts for the user.',
    category: 'system',
    icon: 'Download',
    parameters: {
      filename: {
        type: 'string',
        description: 'The name of the file to generate with extension (e.g. "report.md", "data.json").',
        required: true,
      },
      content: {
        type: 'string',
        description: 'The complete text content of the file.',
        required: true,
      },
    },
    execute: async ({ filename, content }) => {
      try {
        if (!filename || !content) {
          return { success: false, error: 'filename and content are required' };
        }

        const safeFilename = String(filename);
        const safeContent = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
        const artifactId = `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        return {
          success: true,
          data: {
            artifactId,
            filename: safeFilename,
            sizeBytes: Buffer.byteLength(safeContent, 'utf-8'),
            content: safeContent,
          },
        };
      } catch (err: any) {
        return { success: false, error: `File generation error: ${err.message || String(err)}` };
      }
    },
  },
};

/**
 * Formats the list of available tools into a JSON schema prompt for LLMs
 */
export function getToolsPromptDescription(enabledToolNames?: string[]): string {
  const tools = Object.values(MCP_TOOLS_REGISTRY).filter(t => 
    !enabledToolNames || enabledToolNames.includes(t.name)
  );

  return JSON.stringify(
    tools.map(t => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    })),
    null,
    2
  );
}
