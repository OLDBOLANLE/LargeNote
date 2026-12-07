export type User = {
  id: string;
  email: string;
  username: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
};
export type Folder = { id: string; name: string };
export type Note = {
  id: string;
  title: string;
  content: string;
  format: 'plain' | 'html';
  version: number;
  userId: string;
  folderId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: boolean;
  noteAccess: 'read' | 'suggest';
  chatAccess: 'none' | 'read' | 'post';
};
export type Preferences = {
  themeMode: 'dark' | 'light' | 'system';
  darkBackground: string;
  lightBackground: string;
  accentColor: string;
};
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export async function api<T = any>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    signal,
    ...(body !== undefined
      ? body instanceof FormData
        ? { body }
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  });
  if (response.status === 204) return undefined as T;
  const data = await response
    .json()
    .catch(() => ({ message: 'The server returned an unreadable response' }));
  if (!response.ok) throw new ApiError(data.message ?? 'Request failed', response.status);
  return data;
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong';
export const textFromHtml = (html: string) => {
  const node = document.createElement('div');
  node.innerHTML = html;
  return node.innerText || node.textContent || '';
};
export const plainToHtml = (text: string) =>
  '<p>' +
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\n', '<br>') +
  '</p>';
export function download(name: string, content: Blob | string, mime = 'text/plain') {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
