/**
 * The kiosk background library. Files live in public/reception-backgrounds/;
 * its README says what to supply. A listed file that is not there shows a
 * placeholder in settings and a plain colour on the kiosk.
 *
 * Imported by the browser and by the server validation route.
 */

export type Tone = 'light' | 'mid' | 'dark';

export const BACKGROUND_CATEGORIES = [
  { id: 'clinic', label: 'Clinic' },
  { id: 'office', label: 'Office' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'nature', label: 'Nature' },
  { id: 'dark', label: 'Dark' },
] as const;
export type BackgroundCategory = (typeof BACKGROUND_CATEGORIES)[number]['id'];

export interface LibraryBackground {
  id: string;
  name: string;
  category: BackgroundCategory;
  src: string;
  thumb: string;
  /** How bright the picture is, which decides text and button colours. */
  tone: Tone;
  /** Shown while the picture loads, or if it is missing. */
  color: string;
  /** Source and licence. Do not ship a picture whose licence is not confirmed. */
  license: string;
}

const OWNER_SUPPLIED = 'Supplied by the project owner, who confirmed commercial use on 2026-12-14; original source not recorded';
const MISSING = 'File not supplied yet';

function entry(
  id: string,
  name: string,
  category: BackgroundCategory,
  tone: Tone,
  color: string,
  license: string
): LibraryBackground {
  return {
    id,
    name,
    category,
    tone,
    color,
    license,
    src: `/reception-backgrounds/${id}.webp`,
    thumb: `/reception-backgrounds/${id}.thumb.webp`,
  };
}

export const BACKGROUNDS: readonly LibraryBackground[] = [
  entry('reception-lobby', 'Reception lobby', 'clinic', 'light', '#efebe6', OWNER_SUPPLIED),
  entry('marble-wall', 'Marble feature wall', 'clinic', 'light', '#ece6e2', OWNER_SUPPLIED),
  entry('frosted-office', 'Frosted glass wall', 'minimal', 'light', '#e8e2e1', OWNER_SUPPLIED),
  entry('blue-corridor', 'Light blue wall', 'office', 'mid', '#aed2e5', OWNER_SUPPLIED),
  entry('garden-atrium', 'Garden atrium', 'nature', 'light', '#dbe7dc', MISSING),
  entry('charcoal-gold', 'Charcoal and gold', 'dark', 'dark', '#141417', MISSING),
  entry('navy-lounge', 'Navy lounge', 'dark', 'dark', '#0e1a33', MISSING),
];

export const findBackground = (id: unknown): LibraryBackground | undefined =>
  BACKGROUNDS.find((background) => background.id === id);
