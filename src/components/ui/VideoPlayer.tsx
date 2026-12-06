'use client';

import React, { useState, useRef, useCallback, useEffect, useSyncExternalStore } from 'react';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    Maximize,
    Minimize,
    SkipBack,
    SkipForward,
    PictureInPicture
} from 'lucide-react';
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { Spinner } from "@/components/ui/Spinner";

const playbackRates = [0.5, 1, 1.25, 1.5, 2];

export interface VideoChapter {
    id: string;
    title: string;
    startTime: number;
    thumbnail?: string;
    cta?: {
        text: string;
        url: string;
        duration?: number; // How long to show it
    };
}

interface VideoPlayerProps {
    src: string;
    poster?: string;
    autoPlay?: boolean;
    muted?: boolean;
    loop?: boolean;
    className?: string;
    chapters?: VideoChapter[];
}

export function VideoPlayer({
    src,
    poster,
    autoPlay = false,
    muted = false,
    loop = false,
    className = '',
    chapters = []
}: VideoPlayerProps) {
    const t = useTranslations('Video');
    const { videoRef, containerRef, state, controls } = useVideoPlayer({
        src,
        autoPlay,
        muted,
        loop
    });

    const [showControls, setShowControls] = useState(true);
    const [hasFocusWithin, setHasFocusWithin] = useState(false);
    const [speedOpen, setSpeedOpen] = useState(false);
    const [containerElement, setContainerElement] = useState<HTMLDivElement | null>(null);
    const attachContainer = useCallback((element: HTMLDivElement | null) => {
        containerRef.current = element;
        setContainerElement(element);
    }, [containerRef]);
    const noopSubscribe = () => () => {};
    const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const speedOptionRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const controlsVisible = showControls || !state.isPlaying || hasFocusWithin;
    const duration = Number.isFinite(state.duration) ? Math.max(0, state.duration) : 0;

    const getMediaErrorMessage = (error: MediaError | null) => {
        if (!error) return "Unknown media error";

        switch (error.code) {
            case MediaError.MEDIA_ERR_ABORTED:
                return "Media playback was aborted.";
            case MediaError.MEDIA_ERR_NETWORK:
                return "A network error interrupted media playback.";
            case MediaError.MEDIA_ERR_DECODE:
                return "The video could not be decoded by the browser.";
            case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
                return "The video source format is not supported by the browser.";
            default:
                return error.message || "Unknown media error";
        }
    };

    // Format time helper
    const formatTime = useCallback((seconds: number) => {
        if (!Number.isFinite(seconds)) return "0:00";
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }, []);

    // Handle mouse movement to show/hide controls
    const handleMouseMove = useCallback(() => {
        setShowControls(true);

        if (controlsTimeoutRef.current) {
            clearTimeout(controlsTimeoutRef.current);
        }

        if (state.isPlaying) {
            controlsTimeoutRef.current = setTimeout(() => {
                if (!containerRef.current?.contains(document.activeElement)) setShowControls(false);
            }, 3000);
        }
    }, [state.isPlaying, containerRef, setShowControls]);

    const handleMouseLeave = useCallback(() => {
        if (state.isPlaying && !containerRef.current?.contains(document.activeElement)) {
            setShowControls(false);
        }
    }, [state.isPlaying, containerRef, setShowControls]);

    useEffect(() => {
        return () => {
            if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        };
    }, []);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Only handle if container is focused or fullscreen
            if (!containerRef.current?.contains(document.activeElement) && !state.isFullscreen) return;
            // Native controls own their keyboard activation and slider adjustment.
            if (e.target instanceof Element && e.target.closest('button, input, select, textarea, a[href]')) return;

            // Prevent default scrolling for Space/Arrows
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
                e.preventDefault();
            }

            switch (e.code) {
                case 'Space':
                    controls.togglePlay();
                    break;
                case 'ArrowLeft':
                    controls.seekRelative(-10);
                    break;
                case 'ArrowRight':
                    controls.seekRelative(10);
                    break;
                case 'ArrowUp':
                    controls.setVolume(state.volume + 0.1);
                    break;
                case 'ArrowDown':
                    controls.setVolume(state.volume - 0.1);
                    break;
                case 'KeyM':
                    controls.toggleMute();
                    break;
                case 'KeyF':
                    controls.toggleFullscreen();
                    break;
            }

            // Show controls on keyboard interaction
            handleMouseMove();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [controls, state.volume, state.isFullscreen, handleMouseMove, containerRef]);

    // Don't render if no src
    if (!src) return null;

    // Current Chapter & CTA Logic
    const currentChapter = chapters.slice().reverse().find(c => state.currentTime >= c.startTime);
    const _showCta = currentChapter?.cta && state.isPlaying && !state.isBuffering;

    return (
        <div
            ref={attachContainer}
            className={`@container/video-player relative group bg-brand-900 overflow-hidden outline-none ${className}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onPointerDown={() => setShowControls(true)}
            onFocusCapture={() => {
                setHasFocusWithin(true);
                setShowControls(true);
                if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
            }}
            onBlurCapture={event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setHasFocusWithin(false);
                }
            }}
            tabIndex={0}
            role="region"
            aria-label={t("player")}
        >
            <video
                ref={videoRef}
                className="w-full h-full object-contain"
                poster={poster}
                playsInline
                onClick={controls.togglePlay}
                muted={muted}
                loop={loop}
                onError={isClient ? (e) => {
                    const videoElement = e.currentTarget;
                    console.warn("Video element error:", {
                        message: getMediaErrorMessage(videoElement.error),
                        code: videoElement.error?.code,
                        src: videoElement.currentSrc || videoElement.src,
                        networkState: videoElement.networkState,
                        readyState: videoElement.readyState
                    });
                } : undefined}
            />

            <span role="status" className="sr-only">{state.isBuffering ? t("buffering") : null}</span>
            {state.isBuffering && (
                <div className="pointer-events-none absolute inset-x-0 top-0 flex h-6 items-center justify-center @lg/video-player:inset-0 @lg/video-player:h-auto">
                    <Spinner className="text-gold-500 @lg/video-player:size-12" />
                </div>
            )}

            {/* Center Play/Pause Overlay */}
            {!state.isPlaying && !state.isBuffering && <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
                <Button unstyled
                    type="button"
                    onClick={() => { containerRef.current?.focus(); controls.togglePlay(); }}
                    className={cn(
                        'w-16 h-16 rounded-full bg-brand-900/80 flex items-center justify-center text-white',
                        'pointer-events-auto hover:ring-2 hover:ring-gold-500 transition-all transform hover:scale-105'
                    )}
                    aria-label={t("play")}
                >
                    <Play className="w-8 h-8 fill-current ml-1" />
                </Button>
            </div>}

            {/* Control Bar */}
            <div
                data-video-controls
                inert={!controlsVisible}
                aria-hidden={!controlsVisible || undefined}
                className={cn(
                    'absolute bottom-0 left-0 right-0 bg-gradient-to-t from-brand-900/95 to-transparent px-4 pb-4 pt-12',
                    'transition-opacity duration-300 flex flex-col gap-2',
                    controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                )}
            >
                {/* Progress Bar */}
                <input type="range" min="0" max={duration} step="0.1"
                    value={Number.isFinite(state.currentTime) ? Math.min(Math.max(0, state.currentTime), duration) : 0}
                    disabled={duration === 0}
                    aria-label={t("seek")}
                    aria-valuetext={t("position", { current: formatTime(state.currentTime), duration: formatTime(duration) })}
                    onChange={event => controls.seek(Number(event.target.value))}
                    className="h-6 w-full cursor-pointer accent-gold-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-300" />

                {/* Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
                        {/* Play/Pause */}
                        <Button unstyled
                            type="button"
                            onClick={controls.togglePlay}
                            className="text-white hover:text-gold-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 rounded-lg p-1"
                            aria-label={t(state.isPlaying ? "pause" : "play")}
                        >
                            {state.isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
                        </Button>

                        {/* Volume */}
                        <div className="flex items-center gap-2 group/volume">
                            <Button unstyled
                                type="button"
                                onClick={controls.toggleMute}
                                className="text-white hover:text-gold-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 rounded-lg p-1"
                                aria-label={t(state.isMuted ? "unmute" : "mute")}
                            >
                                {state.isMuted || state.volume === 0 ? (
                                    <VolumeX className="w-6 h-6" />
                                ) : (
                                    <Volume2 className="w-6 h-6" />
                                )}
                            </Button>
                            <div className="w-16 sm:w-20">
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={state.isMuted ? 0 : state.volume}
                                    onChange={(e) => controls.setVolume(parseFloat(e.target.value))}
                                    className="h-6 w-full cursor-pointer accent-gold-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-300"
                                    aria-label={t("volume")}
                                />
                            </div>
                        </div>

                        {/* Time Display */}
                        <div className="text-xs font-data tabular-nums text-slate-300 tabular-nums">
                            {formatTime(state.currentTime)} / {formatTime(state.duration)}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Speed Control */}
                        <Popover open={speedOpen} onOpenChange={setSpeedOpen}>
                            <PopoverTrigger asChild>
                                <Button unstyled
                                    type="button"
                                    onKeyDown={event => {
                                        if (event.key === 'ArrowDown') { event.preventDefault(); setSpeedOpen(true); }
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white transition-colors hover:text-gold-400 focus-visible:outline-2 focus-visible:outline-gold-300"
                                    aria-label={t("speed")}
                                >
                                    {state.playbackRate}x
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                portal={false}
                                side="top"
                                collisionBoundary={containerElement ?? undefined}
                                collisionPadding={4}
                                aria-label={t("speeds")}
                                className="max-h-[min(7rem,var(--radix-popover-content-available-height))] w-auto min-w-[60px] overflow-y-auto overscroll-contain border-white/10 bg-brand-900 p-0 text-white shadow-xl"
                                onOpenAutoFocus={event => {
                                    event.preventDefault();
                                    speedOptionRefs.current[Math.max(0, playbackRates.indexOf(state.playbackRate))]?.focus();
                                }}
                            >
                                {playbackRates.map((rate, index) => (
                                    <Button unstyled
                                        key={rate}
                                        ref={node => { speedOptionRefs.current[index] = node; }}
                                        type="button"
                                        aria-pressed={state.playbackRate === rate}
                                        onClick={() => { controls.setPlaybackRate(rate); setSpeedOpen(false); }}
                                        onKeyDown={event => {
                                            let next: number;
                                            switch (event.key) {
                                                case 'ArrowDown': next = (index + 1) % playbackRates.length; break;
                                                case 'ArrowUp': next = (index + playbackRates.length - 1) % playbackRates.length; break;
                                                case 'Home': next = 0; break;
                                                case 'End': next = playbackRates.length - 1; break;
                                                default: return;
                                            }
                                            event.preventDefault();
                                            speedOptionRefs.current[next]?.focus();
                                        }}
                                        className={`flex min-h-11 w-full items-center justify-between px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-300 ${state.playbackRate === rate ? 'text-gold-400' : 'text-slate-300'}`}
                                    >
                                        {rate}x
                                    </Button>
                                ))}
                            </PopoverContent>
                        </Popover>

                        {/* PiP (only if supported) */}
                        {isClient && typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                            <Button unstyled
                                type="button"
                                onClick={controls.togglePip}
                                className={`text-white hover:text-gold-400 transition-colors hidden sm:block p-1 ${state.isPip ? 'text-gold-500' : ''}`}
                                aria-label={t(state.isPip ? "exitPip" : "enterPip")}
                            >
                                <PictureInPicture className="w-5 h-5" />
                            </Button>
                        )}

                        {/* Skip Buttons (optional, but good for UX) */}
                        <Button unstyled
                            type="button"
                            onClick={() => controls.seekRelative(-10)}
                            className="text-white hover:text-gold-400 transition-colors hidden sm:block p-1"
                            aria-label={t("rewind")}
                        >
                            <SkipBack className="w-5 h-5" />
                        </Button>
                        <Button unstyled
                            type="button"
                            onClick={() => controls.seekRelative(10)}
                            className="text-white hover:text-gold-400 transition-colors hidden sm:block p-1"
                            aria-label={t("forward")}
                        >
                            <SkipForward className="w-5 h-5" />
                        </Button>

                        {/* Fullscreen */}
                        <Button unstyled
                            type="button"
                            onClick={controls.toggleFullscreen}
                            className="text-white hover:text-gold-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 rounded-lg p-1"
                            aria-label={t(state.isFullscreen ? "exitFullscreen" : "enterFullscreen")}
                        >
                            {state.isFullscreen ? (
                                <Minimize className="w-6 h-6" />
                            ) : (
                                <Maximize className="w-6 h-6" />
                            )}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
