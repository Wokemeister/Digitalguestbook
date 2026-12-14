import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase.ts';
import {
  AUTHOR_NAME_MAX,
  HANDLE_MAX,
  HOST_NAME_MAX,
  IMAGE_URL_MAX,
  MESSAGE_MAX,
  SAFE_IMAGE_URL_PATTERN,
  SLUG_MAX,
  SLUG_MIN,
  SLUG_PATTERN,
  WALL_PROMPT_MAX,
  WALL_TITLE_MAX,
  type CardTone,
  type CreateEntryInput,
  type CreateWallInput,
  type GuestEntry,
  type Wall,
  type WallTheme,
} from '../types.ts';

export const DEFAULT_WALL_SLUG = 'postscript';

const LIKED_STORAGE_KEY = 'postscript_liked_entries_v1';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return (value as {toMillis: () => number}).toMillis();
  }
  return Date.now();
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, SLUG_MAX);
}

export function normalizeHandle(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return '';
  const withAt = cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
  return withAt.slice(0, HANDLE_MAX);
}

function mapWallDoc(id: string, data: Record<string, unknown>): Wall {
  return {
    id,
    slug: typeof data.slug === 'string' ? data.slug : id,
    title: typeof data.title === 'string' ? data.title : id,
    prompt: typeof data.prompt === 'string' ? data.prompt : '',
    hostName: typeof data.hostName === 'string' ? data.hostName : 'Guest Host',
    hostHandle: typeof data.hostHandle === 'string' ? data.hostHandle : '',
    theme:
      data.theme === 'monograph' || data.theme === 'studio' || data.theme === 'gallery'
        ? (data.theme as WallTheme)
        : 'gallery',
    visibility: 'public',
    createdAtMs: toMillis(data.createdAt),
  };
}

function mapEntryDoc(id: string, data: Record<string, unknown>): GuestEntry {
  return {
    id,
    wallId: typeof data.wallId === 'string' ? data.wallId : DEFAULT_WALL_SLUG,
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Anonymous',
    authorHandle: typeof data.authorHandle === 'string' ? data.authorHandle : '',
    message: typeof data.message === 'string' ? data.message : '',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    cardTone:
      data.cardTone === 'cream' ||
      data.cardTone === 'mist' ||
      data.cardTone === 'blush' ||
      data.cardTone === 'sage' ||
      data.cardTone === 'paper'
        ? (data.cardTone as CardTone)
        : 'paper',
    likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
    visibility: 'public',
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function ensureFlagshipWall(): Promise<Wall> {
  const wallPath = `walls/${DEFAULT_WALL_SLUG}`;
  const wallRef = doc(db, 'walls', DEFAULT_WALL_SLUG);
  try {
    const existing = await getDoc(wallRef);
    if (existing.exists()) {
      return mapWallDoc(existing.id, existing.data());
    }

    await setDoc(wallRef, {
      slug: DEFAULT_WALL_SLUG,
      title: 'Postscript Open Wall',
      prompt:
        'An open digital guestbook for creators, builders, and friends from X. Drop a note, photo, or ink sketch — no login required.',
      hostName: 'Postscript Studio',
      hostHandle: '@postscriptwall',
      theme: 'gallery',
      visibility: 'public',
      createdAt: serverTimestamp(),
    });

    const entriesCol = collection(db, 'walls', DEFAULT_WALL_SLUG, 'entries');
    const starterNotes: CreateEntryInput[] = [
      {
        authorName: 'Soren Lindqvist',
        authorHandle: '@sorenbuilds',
        message:
          'Morning espresso and a fresh roll of Portra 400 before shipping the weekend release. Drop your favorite desk setup below.',
        imageUrl: '/src/assets/images/guest_espresso_desk_1797256897971.jpg',
        cardTone: 'paper',
      },
      {
        authorName: 'Mina Takahashi',
        authorHandle: '@minatakesphotos',
        message:
          'Rain caught us right outside Shimokitazawa at blue hour. Nothing beats lantern reflections on wet stone.',
        imageUrl: '/src/assets/images/guest_tokyo_rain_alley_1797256897995.jpg',
        cardTone: 'cream',
      },
      {
        authorName: 'Lukas Berg',
        authorHandle: '@lukas_audio',
        message:
          'Dialed in a warm bass patch on the desk synth today. Love that anyone can spin up a wall like this in 10 seconds with zero sign-up.',
        imageUrl: '/src/assets/images/guest_studio_synth_1797256899378.jpg',
        cardTone: 'mist',
      },
      {
        authorName: 'Freja Holm',
        authorHandle: '@frejaholm',
        message:
          'Greetings from the West Coast cliffs. Bookmarking this pinboard for our community showcase thread on X!',
        imageUrl: '/src/assets/images/guest_nordic_coast_1797256899388.jpg',
        cardTone: 'sage',
      },
      {
        authorName: 'Devon Mercer',
        authorHandle: '@devon_ui',
        message:
          'Tip for visitors: click the pen icon in the composer to draw a quick doodle, or export any note card as a crisp PNG for X.',
        imageUrl: '',
        cardTone: 'blush',
      },
    ];

    await Promise.all(
      starterNotes.map((note) =>
        addDoc(entriesCol, {
          wallId: DEFAULT_WALL_SLUG,
          authorName: note.authorName,
          authorHandle: note.authorHandle,
          message: note.message,
          imageUrl: note.imageUrl,
          cardTone: note.cardTone,
          likesCount: 0,
          visibility: 'public',
          createdAt: serverTimestamp(),
        }),
      ),
    );

    const createdSnap = await getDoc(wallRef);
    if (createdSnap.exists()) {
      return mapWallDoc(createdSnap.id, createdSnap.data());
    }
    return {
      id: DEFAULT_WALL_SLUG,
      slug: DEFAULT_WALL_SLUG,
      title: 'Postscript Open Wall',
      prompt:
        'An open digital guestbook for creators, builders, and friends from X. Drop a note, photo, or ink sketch — no login required.',
      hostName: 'Postscript Studio',
      hostHandle: '@postscriptwall',
      theme: 'gallery',
      visibility: 'public',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wallPath);
  }
}

export async function fetchWall(slug: string): Promise<Wall | null> {
  const cleanSlug = normalizeSlug(slug);
  if (!SLUG_PATTERN.test(cleanSlug) || cleanSlug.length < SLUG_MIN) {
    return null;
  }
  const path = `walls/${cleanSlug}`;
  try {
    const snap = await getDoc(doc(db, 'walls', cleanSlug));
    if (!snap.exists()) return null;
    return mapWallDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicWalls(): Promise<Wall[]> {
  const path = 'walls';
  try {
    const q = query(
      collection(db, 'walls'),
      where('visibility', '==', 'public'),
      limit(24),
    );
    const snap = await getDocs(q);
    const walls = snap.docs.map((d) => mapWallDoc(d.id, d.data()));
    walls.sort((a, b) => {
      if (a.slug === DEFAULT_WALL_SLUG) return -1;
      if (b.slug === DEFAULT_WALL_SLUG) return 1;
      return b.createdAtMs - a.createdAtMs;
    });
    return walls;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWall(input: CreateWallInput): Promise<Wall> {
  const slug = normalizeSlug(input.slug);
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX || !SLUG_PATTERN.test(slug)) {
    throw new Error('Wall handle must be 2–48 lowercase letters, numbers, or hyphens.');
  }
  const title = input.title.trim().slice(0, WALL_TITLE_MAX);
  if (!title) {
    throw new Error('Please enter a title for your guestbook wall.');
  }
  const prompt = input.prompt.trim().slice(0, WALL_PROMPT_MAX);
  const hostName = input.hostName.trim().slice(0, HOST_NAME_MAX);
  if (!hostName) {
    throw new Error('Please enter your name or studio name.');
  }
  const hostHandle = normalizeHandle(input.hostHandle);

  const wallPath = `walls/${slug}`;
  const wallRef = doc(db, 'walls', slug);

  try {
    const existing = await getDoc(wallRef);
    if (existing.exists()) {
      throw new Error(`The wall handle "${slug}" is already claimed. Pick another slug.`);
    }

    await setDoc(wallRef, {
      slug,
      title,
      prompt,
      hostName,
      hostHandle,
      theme: input.theme,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });

    const created = await getDoc(wallRef);
    if (created.exists()) {
      return mapWallDoc(created.id, created.data());
    }
    return {
      id: slug,
      slug,
      title,
      prompt,
      hostName,
      hostHandle,
      theme: input.theme,
      visibility: 'public',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already claimed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, wallPath);
  }
}

export function subscribeWallEntries(
  wallId: string,
  onEntries: (entries: GuestEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const cleanSlug = normalizeSlug(wallId);
  const path = `walls/${cleanSlug}/entries`;
  const entriesQuery = query(
    collection(db, 'walls', cleanSlug, 'entries'),
    where('visibility', '==', 'public'),
    limit(100),
  );

  return onSnapshot(
    entriesQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapEntryDoc(d.id, d.data()));
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onEntries(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createGuestEntry(wallId: string, input: CreateEntryInput): Promise<string> {
  const cleanWallId = normalizeSlug(wallId);
  const authorName = input.authorName.trim().slice(0, AUTHOR_NAME_MAX);
  const authorHandle = normalizeHandle(input.authorHandle);
  const message = input.message.trim().slice(0, MESSAGE_MAX);
  const imageUrl = input.imageUrl.trim().slice(0, IMAGE_URL_MAX);

  if (!authorName) {
    throw new Error('Please add your name before posting.');
  }
  if (!message) {
    throw new Error('Please write a message for the guestbook.');
  }
  if (imageUrl && !SAFE_IMAGE_URL_PATTERN.test(imageUrl)) {
    throw new Error('Image links must start with https:// or be uploaded directly.');
  }

  const path = `walls/${cleanWallId}/entries`;
  try {
    const docRef = await addDoc(collection(db, 'walls', cleanWallId, 'entries'), {
      wallId: cleanWallId,
      authorName,
      authorHandle,
      message,
      imageUrl,
      cardTone: input.cardTone,
      likesCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function getLikedEntryIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LIKED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export function saveLikedEntryIds(ids: Set<string>): void {
  try {
    localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify([...ids].slice(-500)));
  } catch {
    // ignore storage errors
  }
}

export async function toggleEntryLike(
  wallId: string,
  entryId: string,
  delta: 1 | -1,
): Promise<void> {
  const cleanWallId = normalizeSlug(wallId);
  const path = `walls/${cleanWallId}/entries/${entryId}`;
  try {
    await updateDoc(doc(db, 'walls', cleanWallId, 'entries', entryId), {
      likesCount: increment(delta),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
