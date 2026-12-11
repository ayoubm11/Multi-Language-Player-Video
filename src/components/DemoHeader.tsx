import { AudioLines, Clapperboard } from 'lucide-react'

export function DemoHeader() {
  return (
    <header className="site-header">
      <a className="brand" href="#top" aria-label="Multi-Language Player home">
        <span className="brand-icon"><Clapperboard size={21} strokeWidth={2.2} /></span>
        <span className="brand-name">Multi-Language Player</span>
      </a>
      <div className="header-meta">
        <span className="demo-badge"><span />Technical Demo</span>
        <span className="header-divider" />
        <span className="stream-label"><AudioLines size={15} />HLS Multi-Audio Streaming</span>
      </div>
    </header>
  )
}
