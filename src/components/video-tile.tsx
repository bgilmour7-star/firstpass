'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { Video } from '@/lib/drills/schema';
import { youtubeThumb } from '@/lib/videos';

// A video on a drill (decision 0069): a 16:9 tile that opens the video in a new tab. No embedded
// player, so nothing loads from the video site until a coach taps. A YouTube thumbnail comes
// through next/image; if it can't load, or the link isn't YouTube, the tile is a plain play button.
export function VideoTile({ video, className = '' }: { video: Video; className?: string }) {
  const [failed, setFailed] = useState(false);
  const host = new URL(video.url).hostname.replace(/^www\./, '');
  const caption = video.caption?.trim() || 'Watch the video';
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${caption} (opens ${host} in a new tab)`}
        className="group relative block aspect-video w-full overflow-hidden rounded-md bg-ink-100 outline-offset-2 focus-visible:outline-2 focus-visible:outline-rink-100"
      >
        {video.videoId && !failed && (
          <Image src={youtubeThumb(video.videoId)} alt="" fill sizes="(min-width: 1024px) 420px, 100vw" className="object-cover" onError={() => setFailed(true)} />
        )}
        <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface-100 shadow-md group-hover:scale-105">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 text-ink-100">
            <path d="M5 3l16 9-16 9z" fill="currentColor" />
          </svg>
        </span>
      </a>
      <p className="text-sm">
        <span className="font-semibold">{caption}</span> <span className="text-ink-200">· {host}</span>
      </p>
    </div>
  );
}
