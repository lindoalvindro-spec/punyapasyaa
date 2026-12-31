import React, { useState, useRef, useEffect } from 'react';
import {
  Play, Pause, RotateCcw, Heart,
  Volume2, VolumeX, Disc, ChevronUp, ChevronDown, ExternalLink, Music2
} from 'lucide-react';
import gsap from 'gsap';

// ─── 🎵 Official Track Config (Ten2Five - Hanya Untukmu, GP Records) ───
// Jika nanti punya file MP3 sendiri, isi audioSrc (contoh: '/lagu-pasya.mp3')
// untuk memakai pemutar audio lokal secara langsung.
const TRACK_CONFIG = {
  title: 'Hanya Untukmu',
  artist: 'Ten2Five',
  youtubeId: 'Qqj3cjw5uGo', // GP Records — Official Audio Lyric
  youtubeUrl: 'https://www.youtube.com/watch?v=Qqj3cjw5uGo',
  coverSrc: 'https://i.ytimg.com/vi/Qqj3cjw5uGo/hqdefault.jpg',
  coverFallback: '/pasya-1.jpg',
  audioSrc: '',
};

let ytApiPromise = null;
function loadYouTubeAPI() {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

export default function SpotifyPlayer({ autoPlay = false }) {
  const hasLocalAudio = Boolean(TRACK_CONFIG.audioSrc);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [liked, setLiked] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(autoPlay);
  const [ytReady, setYtReady] = useState(false);
  const [ytError, setYtError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const audioRef = useRef(null);
  const ytHostRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const containerRef = useRef(null);
  const pendingPlayRef = useRef(false);
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // Sync player dock visibility on autoPlay trigger (after puzzle)
  useEffect(() => {
    if (autoPlay) {
      setPlayerOpen(true);
      if (hasLocalAudio) {
        setPlaying(true);
      } else {
        pendingPlayRef.current = true;
      }
    }
  }, [autoPlay, hasLocalAudio]);

  // Subtle entrance animation
  useEffect(() => {
    if (containerRef.current) {
      gsap.fromTo(containerRef.current,
        { opacity: 0, y: 20, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }
      );
    }
  }, []);

  // Initialize official YouTube IFrame Player once playerOpen is true
  useEffect(() => {
    if (hasLocalAudio || !playerOpen || ytPlayerRef.current) return;

    let cancelled = false;
    loadYouTubeAPI()
      .then((YT) => {
        if (cancelled || !ytHostRef.current || ytPlayerRef.current) return;
        ytPlayerRef.current = new YT.Player(ytHostRef.current, {
          videoId: TRACK_CONFIG.youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: pendingPlayRef.current ? 1 : 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              setYtReady(true);
              setDuration(ev.target.getDuration() || 0);
              if (mutedRef.current) ev.target.mute();
              if (pendingPlayRef.current) {
                ev.target.playVideo();
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              // YT.PlayerState: 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              if (ev.data === 1) {
                setPlaying(true);
                setYtError(false);
                pendingPlayRef.current = false;
                setDuration(ev.target.getDuration() || 0);
              } else if (ev.data === 2 || ev.data === 0) {
                setPlaying(false);
              }
            },
            onError: () => {
              if (!cancelled) {
                setYtError(true);
                setPlaying(false);
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setYtError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [hasLocalAudio, playerOpen]);

  // Cleanup YouTube player on unmount
  useEffect(() => {
    return () => {
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
    };
  }, []);

  // Poll YouTube playback progress while playing
  useEffect(() => {
    if (hasLocalAudio || !ytReady || !playing) return;
    const id = setInterval(() => {
      const p = ytPlayerRef.current;
      if (p && typeof p.getCurrentTime === 'function') {
        const cur = p.getCurrentTime() || 0;
        const dur = p.getDuration() || duration || 0;
        setCurrentTime(cur);
        setDuration(dur);
        if (dur > 0) setProgress((cur / dur) * 100);
      }
    }, 500);
    return () => clearInterval(id);
  }, [hasLocalAudio, ytReady, playing, duration]);

  // Local audio controls (when audioSrc is supplied)
  useEffect(() => {
    if (!hasLocalAudio || !audioRef.current) return;
    if (playing) {
      audioRef.current.play().catch(() => setPlaying(false));
    } else {
      audioRef.current.pause();
    }
  }, [hasLocalAudio, playing]);

  useEffect(() => {
    if (hasLocalAudio && audioRef.current) {
      audioRef.current.muted = muted;
    } else if (ytPlayerRef.current && ytReady) {
      if (muted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
  }, [hasLocalAudio, muted, ytReady]);

  const togglePlay = (e) => {
    if (e) e.stopPropagation();
    if (hasLocalAudio) {
      setPlaying((v) => !v);
      return;
    }
    if (!playerOpen) {
      pendingPlayRef.current = true;
      setPlayerOpen(true);
      setExpanded(true);
      return;
    }
    const p = ytPlayerRef.current;
    if (p && ytReady) {
      if (playing) {
        p.pauseVideo();
      } else {
        p.playVideo();
      }
    } else {
      pendingPlayRef.current = true;
      setExpanded(true);
    }
  };

  const restartSong = (e) => {
    if (e) e.stopPropagation();
    if (hasLocalAudio && audioRef.current) {
      audioRef.current.currentTime = 0;
      setPlaying(true);
      return;
    }
    const p = ytPlayerRef.current;
    if (p && ytReady) {
      p.seekTo(0, true);
      p.playVideo();
    }
  };

  const handleSeek = (e) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = ratio * duration;
    if (hasLocalAudio && audioRef.current) {
      audioRef.current.currentTime = targetTime;
    } else if (ytPlayerRef.current && ytReady) {
      ytPlayerRef.current.seekTo(targetTime, true);
    }
    setCurrentTime(targetTime);
    setProgress(ratio * 100);
  };

  const handleToggleExpand = () => {
    if (!playerOpen) setPlayerOpen(true);
    setExpanded((v) => !v);
  };

  const formatTime = (time) => {
    if (isNaN(time) || !time) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const formatRemaining = (cur, total) => {
    if (isNaN(total) || !total) return '-0:00';
    const rem = Math.max(0, total - cur);
    return `-${formatTime(rem)}`;
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed', bottom: 14, left: 0, right: 0, margin: '0 auto',
        zIndex: 99999, width: '92%', maxWidth: 404,
        display: 'flex', justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      {/* Optional Local MP3 Audio Element */}
      {hasLocalAudio && (
        <audio
          ref={audioRef}
          src={TRACK_CONFIG.audioSrc}
          preload="metadata"
          onTimeUpdate={() => {
            if (!audioRef.current) return;
            const c = audioRef.current.currentTime;
            const d = audioRef.current.duration || 0;
            setCurrentTime(c);
            setDuration(d);
            if (d > 0) setProgress((c / d) * 100);
          }}
          onLoadedMetadata={() => {
            if (audioRef.current) setDuration(audioRef.current.duration || 0);
          }}
          onEnded={() => setPlaying(false)}
        />
      )}

      {/* Sleek Floating Player Card (keeps official YouTube iframe cleanly visible) */}
      <div
        style={{
          pointerEvents: 'auto',
          width: expanded || playerOpen ? '100%' : 'auto',
          background: 'rgba(18, 18, 18, 0.94)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: expanded ? 22 : 20,
          padding: expanded ? '12px' : '7px 10px',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55), 0 0 20px rgba(29, 185, 84, 0.18)',
          color: '#ffffff',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          transition: 'all 0.25s ease',
          display: 'flex',
          flexDirection: 'column',
          gap: expanded ? 10 : 8,
        }}
      >
        {/* Official YouTube Player Box (visible & interactive when mounted) */}
        {!hasLocalAudio && playerOpen && (
          <div
            style={{
              width: expanded ? '100%' : 200,
              height: expanded ? 'auto' : 113,
              aspectRatio: '16 / 9',
              alignSelf: 'center',
              borderRadius: 12,
              overflow: 'hidden',
              background: '#000',
              border: '1px solid rgba(255,255,255,0.12)',
              display: expanded ? 'block' : (playing ? 'block' : 'none'),
            }}
          >
            <div ref={ytHostRef} style={{ width: '100%', height: '100%' }} />
          </div>
        )}

        {/* Main Compact Bar (always shown) */}
        <div
          onClick={handleToggleExpand}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          {/* Album Cover / Disc */}
          <div
            style={{
              width: 38, height: 38, borderRadius: expanded ? 10 : '50%',
              overflow: 'hidden', flexShrink: 0, position: 'relative',
              background: '#282828', border: '1.5px solid #1DB954',
            }}
          >
            <img
              src={TRACK_CONFIG.coverSrc}
              alt={TRACK_CONFIG.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={(e) => { e.currentTarget.src = TRACK_CONFIG.coverFallback; }}
            />
            {playing && (
              <div
                className="anim-spin"
                style={{
                  position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.32)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Disc size={16} color="#1DB954" />
              </div>
            )}
          </div>

          {/* Song Metadata */}
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            <div
              style={{
                fontSize: '0.84rem', fontWeight: 700, color: '#fff',
                lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >
              {TRACK_CONFIG.title}
            </div>
            <div
              style={{
                fontSize: '0.68rem', color: playing ? '#1DB954' : '#b3b3b3', fontWeight: 600,
                display: 'flex', alignItems: 'center', gap: 4, marginTop: 2,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >
              <Music2 size={11} />
              {ytError
                ? 'Klik ikon YouTube untuk putar'
                : `${TRACK_CONFIG.artist} · ${playing ? 'Sedang diputar' : 'Ketuk ▶ untuk putar'}`}
            </div>
          </div>

          {/* Like button (expanded only to keep pill tidy) */}
          {expanded && (
            <button
              onClick={(e) => { e.stopPropagation(); setLiked((v) => !v); }}
              style={{
                background: 'none', border: 'none', color: liked ? '#1DB954' : '#b3b3b3',
                cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center',
              }}
              title="Suka"
            >
              <Heart size={17} fill={liked ? '#1DB954' : 'none'} />
            </button>
          )}

          {/* Play / Pause Button */}
          <button
            onClick={togglePlay}
            style={{
              width: 32, height: 32, borderRadius: '50%', border: 'none',
              background: '#ffffff', color: '#000000',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', flexShrink: 0,
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
            }}
            title={playing ? 'Jeda' : 'Putar'}
          >
            {playing
              ? <Pause size={14} fill="#000" />
              : <Play size={14} fill="#000" style={{ marginLeft: 1 }} />}
          </button>

          {/* Expand / Minimize Chevron */}
          <div style={{ color: '#b3b3b3', display: 'flex', alignItems: 'center', padding: '0 2px' }}>
            {expanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </div>
        </div>

        {/* Expanded Controls & Progress */}
        {expanded && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 2 }}>
            {/* Progress Bar */}
            <div>
              <div
                onClick={handleSeek}
                style={{
                  height: 4, background: '#4d4d4d', borderRadius: 4,
                  cursor: duration ? 'pointer' : 'default', overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progress}%`, height: '100%', borderRadius: 4,
                    background: '#1DB954', transition: 'width 0.2s linear',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex', justifyContent: 'space-between',
                  fontSize: '0.62rem', color: '#b3b3b3', marginTop: 3, fontWeight: 500,
                }}
              >
                <span>{formatTime(currentTime)}</span>
                <span>{formatRemaining(currentTime, duration)}</span>
              </div>
            </div>

            {/* Extra Action Row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  onClick={restartSong}
                  style={{
                    background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 20,
                    color: '#fff', cursor: 'pointer', padding: '5px 10px',
                    display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', fontWeight: 600,
                  }}
                >
                  <RotateCcw size={12} /> Ulang
                </button>
                <button
                  onClick={() => setMuted((v) => !v)}
                  style={{
                    background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 20,
                    color: muted ? '#1DB954' : '#fff', cursor: 'pointer', padding: '5px 10px',
                    display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', fontWeight: 600,
                  }}
                >
                  {muted ? <VolumeX size={12} /> : <Volume2 size={12} />} {muted ? 'Muted' : 'Suara'}
                </button>
              </div>

              <a
                href={TRACK_CONFIG.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#1DB954', fontSize: '0.68rem', fontWeight: 700,
                  textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4,
                }}
              >
                YouTube <ExternalLink size={12} />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
