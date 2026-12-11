import { Check, ChevronDown, Languages } from 'lucide-react'
import { useState } from 'react'
import type { AudioLanguage } from '../types/media'

type AudioLanguageSelectorProps = {
  tracks: AudioLanguage[]
  selectedTrack: number
  onSelect: (id: number) => void
  disabled?: boolean
}

const flags: Record<string, string> = { fr: '🇫🇷', en: '🇬🇧', ar: '🇸🇦' }

export function AudioLanguageSelector({
  tracks,
  selectedTrack,
  onSelect,
  disabled = false,
}: AudioLanguageSelectorProps) {
  const [open, setOpen] = useState(false)
  const selected = tracks.find((track) => track.id === selectedTrack)

  if (tracks.length === 0) return null

  return (
    <div className="language-select">
      <button
        className="control-button language-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Audio language: ${selected?.name ?? 'select language'}`}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
            setOpen(false)
          }
        }}
      >
        <Languages size={17} />
        <span>{selected ? `${flags[selected.language] ?? '🌐'} ${selected.name}` : 'Audio'}</span>
        <ChevronDown size={14} className={open ? 'chevron-up' : ''} />
      </button>
      {open && (
        <div className="language-menu" role="listbox" aria-label="Audio language">
          <div className="menu-heading">Audio language</div>
          {tracks.map((track) => (
            <button
              key={`${track.id}-${track.language}`}
              type="button"
              role="option"
              aria-selected={track.id === selectedTrack}
              className={`language-option${track.id === selectedTrack ? ' is-selected' : ''}`}
              onClick={() => {
                onSelect(track.id)
                setOpen(false)
              }}
            >
              <span className="language-flag">{flags[track.language] ?? '🌐'}</span>
              <span className="language-option-copy">
                <span lang={track.language} dir="auto">{track.name}</span>
                {track.isDefault && <small>Original</small>}
              </span>
              {track.id === selectedTrack && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
