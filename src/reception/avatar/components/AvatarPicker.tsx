/** Header control for choosing which avatar greets visitors at this terminal. */

import React, { useState } from 'react';
import { Check, UserRound } from 'lucide-react';
import { SELECTABLE_AVATARS, type AvatarOption } from '../../../config/avatars';

interface AvatarPickerProps {
  selected: AvatarOption;
  onSelect: (id: string) => void;
  label: string;
}

const Thumbnail: React.FC<{ avatar: AvatarOption }> = ({ avatar }) => (
  <span className="relative w-6 h-6 shrink-0 rounded-full overflow-hidden bg-fg-on-emphasis/15 flex items-center justify-center">
    <UserRound className="w-3.5 h-3.5" aria-hidden="true" />
    <img
      src={avatar.thumbnail}
      alt=""
      className="absolute inset-0 w-full h-full object-cover"
      onError={(event) => {
        event.currentTarget.style.display = 'none';
      }}
    />
  </span>
);

export const AvatarPicker: React.FC<AvatarPickerProps> = ({ selected, onSelect, label }) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected.name}`}
        className="rx-panel rx-pill flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-fg-on-emphasis/10 hover:bg-fg-on-emphasis/20 backdrop-blur-md border border-line-on-emphasis/15 text-xs font-semibold text-fg-on-emphasis-muted cursor-pointer shadow-sm"
      >
        <Thumbnail avatar={selected} />
        <span>{selected.name}</span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="rx-menu absolute top-full right-0 mt-2 min-w-44 p-1.5 rounded-xl bg-emphasis/95 backdrop-blur-md border border-line-on-emphasis/10 shadow-2xl z-50 text-fg-on-emphasis"
        >
          {SELECTABLE_AVATARS.map((avatar) => (
            <li key={avatar.id} role="option" aria-selected={avatar.id === selected.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSelect(avatar.id);
                }}
                className="w-full min-h-11 flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold hover:bg-fg-on-emphasis/10 cursor-pointer"
              >
                <Thumbnail avatar={avatar} />
                <span className="flex-1 text-left">{avatar.name}</span>
                {avatar.id === selected.id && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
