import fs from "node:fs";
import path from "node:path";
import type { Idea } from "./claude/types";
import type { ModelPrice } from "./claude/pricing";
import { DEFAULT_PRICING } from "./claude/pricing";

// Local persistence for dashboard-owned data. NEVER writes to ~/.claude.
const DATA_DIR = path.join(process.cwd(), ".data");

function ensureDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch {
    /* ignore */
  }
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown): void {
  ensureDir();
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2), "utf8");
}

// ---------- manual ideas ----------
const IDEAS_FILE = "ideas.json";

export function getManualIdeas(): Idea[] {
  return readJson<Idea[]>(IDEAS_FILE, []);
}

export function saveManualIdeas(ideas: Idea[]): void {
  writeJson(IDEAS_FILE, ideas);
}

export function upsertIdea(idea: Idea): Idea[] {
  const ideas = getManualIdeas();
  const i = ideas.findIndex((x) => x.id === idea.id);
  if (i >= 0) ideas[i] = idea;
  else ideas.unshift(idea);
  saveManualIdeas(ideas);
  return ideas;
}

export function deleteIdea(id: string): Idea[] {
  const ideas = getManualIdeas().filter((x) => x.id !== id);
  saveManualIdeas(ideas);
  return ideas;
}

// ---------- session notes ----------
const NOTES_FILE = "notes.json";
export type Notes = Record<string, string>; // sessionId -> note

export function getNotes(): Notes {
  return readJson<Notes>(NOTES_FILE, {});
}

export function setNote(sessionId: string, note: string): Notes {
  const notes = getNotes();
  if (note.trim()) notes[sessionId] = note;
  else delete notes[sessionId];
  writeJson(NOTES_FILE, notes);
  return notes;
}

// ---------- hidden / junk sessions ----------
// Dashboard hides these in the UI only. Source data in ~/.claude is untouched.
const HIDDEN_FILE = "hidden-sessions.json";

export function getHiddenSessions(): string[] {
  return readJson<string[]>(HIDDEN_FILE, []);
}

export function setHiddenSessions(ids: string[], hidden: boolean): string[] {
  const set = new Set(getHiddenSessions());
  if (hidden) ids.forEach((id) => set.add(id));
  else ids.forEach((id) => set.delete(id));
  const next = [...set];
  writeJson(HIDDEN_FILE, next);
  return next;
}

// ---------- pinned sessions ----------
const PINNED_FILE = "pinned-sessions.json";

export function getPinnedSessions(): string[] {
  return readJson<string[]>(PINNED_FILE, []);
}

export function setPinnedSessions(ids: string[], pinned: boolean): string[] {
  const set = new Set(getPinnedSessions());
  if (pinned) ids.forEach((id) => set.add(id));
  else ids.forEach((id) => set.delete(id));
  const next = [...set];
  writeJson(PINNED_FILE, next);
  return next;
}

// ---------- pricing overrides ----------
const PRICING_FILE = "pricing.json";

export function getPricing(): Record<string, ModelPrice> {
  const overrides = readJson<Record<string, ModelPrice>>(PRICING_FILE, {});
  return { ...DEFAULT_PRICING, ...overrides };
}

export function savePricing(pricing: Record<string, ModelPrice>): void {
  writeJson(PRICING_FILE, pricing);
}
