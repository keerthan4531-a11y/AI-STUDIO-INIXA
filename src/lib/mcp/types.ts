export interface MCPToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required?: boolean;
  default?: unknown;
}

export interface MCPToolDefinition {
  name: string;
  label: string;
  description: string;
  category: 'search' | 'code' | 'web' | 'data' | 'system';
  icon: string;
  parameters: Record<string, MCPToolParameter>;
  execute: (args: Record<string, unknown>) => Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
  }>;
}

export interface AgentStep {
  id: string;
  type: 'plan' | 'thought' | 'tool_call' | 'tool_result' | 'retry' | 'answer' | 'error';
  title: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
  toolResult?: unknown;
  content?: string;
  planItems?: string[];
  retryAttempt?: number;
  status: 'running' | 'completed' | 'failed';
  timestamp: number;
  durationMs?: number;
}

export interface AgentArtifact {
  id: string;
  title: string;
  type: 'file' | 'code' | 'chart' | 'data';
  content: string;
  meta?: Record<string, unknown>;
}

export interface AgentExecutionState {
  taskId: string;
  status: 'idle' | 'thinking' | 'calling_tool' | 'completed' | 'failed' | 'aborted';
  steps: AgentStep[];
  artifacts: AgentArtifact[];
  finalAnswer: string;
  retriesUsed?: number;
  totalTokens?: number;
  durationMs: number;
}

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  name?: string;
}
