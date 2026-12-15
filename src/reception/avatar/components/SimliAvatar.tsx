/**
 * SimliAvatar.tsx
 *
 * Live avatar: a hidden video receives the Simli stream, a canvas shows the
 * composited result, and an audio element plays Simli's synced speech. A still
 * portrait of the selected avatar is shown whenever the stream is not running.
 */

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { DEFAULT_CHROMA_KEY, type AvatarOption } from '../../../config/avatars';
import { fetchSimliToken } from '../../lib/simli/avatarApiClient';
import { createFrameRenderer, createKeyDetector } from '../../lib/simli/chromaKey';
import {
  SimliSession,
  type SessionStatus,
  type SimliClientLike,
  type SpeechResult,
} from '../../lib/simli/simliSession';

export interface SimliAvatarHandle {
  start(): void;
  stop(): void;
  sendAudio(pcm16: Uint8Array): void;
  speak(pcm16: Uint8Array): Promise<SpeechResult>;
  clearBuffer(): void;
  getStatus(): SessionStatus;
  whenReady(timeoutMs: number): Promise<boolean>;
}

export interface SimliAvatarProps {
  avatar: AvatarOption;
  muted?: boolean;
  onReady?: () => void;
  onError?: (message: string) => void;
  onStop?: () => void;
}

/** Frames between checks for the key colour, about once a second. */
const KEY_CHECK_FRAMES = 25;
/** Enough to smooth a small stream; beyond this each frame costs more than it shows. */
const MAX_PRESENT_WIDTH = 1152;

/** Copies the keyed frame onto the visible canvas at device resolution. */
function present(output: CanvasRenderingContext2D, keyed: HTMLCanvasElement, resize: boolean) {
  const canvas = output.canvas;
  if (resize || canvas.width < keyed.width) {
    // offsetWidth ignores transforms, so the size holds while the avatar moves.
    const scale = parseFloat(getComputedStyle(canvas).getPropertyValue('--stage-scale')) || 1;
    const shown = canvas.offsetWidth * scale * window.devicePixelRatio;
    const width = Math.round(Math.max(keyed.width, Math.min(shown, MAX_PRESENT_WIDTH)));
    const height = Math.round((width * keyed.height) / keyed.width);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }
  output.imageSmoothingEnabled = true;
  output.imageSmoothingQuality = 'high';
  output.clearRect(0, 0, canvas.width, canvas.height);
  output.drawImage(keyed, 0, 0, canvas.width, canvas.height);
}

/** How long a tab can be hidden before the (billed) session is closed. */
const HIDDEN_GRACE_MS = 10_000;

export const SimliAvatar = forwardRef<SimliAvatarHandle, SimliAvatarProps>(function SimliAvatar(
  { avatar, muted = false, onReady, onError, onStop },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<SessionStatus>('idle');
  const [aspect, setAspect] = useState(1);
  const [portraitFailed, setPortraitFailed] = useState(false);
  /** Whether the stream really has the key colour behind it. */
  const [keyDetected, setKeyDetected] = useState(false);

  const avatarIdRef = useRef(avatar.id);
  avatarIdRef.current = avatar.id;
  const callbacksRef = useRef({ onReady, onError, onStop });
  callbacksRef.current = { onReady, onError, onStop };

  const sessionRef = useRef<SimliSession | null>(null);
  if (!sessionRef.current) {
    sessionRef.current = new SimliSession(
      {
        fetchToken: fetchSimliToken,
        // SimliClient connects from its constructor, so build it only when starting.
        createClient: async (token) => {
          const { SimliClient, LogLevel } = await import('simli-client');
          const video = videoRef.current;
          const audio = audioRef.current;
          if (!video || !audio) throw new Error('Avatar is not mounted');
          // LogLevel.ERROR: the default logs every server message.
          return new SimliClient(token, video, audio, null, LogLevel.ERROR) as unknown as SimliClientLike;
        },
        disposeClient: (client) => {
          // The SDK creates an AudioContext per client and never closes it.
          const { audioContext } = client as unknown as { audioContext?: AudioContext };
          audioContext?.close().catch(() => {});
        },
        mediaTime: () => videoRef.current?.currentTime ?? 0,
        isHidden: () => document.hidden,
      },
      {
        onStatus: setStatus,
        onReady: () => {
          audioRef.current?.play().catch(() => {});
          callbacksRef.current.onReady?.();
        },
        onError: (message) => {
          console.warn('[SimliAvatar] Falling back to the portrait:', message);
          callbacksRef.current.onError?.(message);
        },
        onStop: () => callbacksRef.current.onStop?.(),
      }
    );
  }
  const session = sessionRef.current;

  useImperativeHandle(
    ref,
    () => ({
      start: () => session.start(avatarIdRef.current),
      stop: () => session.stop(),
      sendAudio: (pcm16) => void session.sendAudio(pcm16),
      speak: (pcm16) => session.speak(pcm16),
      clearBuffer: () => session.clearBuffer(),
      getStatus: () => session.getStatus(),
      whenReady: (timeoutMs) => session.whenReady(timeoutMs),
    }),
    [session]
  );

  useEffect(() => () => session.stop(), [session]);

  // Switching avatar ends the current session and opens one with a fresh token.
  useEffect(() => {
    setPortraitFailed(false);
    if (session.isActive()) session.start(avatar.id);
  }, [avatar.id, session]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resume = false;
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.hidden) {
        timer = setTimeout(() => {
          resume = session.isActive();
          session.stop();
        }, HIDDEN_GRACE_MS);
      } else if (resume) {
        resume = false;
        session.start(avatarIdRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session]);

  // Composite frames only while the stream is live.
  const chromaKey = JSON.stringify(avatar.keyed ? { ...DEFAULT_CHROMA_KEY, ...avatar.chromaKey } : null);
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (status !== 'live' || !video || !canvas) return;
    const settings = JSON.parse(chromaKey);
    // Keyed at the stream's own size, then drawn once, smoothly, at the size it is
    // seen. Letting CSS stretch the small canvas made the cut-out edge jagged.
    const keyed = document.createElement('canvas');
    const renderer = createFrameRenderer(keyed, settings);
    const output = canvas.getContext('2d');
    if (!renderer || !output) return;
    const detectKey = settings && createKeyDetector(settings);
    let drawn = 0;

    // Draw once per decoded frame where the browser can tell us about them.
    const perVideoFrame = 'requestVideoFrameCallback' in video;
    const schedule = () =>
      perVideoFrame ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
    let frame = 0;
    const loop = () => {
      if (video.readyState >= 2) {
        if (detectKey && drawn++ % KEY_CHECK_FRAMES === 0) {
          const detected = detectKey(video);
          renderer.setKeying(detected);
          setKeyDetected(detected);
        }
        renderer.draw(video);
        if (keyed.width && video.videoWidth) present(output, keyed, drawn === 1 || drawn % KEY_CHECK_FRAMES === 0);
        if (!detectKey) drawn++;
        if (video.videoHeight) setAspect(video.videoWidth / video.videoHeight);
      }
      frame = schedule();
    };

    // Moving the element between kiosk layouts can pause it, and a paused video
    // delivers no frames, so resume on the event rather than from the loop.
    const audio = audioRef.current;
    const resume = (element: HTMLMediaElement) => () => void element.play().catch(() => {});
    const resumeVideo = resume(video);
    const resumeAudio = audio && resume(audio);
    video.addEventListener('pause', resumeVideo);
    if (audio && resumeAudio) audio.addEventListener('pause', resumeAudio);
    if (video.paused) resumeVideo();
    loop();

    return () => {
      video.removeEventListener('pause', resumeVideo);
      if (audio && resumeAudio) audio.removeEventListener('pause', resumeAudio);
      if (perVideoFrame) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, [status, chromaKey, avatar.id]);

  const live = status === 'live';
  // Feather every edge unless the background is actually being removed.
  const maskClass = avatar.keyed && keyDetected ? '' : 'simli-mask-soft';
  const portraitMask = avatar.keyed ? '' : 'simli-mask-soft';

  return (
    <div className="simli-avatar" style={{ ['--ar' as string]: aspect }} data-status={status}>
      {/* Kept rendered (not display:none) so the browser keeps decoding frames. */}
      <video ref={videoRef} className="simli-source" autoPlay playsInline muted aria-hidden="true" />
      <audio ref={audioRef} autoPlay muted={muted} />

      <canvas
        // A canvas keeps its first context type, so each avatar gets its own.
        key={`${avatar.id}:${avatar.keyed}`}
        ref={canvasRef}
        className={`simli-frame ${maskClass}`}
        style={{ opacity: live ? 1 : 0 }}
        role="img"
        aria-label="Virtual receptionist"
      />

      {!live &&
        (portraitFailed ? (
          <div className="simli-frame simli-placeholder">
            <UserRound className="w-1/3 h-1/3" aria-hidden="true" />
          </div>
        ) : (
          <img
            className={`simli-frame ${portraitMask}`}
            src={avatar.thumbnail}
            alt="Virtual receptionist"
            onError={() => setPortraitFailed(true)}
          />
        ))}

      {status === 'loading' && (
        <div className="simli-status" role="status">
          <span className="simli-spinner" />
          Connecting…
        </div>
      )}
      {status === 'fallback' && (
        <div className="simli-status" role="status">
          Live avatar unavailable. Voice and touch still work.
        </div>
      )}
    </div>
  );
});
