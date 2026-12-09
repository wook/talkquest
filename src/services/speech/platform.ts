/**
 * Platform detection for speech workarounds. Pure functions (UA string + touch points in, answer out)
 * so they can be unit-tested without a browser.
 *
 * WebKit bug 321436: on iOS 27 Safari/WebKit, after page load only the first SpeechRecognition
 * session returns results; from the second session on the mic yields nothing. See DECISIONS §5.
 */

export interface UaInfo {
  userAgent: string;
  /** navigator.maxTouchPoints — distinguishes iPadOS (desktop-class UA) from a real Mac */
  maxTouchPoints?: number;
}

/** True for iPhone/iPod/iPad WebKit, including iPadOS which sends a Macintosh desktop UA. */
export function isIosWebKit({ userAgent, maxTouchPoints = 0 }: UaInfo): boolean {
  if (!/AppleWebKit\//.test(userAgent)) return false;
  if (/\b(iPhone|iPod|iPad)\b/.test(userAgent)) return true;
  // iPadOS 13+ "Request desktop website" (default on iPad): Macintosh UA, but a touch screen.
  return /\bMacintosh\b/.test(userAgent) && maxTouchPoints > 1;
}

/**
 * iOS major versions the UA advertises: the OS token ("iPhone OS 27_0") and the Safari
 * "Version/27.0" token. Safari 26+ freezes the OS token (e.g. 18_6), so Version/ is the
 * reliable one for Safari; third-party iOS browsers (CriOS/FxiOS) only carry the OS token.
 */
export function iosMajorVersions(info: UaInfo): number[] {
  if (!isIosWebKit(info)) return [];
  const out: number[] = [];
  const os = /\bOS (\d+)_\d+/.exec(info.userAgent);
  // On the iPadOS desktop UA there is no iOS OS token (only "Mac OS X 10_15_7", which this regex skips).
  if (os?.[1] && /\b(iPhone|iPod|iPad)\b/.test(info.userAgent)) out.push(Number(os[1]));
  const ver = /\bVersion\/(\d+)/.exec(info.userAgent);
  if (ver?.[1]) out.push(Number(ver[1]));
  return out;
}

/** WebKit bug 321436 workaround applies only to iOS 27 WebKit. Everything else keeps default behavior. */
export function needsIos27RecognitionWorkaround(info: UaInfo): boolean {
  return iosMajorVersions(info).includes(27);
}

/** Reads the current navigator (false outside a browser). */
export function currentNeedsIos27RecognitionWorkaround(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.userAgent !== 'string') return false;
  return needsIos27RecognitionWorkaround({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0 });
}
