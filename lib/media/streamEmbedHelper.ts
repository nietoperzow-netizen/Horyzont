export type MediaSourceKind =
  | 'photo'
  | 'video_local'
  | 'network_video'
  | 'network_stream'
  | 'youtube_embed'
  | 'vimeo_embed'
  | 'mjpeg';

export interface ParsedMediaSource {
  kind: MediaSourceKind;
  isStream: boolean;
  isLive: boolean;
  rawUrl: string;
  displayUrl: string;
  embedUrl?: string;
  videoUrl?: string;
  streamUrl?: string;
}

/**
 * Extracts YouTube video ID from various standard YouTube URL formats.
 */
export function extractYouTubeVideoId(url: string): string | null {
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|live\/|shorts\/))([\w-]{11})/
  );
  return match ? match[1] : null;
}

/**
 * Extracts Vimeo numeric ID from standard Vimeo video URLs.
 */
export function extractVimeoVideoId(url: string): string | null {
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/[^/]*\/videos\/|album\/(?:\d+\/)?video\/|video\/|))(\d+)/
  );
  return match ? match[1] : null;
}

/**
 * Checks whether a given string is a network/remote web URL.
 */
export function isNetworkUrl(urlOrPath: string): boolean {
  const trimmed = urlOrPath.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('rtsp://') ||
    trimmed.startsWith('rtmp://')
  );
}

/**
 * Checks if a URL or filename points to a video or stream asset.
 */
export function isVideoOrStreamResource(urlOrPath: string): boolean {
  const trimmed = urlOrPath.trim().toLowerCase();
  return (
    /\.(mp4|webm|ogv|mov|m4v|m3u8|mjpeg|mjpg)(\?.*)?$/i.test(trimmed) ||
    trimmed.includes('youtube.com') ||
    trimmed.includes('youtu.be') ||
    trimmed.includes('vimeo.com') ||
    trimmed.includes('/mjpg') ||
    trimmed.includes('/mjpeg') ||
    trimmed.includes('stream') ||
    trimmed.includes('live')
  );
}

/**
 * Parses any media attachment reference or URL into a structured playback definition.
 */
export function parseMediaSource(
  rawInput: string,
  declaredMediaType?: 'photo' | 'video' | 'stream' | string
): ParsedMediaSource {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  const isDeclaredStream = declaredMediaType === 'stream';
  const isDeclaredVideo = declaredMediaType === 'video';
  const isDeclaredPhoto = declaredMediaType === 'photo';

  // 1. YouTube detection
  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return {
      kind: 'youtube_embed',
      isStream: true,
      isLive: lower.includes('live') || isDeclaredStream,
      rawUrl: trimmed,
      displayUrl: trimmed,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&playsinline=1&rel=0`,
    };
  }

  // 2. Vimeo detection
  const vimeoId = extractVimeoVideoId(trimmed);
  if (vimeoId) {
    return {
      kind: 'vimeo_embed',
      isStream: true,
      isLive: isDeclaredStream,
      rawUrl: trimmed,
      displayUrl: trimmed,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}?autoplay=1&muted=1&playsinline=1`,
    };
  }

  // 3. MJPEG camera streams
  if (
    lower.includes('.mjpeg') ||
    lower.includes('.mjpg') ||
    lower.includes('/mjpg') ||
    lower.includes('/axis-cgi') ||
    lower.includes('mjpegstream')
  ) {
    return {
      kind: 'mjpeg',
      isStream: true,
      isLive: true,
      rawUrl: trimmed,
      displayUrl: trimmed,
      streamUrl: trimmed,
    };
  }

  // 4. Remote HTTP/HTTPS network URLs
  if (isNetworkUrl(trimmed)) {
    const isHls = lower.includes('.m3u8');
    const isDirectVideo = /\.(mp4|webm|ogv|mov|m4v)(\?.*)?$/i.test(lower);
    const isLive =
      isHls ||
      isDeclaredStream ||
      lower.includes('live') ||
      lower.includes('stream');

    if (isHls || isLive) {
      return {
        kind: 'network_stream',
        isStream: true,
        isLive: true,
        rawUrl: trimmed,
        displayUrl: trimmed,
        streamUrl: trimmed,
        videoUrl: trimmed,
      };
    }

    if (isDirectVideo || isDeclaredVideo) {
      return {
        kind: 'network_video',
        isStream: false,
        isLive: false,
        rawUrl: trimmed,
        displayUrl: trimmed,
        videoUrl: trimmed,
      };
    }

    // Default network image or unclassified web resource
    return {
      kind: isDeclaredPhoto ? 'photo' : 'network_stream',
      isStream: isDeclaredStream,
      isLive: isDeclaredStream,
      rawUrl: trimmed,
      displayUrl: trimmed,
      videoUrl: trimmed,
      streamUrl: trimmed,
    };
  }

  // 5. Local media file stored on disk or in media/<opTeam>
  if (
    isDeclaredVideo ||
    /\.(mp4|mov|webm|mkv|ogv)$/i.test(lower)
  ) {
    return {
      kind: 'video_local',
      isStream: false,
      isLive: false,
      rawUrl: trimmed,
      displayUrl: trimmed,
      videoUrl: trimmed,
    };
  }

  return {
    kind: 'photo',
    isStream: false,
    isLive: false,
    rawUrl: trimmed,
    displayUrl: trimmed,
  };
}

export interface StreamPreset {
  id: string;
  nameKey: string;
  url: string;
  mediaType: 'stream' | 'video';
  isLive: boolean;
}

/**
 * Useful testing streams (HLS CCTV/Broadcast, Tactical Test Video, YouTube Live stream).
 */
export const STREAM_PRESETS: StreamPreset[] = [
  {
    id: 'hls-stream-mux',
    nameKey: 'drawing.presetHlsStream',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    mediaType: 'stream',
    isLive: true,
  },
  {
    id: 'mp4-tactical-bunny',
    nameKey: 'drawing.presetMp4Video',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    mediaType: 'video',
    isLive: false,
  },
  {
    id: 'yt-earth-stream',
    nameKey: 'drawing.presetYtLive',
    url: 'https://www.youtube.com/watch?v=21X5lGlDOfg',
    mediaType: 'stream',
    isLive: true,
  },
];
