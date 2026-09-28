"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ExclamationTriangleIcon, StopIcon, XMarkIcon } from "./icons";

interface VoiceRecorderProps {
  onSendAudio: (blob: Blob, durationSeconds: number, mimeType: string) => Promise<void>;
  onCancel: () => void;
  disabled?: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  onSendAudio,
  onCancel,
  disabled = false,
}) => {
  const [recordingState, setRecordingState] = useState<"recording" | "preview">("recording");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mimeTypeRef = useRef<string>("audio/ogg");

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Start recording on mount
  useEffect(() => {
    let isCancelled = false;

    async function startRecording() {
      try {
        setErrorMessage(null);
        chunksRef.current = [];

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("Audio recording is not supported in this browser.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Select optimal supported audio MIME type
        const preferredTypes = [
          "audio/ogg; codecs=opus",
          "audio/ogg",
          "audio/mp4",
          "audio/webm; codecs=opus",
          "audio/webm",
        ];

        let selectedType = "";
        for (const type of preferredTypes) {
          if (MediaRecorder.isTypeSupported(type)) {
            selectedType = type;
            break;
          }
        }

        mimeTypeRef.current = selectedType || "audio/ogg";

        const recorder = new MediaRecorder(stream, selectedType ? { mimeType: selectedType } : undefined);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunksRef.current.push(e.data);
          }
        };

        recorder.onstop = () => {
          const finalMime = mimeTypeRef.current || "audio/ogg";
          const blob = new Blob(chunksRef.current, { type: finalMime });
          setAudioBlob(blob);
          const url = URL.createObjectURL(blob);
          setAudioUrl(url);
          setRecordingState("preview");

          // Stop all audio hardware tracks
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
          }
        };

        recorder.start(250); // collect 250ms chunks

        // Start timer
        setTimerSeconds(0);
        timerIntervalRef.current = setInterval(() => {
          setTimerSeconds((prev) => prev + 1);
        }, 1000);
      } catch (err: unknown) {
        console.error("Microphone access error:", err);
        const msg =
          err instanceof Error
            ? err.name === "NotAllowedError" || err.name === "PermissionDeniedError"
              ? "Microphone access was denied. Please allow microphone permissions in your browser."
              : err.message
            : "Could not access microphone.";
        setErrorMessage(msg);
      }
    }

    startRecording();

    return () => {
      isCancelled = true;
    };
  }, []);

  const handleStopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCancel = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    onCancel();
  };

  const handleTogglePlay = () => {
    if (!previewAudioRef.current || !audioUrl) return;

    if (isPlaying) {
      previewAudioRef.current.pause();
      setIsPlaying(false);
    } else {
      previewAudioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (!previewAudioRef.current) return;
    const current = previewAudioRef.current.currentTime;
    const duration = previewAudioRef.current.duration || timerSeconds || 1;
    setPlaybackProgress((current / duration) * 100);
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setPlaybackProgress(0);
  };

  const handleSend = async () => {
    if (!audioBlob || sending || disabled) return;
    setSending(true);
    try {
      await onSendAudio(
        audioBlob,
        Math.max(1, timerSeconds),
        mimeTypeRef.current || "audio/ogg"
      );
    } catch (err) {
      console.error("Failed to send voice note:", err);
      setErrorMessage("Failed to send voice note. Please try again.");
      setSending(false);
    }
  };

  // If permission error
  if (errorMessage) {
    return (
      <div className="flex items-center justify-between gap-3 p-2 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 animate-in fade-in">
        <div className="flex items-center gap-2">
          <ExclamationTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg cursor-pointer transition-colors shrink-0 text-xs"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 animate-in fade-in transition-all">
      {/* Hidden audio element for preview */}
      {audioUrl && (
        <audio
          ref={previewAudioRef}
          src={audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleAudioEnded}
          className="hidden"
        />
      )}

      {recordingState === "recording" ? (
        /* Recording Controls */
        <>
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Live Pulsing Red Dot */}
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600" />
            </span>

            {/* Timer */}
            <span className="font-mono text-xs sm:text-sm font-bold text-slate-800 tracking-wider">
              {formatDuration(timerSeconds)}
            </span>

            {/* Recording Animated Wave Simulation */}
            <div className="hidden xs:flex items-center gap-0.5 h-4 px-1">
              <span className="w-0.5 h-2 bg-rose-500 rounded-full animate-pulse" />
              <span className="w-0.5 h-4 bg-rose-500 rounded-full animate-pulse delay-75" />
              <span className="w-0.5 h-3 bg-rose-500 rounded-full animate-pulse delay-150" />
              <span className="w-0.5 h-5 bg-rose-500 rounded-full animate-pulse delay-100" />
              <span className="w-0.5 h-2 bg-rose-500 rounded-full animate-pulse" />
            </div>

            <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
              Recording voice note...
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Cancel Button */}
            <button
              type="button"
              onClick={handleCancel}
              title="Cancel recording"
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>

            {/* Stop & Preview Button */}
            <button
              type="button"
              onClick={handleStopRecording}
              title="Stop & review recording"
              className="h-9 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <StopIcon className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </>
      ) : (
        /* Preview & Send Controls */
        <>
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Play/Pause Button */}
            <button
              type="button"
              onClick={handleTogglePlay}
              className="w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-2xs cursor-pointer transition-colors"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Scrubbable Progress Bar */}
            <div className="flex-1 max-w-xs flex flex-col justify-center gap-1">
              <div
                className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden cursor-pointer relative"
                onClick={(e) => {
                  if (!previewAudioRef.current) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const ratio = Math.max(0, Math.min(1, clickX / rect.width));
                  previewAudioRef.current.currentTime =
                    ratio * (previewAudioRef.current.duration || timerSeconds);
                }}
              >
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${playbackProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>
                  {previewAudioRef.current
                    ? formatDuration(previewAudioRef.current.currentTime)
                    : "00:00"}
                </span>
                <span>{formatDuration(timerSeconds)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Discard Recording */}
            <button
              type="button"
              onClick={handleCancel}
              disabled={sending}
              title="Discard recording"
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>

            {/* Send Audio Button */}
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || disabled}
              className="h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all"
              title="Send voice note"
            >
              {sending ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
                  </svg>
                  <span>Send</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
