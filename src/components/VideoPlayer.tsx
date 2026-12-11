import {
  AlertCircle,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { AudioLanguageSelector } from './AudioLanguageSelector'
import { useHlsPlayer } from '../hooks/useHlsPlayer'

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const minutes = Math.floor(seconds / 60)
  const remaining = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${minutes}:${remaining}`
}

export function VideoPlayer({ source }: { source: string }) {
  const {
    videoRef,
    audioTracks,
    selectedTrack,
    status,
    error,
    isNativeHls,
    selectTrack,
    retry,
  } = useHlsPlayer(source)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [controlError, setControlError] = useState<string | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onTime = () => setCurrentTime(video.currentTime)
    const onDuration = () => setDuration(video.duration)
    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('timeupdate', onTime)
    video.addEventListener('durationchange', onDuration)
    return () => {
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('durationchange', onDuration)
    }
  }, [videoRef])

  const togglePlayback = async () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      try {
        await video.play()
        setControlError(null)
      } catch {
        setControlError('Playback was blocked by the browser. Use the play control to try again.')
      }
    } else {
      video.pause()
    }
  }

  const toggleFullscreen = async () => {
    const video = videoRef.current
    if (!video) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await video.parentElement?.requestFullscreen()
      }
      setControlError(null)
    } catch {
      setControlError('Fullscreen mode is not available in this browser.')
    }
  }

  const seek = (value: number) => {
    const video = videoRef.current
    if (video && Number.isFinite(video.duration)) video.currentTime = value
  }

  return (
    <div className="player-shell">
      <div className="video-frame">
        <video
          ref={videoRef}
          className="video-element"
          playsInline
          preload="metadata"
          aria-label="Introduction to Sustainable Agriculture"
        />
        {status === 'loading' && (
          <div className="player-overlay" role="status">
            <span className="loading-spinner" />
            <span>Loading HLS stream…</span>
          </div>
        )}
        {status === 'error' && (
          <div className="player-overlay player-error" role="alert">
            <span className="error-icon"><AlertCircle size={23} /></span>
            <strong>Stream not ready</strong>
            <span>{error}</span>
            <p>Add the source media and generate HLS to start playback.</p>
            <button className="retry-button" type="button" onClick={retry}>
              <RotateCcw size={15} /> Retry stream
            </button>
          </div>
        )}
        {status === 'ready' && !playing && (
          <button
            type="button"
            className="center-play"
            aria-label="Play video"
            onClick={togglePlayback}
          >
            <Play size={26} fill="currentColor" />
          </button>
        )}
        {status === 'ready' && (
          <div className="player-controls">
            <div className="seek-row">
              <input
                className="seek-slider"
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                aria-label="Seek video"
                style={{ '--seek-progress': `${duration ? (currentTime / duration) * 100 : 0}%` } as React.CSSProperties}
                onChange={(event) => seek(Number(event.target.value))}
              />
            </div>
            <div className="controls-row">
              <div className="controls-left">
                <button
                  type="button"
                  className="control-button"
                  aria-label={playing ? 'Pause video' : 'Play video'}
                  onClick={togglePlayback}
                >
                  {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                </button>
                <div className="volume-control">
                  <button
                    type="button"
                    className="control-button"
                    aria-label={volume === 0 ? 'Unmute' : 'Mute'}
                    onClick={() => {
                      const nextVolume = volume === 0 ? 1 : 0
                      setVolume(nextVolume)
                      if (videoRef.current) videoRef.current.volume = nextVolume
                    }}
                  >
                    {volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    aria-label="Volume"
                    onChange={(event) => {
                      const nextVolume = Number(event.target.value)
                      setVolume(nextVolume)
                      if (videoRef.current) videoRef.current.volume = nextVolume
                    }}
                  />
                </div>
                <span className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</span>
              </div>
              <div className="controls-right">
                <AudioLanguageSelector
                  tracks={audioTracks}
                  selectedTrack={selectedTrack}
                  onSelect={selectTrack}
                  disabled={status !== 'ready'}
                />
                {isNativeHls && audioTracks.length === 0 && (
                  <span className="native-track-note" title="This browser does not expose audio tracks">
                    Audio tracks unavailable
                  </span>
                )}
                <button
                  type="button"
                  className="control-button"
                  aria-label="Enter fullscreen"
                  onClick={() => void toggleFullscreen()}
                >
                  <Maximize size={17} />
                </button>
              </div>
            </div>
          </div>
        )}
        {controlError && (
          <div className="control-error" role="alert">
            {controlError}
          </div>
        )}
      </div>
    </div>
  )
}
