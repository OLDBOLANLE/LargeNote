import type { Note } from './api';
export type Draft = {
  title: string;
  content: string;
  format: 'html';
  baseVersion: number;
  folderId?: string | null;
  updatedAt: string;
};
function key(userId: string, suffix: string) {
  return `largenote:${userId}:${suffix}`;
}
export function cacheNote(userId: string, note: Note) {
  try {
    localStorage.setItem(key(userId, `note:${note.id}`), JSON.stringify(note));
  } catch {}
}
export function cachedNote(userId: string, noteId: string): Note | null {
  try {
    return JSON.parse(localStorage.getItem(key(userId, `note:${noteId}`)) ?? 'null');
  } catch {
    return null;
  }
}
export function saveDraft(userId: string, noteId: string, draft: Draft) {
  localStorage.setItem(key(userId, `draft:${noteId}`), JSON.stringify(draft));
}
export function readDraft(userId: string, noteId: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(key(userId, `draft:${noteId}`)) ?? 'null');
  } catch {
    return null;
  }
}
export function clearDraft(userId: string, noteId: string) {
  localStorage.removeItem(key(userId, `draft:${noteId}`));
}
export function clearAccountCache(userId: string) {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(`largenote:${userId}:`)) localStorage.removeItem(k);
  }
}
export function cacheList(userId: string, value: unknown) {
  try {
    localStorage.setItem(key(userId, 'list'), JSON.stringify(value));
  } catch {}
}
export function readList(userId: string) {
  try {
    return JSON.parse(localStorage.getItem(key(userId, 'list')) ?? 'null');
  } catch {
    return null;
  }
}
