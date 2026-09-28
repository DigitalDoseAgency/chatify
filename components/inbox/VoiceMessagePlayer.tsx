"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";

interface VoiceMessagePlayerProps {
  src: string;
  duration?: number | null;
  isOutbound?: boolean;
}

function formatDuration(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  src,
  duration: initialDuration,
  isOutbound = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(initialDuration || 0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Sync initial duration if passed as prop
  useEffect(() => {
    if (initialDuration && initialDuration > 0) {
      setDuration(initialDuration);
    }
  }, [initialDuration]);

  // Handle Play / Pause toggle
  const togglePlayPause = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error("Audio playback error:", err);
      }
    }
  };

  // Speed toggle: 1x -> 1.5x -> 2x -> 1x
  const handleToggleSpeed = () => {
    const rates = [1, 1.5, 2];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    const nextRate = rates[nextIdx];
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  // Click on progress bar to seek
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !progressBarRef.current || duration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const fraction = clickX / rect.width;
    const newTime = fraction * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const onLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      if (!isNaN(audioDuration) && isFinite(audioDuration) && audioDuration > 0) {
        setDuration(Math.round(audioDuration));
      }
      setIsLoaded(true);
      setLoadError(false);
    }
  };

  const onTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const onEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  const onError = () => {
    setLoadError(true);
    setIsPlaying(false);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="w-full min-w-[240px] max-w-[320px] py-1 select-none">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onEnded={onEnded}
        onError={onError}
      />

      <div className="flex items-center gap-3">
        {/* Play/Pause Button */}
        <button
          type="button"
          onClick={togglePlayPause}
          disabled={loadError}
          title={isPlaying ? "Pause" : "Play"}
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-xs transition-transform active:scale-95 cursor-pointer ${
            loadError
              ? "bg-slate-200 text-slate-400 cursor-not-allowed"
              : isOutbound
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-emerald-600 hover:bg-emerald-700 text-white"
          }`}
        >
          {isPlaying ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="5" width="4" height="14" rx="1.5" />
              <rect x="14" y="5" width="4" height="14" rx="1.5" />
            </svg>
          ) : (
            <svg className="w-5 h-5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M7 6v12l10-6L7 6z" />
            </svg>
          )}
        </button>

        {/* Audio Track & Scrubber Area */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          {/* Progress bar / interactive scrub track */}
          <div
            ref={progressBarRef}
            onClick={handleSeek}
            className="h-6 flex items-center cursor-pointer group py-2"
          >
            <div className="h-1.5 w-full bg-slate-300/70 rounded-full relative overflow-hidden">
              <div
                className={`h-full transition-all duration-75 rounded-full ${
                  isOutbound ? "bg-emerald-600" : "bg-emerald-600"
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Time Display & Speed Toggle */}
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mt-[-2px]">
            <span>{formatDuration(isPlaying || currentTime > 0 ? currentTime : duration)}</span>

            <div className="flex items-center gap-1.5">
              {/* Playback speed multiplier button */}
              <button
                type="button"
                onClick={handleToggleSpeed}
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200/70 hover:bg-slate-300/70 text-slate-700 transition-colors cursor-pointer"
                title="Playback Speed"
              >
                {playbackRate}x
              </button>

              {/* Mic Indicator Icon */}
              <span title="WhatsApp Voice Note" className="text-xs opacity-70 flex items-center text-slate-500">
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                  <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-rose-600 bg-rose-50 px-2 py-1 rounded">
          <span>Failed to load audio</span>
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            download
            className="underline font-semibold ml-2 hover:text-rose-800"
          >
            Download
          </a>
        </div>
      )}
    </div>
  );
};
