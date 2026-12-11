import { AudioLines, Languages, MonitorPlay, Video } from 'lucide-react'

export function ArchitectureDiagram() {
  return (
    <div className="architecture-diagram" aria-label="One video feeds a single HLS player with multiple audio languages">
      <div className="diagram-node">
        <span className="diagram-icon"><Video size={20} /></span>
        <strong>One Video</strong>
        <small>Shared visual stream</small>
      </div>
      <span className="diagram-arrow" aria-hidden="true">↓</span>
      <div className="diagram-node diagram-node-accent">
        <span className="diagram-icon"><AudioLines size={20} /></span>
        <strong>HLS Streaming</strong>
        <small>One master playlist</small>
      </div>
      <span className="diagram-arrow" aria-hidden="true">↓</span>
      <div className="diagram-languages">
        <span><b>🇫🇷</b> French</span>
        <span><b>🇬🇧</b> English</span>
        <span><b>🇸🇦</b> Arabic</span>
      </div>
      <span className="diagram-arrow" aria-hidden="true">↓</span>
      <div className="diagram-node">
        <span className="diagram-icon"><MonitorPlay size={20} /></span>
        <strong>One Video Player</strong>
        <small>Viewer chooses a language</small>
      </div>
      <div className="diagram-caption"><Languages size={14} /> Audio tracks are switched independently</div>
    </div>
  )
}
