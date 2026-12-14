/**
 * Kiosk avatar catalogue.
 *
 * Imported by both the browser (picker, renderer) and the server (token and TTS
 * allowlist), so keep it free of browser-only and Vite-only code.
 */

export interface ChromaKeySettings {
  /** Background colour to remove, as #rrggbb. */
  color: string;
  /** Chroma distance (0..1) below which a pixel is fully transparent. */
  similarity: number;
  /** Width of the soft ramp from transparent to opaque. */
  smoothness: number;
  /** How far past `similarity` the key colour's tint is removed from the subject. */
  spill: number;
  /** Edge softening radius in video pixels. 0 disables it. */
  feather: number;
}

export interface AvatarOption {
  id: string;
  name: string;
  /** Simli face id. Entries set to REPLACE_ME are hidden and rejected by the server. */
  faceId: string;
  /** Portrait used in the picker and as the fallback when the live stream is not running. */
  thumbnail: string;
  /** True for faces streamed on a green background. False faces keep theirs, with soft edges. */
  keyed: boolean;
  chromaKey?: Partial<ChromaKeySettings>;
  /** Google Neural2 voice names, en-IN and hi-IN. */
  voices?: { en: string; hi: string };
}

export const PLACEHOLDER_FACE_ID = 'REPLACE_ME';

/** Female Neural2 voices, checked against Google's voices:list. */
export const DEFAULT_VOICES = { en: 'en-IN-Neural2-A', hi: 'hi-IN-Neural2-A' } as const;

/**
 * Tuned for the #00B140 background in assets/. That green is only 0.33 away from
 * neutral grey in chroma, so similarity + smoothness must stay well below it or
 * whites and greys turn see-through.
 */
export const DEFAULT_CHROMA_KEY: ChromaKeySettings = {
  color: '#00b140',
  similarity: 0.18,
  smoothness: 0.1,
  spill: 0.3,
  feather: 1.5,
};

export const SIMLI_MAX_SESSION_SECONDS = 600;
export const SIMLI_MAX_IDLE_SECONDS = 120;
/** Width and height of the streamed video, in pixels. */
export const SIMLI_VIDEO_SIZE = 768;

export const AVATARS: readonly AvatarOption[] = [
  {
    id: 'default',
    name: 'Aria',
    faceId: '14c60d62-6ebf-424d-b626-1f4f91c33b04',
    thumbnail: '/avatars/default.webp',
    keyed: true,
  },
  // PLACEHOLDER: set a real faceId (and thumbnail) to show this entry in the picker.
  {
    id: 'placeholder-1',
    name: 'Avatar 2',
    faceId: PLACEHOLDER_FACE_ID,
    thumbnail: '/avatars/placeholder-1.jpg',
    keyed: false,
  },
  // PLACEHOLDER: example of a custom green-screen face.
  {
    id: 'placeholder-2',
    name: 'Avatar 3',
    faceId: PLACEHOLDER_FACE_ID,
    thumbnail: '/avatars/placeholder-2.jpg',
    keyed: true,
  },
];

export const DEFAULT_AVATAR_ID = AVATARS[0].id;

export const SELECTABLE_AVATARS: readonly AvatarOption[] = AVATARS.filter(
  (avatar) => avatar.faceId !== PLACEHOLDER_FACE_ID
);

export function findAvatar(id: unknown): AvatarOption | undefined {
  return SELECTABLE_AVATARS.find((avatar) => avatar.id === id);
}
