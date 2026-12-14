export type WallTheme = 'gallery' | 'monograph' | 'studio';

export type CardTone = 'paper' | 'cream' | 'mist' | 'blush' | 'sage';

export type FilterTab = 'all' | 'media' | 'top';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MIN = 2;
export const SLUG_MAX = 48;
export const WALL_TITLE_MAX = 80;
export const WALL_PROMPT_MAX = 220;
export const HOST_NAME_MAX = 50;
export const HANDLE_MAX = 40;
export const AUTHOR_NAME_MAX = 50;
export const MESSAGE_MAX = 420;
export const IMAGE_URL_MAX = 500;
export const SAFE_IMAGE_URL_PATTERN = /^(\/api\/uploads\/|\/src\/assets\/images\/|https:\/\/).*$/;

export interface Wall {
  id: string;
  slug: string;
  title: string;
  prompt: string;
  hostName: string;
  hostHandle: string;
  theme: WallTheme;
  visibility: 'public';
  createdAtMs: number;
}

export interface GuestEntry {
  id: string;
  wallId: string;
  authorName: string;
  authorHandle: string;
  message: string;
  imageUrl: string;
  cardTone: CardTone;
  likesCount: number;
  visibility: 'public';
  createdAtMs: number;
}

export interface CreateWallInput {
  slug: string;
  title: string;
  prompt: string;
  hostName: string;
  hostHandle: string;
  theme: WallTheme;
}

export interface CreateEntryInput {
  authorName: string;
  authorHandle: string;
  message: string;
  imageUrl: string;
  cardTone: CardTone;
}
