import { useCallback, useEffect, useRef, useState } from 'react'
import type Hls from 'hls.js'
import type { AudioLanguage, PlayerStatus } from '../types/media'

type NativeAudioTrack = {
  language: string
  label: string
  enabled: boolean
}

type NativeAudioTrackList = ArrayLike<NativeAudioTrack> & EventTarget

type UseHlsPlayerResult = {
  videoRef: React.RefObject<HTMLVideoElement | null>
  audioTracks: AudioLanguage[]
  selectedTrack: number
  status: PlayerStatus
  error: string | null
  isNativeHls: boolean
  selectTrack: (trackId: number) => void
  retry: () => void
}

function getNativeTracks(video: HTMLVideoElement): AudioLanguage[] {
  const nativeTracks = (video as HTMLVideoElement & {
    audioTracks?: NativeAudioTrackList
  }).audioTracks

  if (!nativeTracks) return []

  return Array.from(nativeTracks).map((track, id) => ({
    id,
    language: track.language || '',
    name: track.label || track.language || `Audio ${id + 1}`,
    label: track.label || track.language || `Audio ${id + 1}`,
    isDefault: track.enabled,
  }))
}

export function useHlsPlayer(source: string): UseHlsPlayerResult {
  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [audioTracks, setAudioTracks] = useState<AudioLanguage[]>([])
  const [selectedTrack, setSelectedTrack] = useState(-1)
  const [status, setStatus] = useState<PlayerStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [isNativeHls, setIsNativeHls] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    setStatus('loading')
    setError(null)
    setAudioTracks([])
    setSelectedTrack(-1)
    setIsNativeHls(false)

    let disposed = false
    let hls: Hls | null = null
    let cleanupNative: (() => void) | null = null

    const canPlayNativeHls = Boolean(
      video.canPlayType('application/vnd.apple.mpegurl'),
    )
    const attachNativeHls = () => {
      setIsNativeHls(true)

      const nativeTracks = (video as HTMLVideoElement & {
        audioTracks?: NativeAudioTrackList
      }).audioTracks
      const updateTracks = () => {
        const tracks = getNativeTracks(video)
        setAudioTracks(tracks)
        setSelectedTrack(tracks.find((track) => track.isDefault)?.id ?? -1)
      }
      const markReady = () => {
        setStatus('ready')
        updateTracks()
      }
      const handleError = () => {
        setStatus('error')
        setError(
          'The HLS playlist or a media segment could not be loaded. Check that the generated files exist and are being served.',
        )
      }

      video.addEventListener('loadedmetadata', markReady)
      video.addEventListener('error', handleError)
      video.addEventListener('loadeddata', updateTracks)
      video.addEventListener('durationchange', updateTracks)
      nativeTracks?.addEventListener('addtrack', updateTracks)
      nativeTracks?.addEventListener('removetrack', updateTracks)
      nativeTracks?.addEventListener('change', updateTracks)

      cleanupNative = () => {
        video.removeEventListener('loadedmetadata', markReady)
        video.removeEventListener('error', handleError)
        video.removeEventListener('loadeddata', updateTracks)
        video.removeEventListener('durationchange', updateTracks)
        nativeTracks?.removeEventListener('addtrack', updateTracks)
        nativeTracks?.removeEventListener('removetrack', updateTracks)
        nativeTracks?.removeEventListener('change', updateTracks)
        video.removeAttribute('src')
        video.load()
      }

      video.src = source
    }

    import('hls.js')
      .then(({ default: HlsConstructor }) => {
        if (disposed) return
        if (!HlsConstructor.isSupported()) {
          if (canPlayNativeHls) {
            attachNativeHls()
            return
          }
          setStatus('error')
          setError('This browser does not support HLS playback.')
          return
        }

        hls = new HlsConstructor()
        hlsRef.current = hls

        hls.on(HlsConstructor.Events.AUDIO_TRACKS_UPDATED, (_event, data) => {
          const tracks = data.audioTracks.map((track, id) => ({
            id,
            language: track.lang || '',
            name: track.name || track.lang || `Audio ${id + 1}`,
            label: track.name || track.lang || `Audio ${id + 1}`,
            isDefault: track.default,
          }))
          setAudioTracks(tracks)
          setSelectedTrack(hls?.audioTrack ?? -1)
        })

        hls.on(HlsConstructor.Events.AUDIO_TRACK_SWITCHED, (_event, data) => {
          setSelectedTrack(data.id)
        })

        hls.on(HlsConstructor.Events.MANIFEST_PARSED, () => {
          setStatus('ready')
          setError(null)
        })

        hls.on(HlsConstructor.Events.ERROR, (_event, data) => {
          if (!data.fatal || !hls) return

          hls.destroy()
          hlsRef.current = null
          setStatus('error')
          setError(
            data.type === HlsConstructor.ErrorTypes.NETWORK_ERROR
              ? 'The HLS playlist or a media segment could not be loaded. Check that the generated files exist and are being served.'
              : data.type === HlsConstructor.ErrorTypes.MEDIA_ERROR
                ? 'The media format could not be decoded by this browser.'
                : 'An unrecoverable HLS playback error occurred.',
          )
        })

        hls.loadSource(source)
        hls.attachMedia(video)
      })
      .catch(() => {
        if (disposed) return
        if (canPlayNativeHls) {
          attachNativeHls()
          return
        }
        setStatus('error')
        setError('The HLS playback library could not be loaded.')
      })

    return () => {
      disposed = true
      cleanupNative?.()
      hls?.destroy()
      if (hlsRef.current === hls) hlsRef.current = null
    }
  }, [source, reloadKey])

  const selectTrack = useCallback(
    (trackId: number) => {
      const video = videoRef.current
      if (!video || !audioTracks.some((track) => track.id === trackId)) {
        setError('That audio track is not available in the current HLS stream.')
        return
      }

      const currentTime = video.currentTime
      try {
        if (hlsRef.current) {
          hlsRef.current.audioTrack = trackId
        } else if (isNativeHls) {
          const nativeTracks = (
            video as HTMLVideoElement & { audioTracks?: NativeAudioTrackList }
          ).audioTracks
          if (!nativeTracks?.[trackId]) {
            setError(
              'This browser does not expose controllable HLS audio tracks. Try a browser with HLS.js support, such as Chrome or Firefox.',
            )
            return
          }
          for (let index = 0; index < nativeTracks.length; index += 1) {
            nativeTracks[index].enabled = index === trackId
          }
        } else {
          setError('The audio track cannot be changed while the player is unavailable.')
          return
        }

        if (video.currentTime !== currentTime) video.currentTime = currentTime
        setSelectedTrack(trackId)
        setError(null)
      } catch {
        setError('The audio track could not be changed. Playback position was preserved.')
        if (Number.isFinite(currentTime)) video.currentTime = currentTime
      }
    },
    [audioTracks, isNativeHls],
  )

  const retry = useCallback(() => setReloadKey((key) => key + 1), [])

  return {
    videoRef,
    audioTracks,
    selectedTrack,
    status,
    error,
    isNativeHls,
    selectTrack,
    retry,
  }
}
