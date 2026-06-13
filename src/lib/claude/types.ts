// Types mirror the exact on-disk shapes found under ~/.claude.
// Fields are optional/loose where the format varies across Claude Code versions.

// ---------- stats-cache.json ----------
export interface DailyActivity {
  date: string; // YYYY-MM-DD
  messageCount: number;
  sessionCount: number;
  toolCallCount: number;
}

export interface DailyModelTokens {
  date: string;
  tokensByModel: Record<string, number>;
}

export interface ModelUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  webSearchRequests: number;
  costUSD: number; // always 0 on disk; we recompute
  contextWindow: number;
  maxOutputTokens: number;
}

export interface StatsCache {
  version: number;
  lastComputedDate: string;
  dailyActivity: DailyActivity[];
  dailyModelTokens: DailyModelTokens[];
  modelUsage: Record<string, ModelUsage>;
  totalSessions: number;
  totalMessages: number;
  longestSession?: {
    sessionId: string;
    duration: number;
    messageCount: number;
    timestamp: string;
  };
  firstSessionDate?: string;
  hourCounts?: Record<string, number>; // hour-of-day -> session count
  totalSpeculationTimeSavedMs?: number;
}

// ---------- usage-data/session-meta/<sid>.json ----------
export interface SessionMeta {
  session_id: string;
  project_path: string;
  start_time: string; // ISO
  duration_minutes: number;
  user_message_count: number;
  assistant_message_count: number;
  tool_counts: Record<string, number>;
  languages: Record<string, number>;
  git_commits: number;
  git_pushes: number;
  input_tokens: number;
  output_tokens: number;
  first_prompt: string;
  user_interruptions: number;
  user_response_times: number[];
  tool_errors: number;
  tool_error_categories: Record<string, number>;
  uses_task_agent: boolean;
  uses_mcp: boolean;
  uses_web_search: boolean;
  uses_web_fetch: boolean;
  lines_added: number;
  lines_removed: number;
  files_modified: number;
  message_hours: number[];
  user_message_timestamps: string[];
}

// ---------- usage-data/facets/<sid>.json ----------
export interface SessionFacets {
  session_id: string;
  underlying_goal?: string;
  goal_categories?: Record<string, number>;
  outcome?: string; // achieved | not_achieved | partially_achieved ...
  user_satisfaction_counts?: Record<string, number>;
  claude_helpfulness?: string;
  session_type?: string; // single_task | multi_task | exploratory ...
  friction_counts?: Record<string, number>;
  friction_detail?: string;
  primary_success?: string;
  brief_summary?: string;
}

// ---------- tasks/<sid>/N.json ----------
export type TaskStatus = "pending" | "in_progress" | "completed" | string;

export interface TaskItem {
  id: string;
  subject: string;
  description?: string;
  activeForm?: string;
  status: TaskStatus;
  blocks?: string[];
  blockedBy?: string[];
}

export interface TaskGroup {
  groupId: string; // == session id
  sessionId: string;
  projectPath?: string;
  projectLabel?: string;
  tasks: TaskItem[];
  updatedAt: number; // mtime ms
  counts: { total: number; completed: number; in_progress: number; pending: number };
}

// ---------- sessions/<pid>.json (live processes) ----------
export interface LiveSession {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: number; // epoch ms
  procStart?: string;
  version?: string;
  peerProtocol?: number;
  kind?: string; // interactive | ...
  entrypoint?: string; // cli | ...
  status?: string; // busy | idle | ...
  updatedAt?: number;
  statusUpdatedAt?: number;
}

// ---------- history.jsonl ----------
export interface HistoryEntry {
  display: string; // the prompt / slash command text
  pastedContents?: Record<string, unknown>;
  timestamp: number; // epoch ms
  project: string; // real path
  sessionId: string;
}

// ---------- plans/*.md ----------
export interface PlanDoc {
  slug: string;
  title: string;
  bytes: number;
  updatedAt: number;
  preview: string;
}

// ---------- memory ----------
export interface MemoryEntry {
  slug: string;
  title: string;
  description?: string;
  type?: string; // user | feedback | project | reference
  bytes: number;
  updatedAt: number;
  body: string;
}

// ---------- transcript lines (projects/<enc>/<sid>.jsonl) ----------
export interface TranscriptUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  server_tool_use?: { web_search_requests?: number; web_fetch_requests?: number };
  service_tier?: string;
}

export interface TranscriptLine {
  type: string; // assistant | user | attachment | ai-title | file-history-snapshot | system | ...
  timestamp?: string;
  sessionId?: string;
  parentUuid?: string | null;
  isSidechain?: boolean;
  message?: {
    role?: string;
    model?: string;
    usage?: TranscriptUsage;
    content?: unknown;
  };
  // ai-title carries the generated session title
  title?: string;
}

// ---------- derived / aggregate shapes ----------
export interface TokenTotals {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  total: number; // sum of all four
  costUSD: number;
}

export interface ProjectRollup {
  projectPath: string;
  label: string;
  sessions: number;
  messages: number;
  toolCalls: number;
  durationMinutes: number;
  gitCommits: number;
  gitPushes: number;
  linesAdded: number;
  linesRemoved: number;
  filesModified: number;
  tokens: TokenTotals;
  models: Record<string, number>; // model -> token count (from session-meta in/out)
  firstSeen?: string;
  lastSeen?: string;
  topTools: Array<{ tool: string; count: number }>;
}

// ---------- ideas (auto-detected + manual board) ----------
export type IdeaSource = "facet" | "plan" | "history" | "manual";
export type IdeaStatus = "inbox" | "exploring" | "building" | "shipped" | "archived";

export interface Idea {
  id: string;
  title: string;
  detail?: string;
  source: IdeaSource;
  status: IdeaStatus;
  projectPath?: string;
  sessionId?: string;
  createdAt: number;
  updatedAt: number;
  tags?: string[];
}
