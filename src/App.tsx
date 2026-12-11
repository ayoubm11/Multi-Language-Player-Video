import { ArrowDown, AudioLines, CheckCircle2, Clapperboard, Code2, Film, Info, Radio, Sparkles } from 'lucide-react'
import { ArchitectureDiagram } from './components/ArchitectureDiagram'
import { DemoHeader } from './components/DemoHeader'
import { VideoPlayer } from './components/VideoPlayer'
import { demo } from './data/demo'

const technologies = ['React', 'TypeScript', 'HLS.js', 'FFmpeg', 'HLS Streaming']

function App() {
  return (
    <div className="app-shell" id="top">
      <DemoHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> STREAMING, WITHOUT DUPLICATES</div>
            <h1>One video.<br /><span>Every language.</span></h1>
            <p>
              A closer look at how alternative audio tracks make global video
              experiences possible — with one video stream, not one video per language.
            </p>
            <a className="hero-link" href="#how-it-works">Explore the technology <ArrowDown size={15} /></a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-glow" />
            <div className="art-card art-card-back"><AudioLines size={22} /><span>Audio tracks</span><i>FR · EN · AR</i></div>
            <div className="art-card art-card-front">
              <div className="art-video"><Clapperboard size={36} /></div>
              <span>One video stream</span>
              <div className="art-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
            </div>
            <div className="art-chip"><Radio size={14} /> HLS</div>
          </div>
        </section>

        <section className="watch-section" aria-labelledby="video-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">THE DEMO</span>
              <h2 id="video-title">{demo.title}</h2>
              <p>{demo.description}</p>
            </div>
            <span className="category-chip"><Film size={14} />{demo.category}</span>
          </div>
          <VideoPlayer source={demo.streamUrl} />
          <div className="player-footnote">
            <span><span className="live-dot" /> HLS multi-audio</span>
            <span>Switch the audio language without restarting the video</span>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="section-heading section-heading-centered">
            <span className="section-kicker">UNDER THE HOOD</span>
            <h2>How Multi-Language Audio Works</h2>
            <p>One picture, separate soundtracks, seamlessly delivered together.</p>
          </div>
          <div className="how-grid">
            <div className="steps-list">
              <article className="step-card">
                <span className="step-number">01</span>
                <div><h3>One Video</h3><p>A single video rendition is shared by every language. No duplicated video files.</p></div>
              </article>
              <article className="step-card">
                <span className="step-number">02</span>
                <div><h3>Multiple Audio Tracks</h3><p>Each language has its own synchronized audio playlist, referenced by the HLS master playlist.</p></div>
              </article>
              <article className="step-card">
                <span className="step-number">03</span>
                <div><h3>Language Selection</h3><p>The player switches the active audio track while preserving the current playback position.</p></div>
              </article>
            </div>
            <ArchitectureDiagram />
          </div>
        </section>

        <section className="technology-section">
          <div className="technology-copy">
            <span className="section-kicker">BUILT FOR THE WEB</span>
            <h2>A small demo.<br />A powerful pattern.</h2>
            <p>Standards-based adaptive streaming, with real alternate audio renditions — not pre-rendered language variants.</p>
          </div>
          <div className="technology-details">
            <div className="tech-tags">
              {technologies.map((technology) => <span className="tech-tag" key={technology}><CheckCircle2 size={14} />{technology}</span>)}
            </div>
            <div className="insight-card">
              <span className="insight-icon"><Sparkles size={17} /></span>
              <p>Unlike generating 20 separate video files, this approach reuses the same video stream and delivers alternative audio tracks.</p>
            </div>
          </div>
        </section>

        <section className="setup-notice" aria-label="Media setup instructions">
          <Info size={17} />
          <p>
            <strong>Bring your own media:</strong> add <code>video.mp4</code>, <code>audio-fr.mp3</code>,
            <code> audio-en.mp3</code> and <code>audio-ar.mp3</code> to <code>public/media/source/</code>,
            then run <code>.\scripts\generate-hls.ps1</code>.
          </p>
          <Code2 size={17} className="notice-code-icon" />
        </section>
      </main>
      <footer className="site-footer">
        <span><Clapperboard size={16} /> Multi-Language Player</span>
        <span>Technical demo · HLS alternate audio</span>
      </footer>
    </div>
  )
}

export default App
