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
 * Tuned for the green background in assets/. That green is only 0.33 away from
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
  {
    id: 'zahra',
    name: 'Zahra',
    faceId: 'a6d08e06-038a-4b32-84ae-b02e0f0f1140',
    thumbnail: '/avatars/zahra.webp',
    keyed: true,
    // Teal top, close to the key green: a tighter key keeps it solid.
    chromaKey: { similarity: 0.12, spill: 0.1 },
  },
  {
    id: 'tina',
    name: 'Tina',
    faceId: '66d1f5af-9b9b-49e2-a97f-6f5f3d59a2d5',
    thumbnail: '/avatars/tina.webp',
    keyed: true,
  },
  {
    id: 'doctor',
    name: 'Doctor',
    faceId: '9291a1e2-8290-43ab-b5e1-4a5cdf147402',
    thumbnail: '/avatars/doctor.webp',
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
