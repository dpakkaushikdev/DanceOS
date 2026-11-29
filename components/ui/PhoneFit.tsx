"use client";

import { useEffect } from "react";

/** THE TWO PHONE THINGS CSS CANNOT DO (29 Nov 2026, the user: "solve … views
 *  for both ios and android ecosystems").
 *
 *  1. iOS ZOOMS INTO A FIELD WHOSE TEXT IS UNDER 16px the moment it takes focus,
 *     and does not zoom back out — so after typing in a 13–15px box the whole
 *     app sits enlarged and sideways-scrollable until the person pinches it
 *     back. The app has many such fields (they are the prototype's sizes), so
 *     the answer is the viewport rather than ninety font sizes: `maximum-scale=1`
 *     stops the AUTO-zoom. ⚠ On iOS only. Since iOS 10 Safari ignores a maximum
 *     scale for the person's own pinch, so pinch-to-zoom (an accessibility
 *     need) survives there; Android Chrome would honour it and lose pinch, so
 *     Android — which does not auto-zoom on focus anyway — is left alone.
 *
 *  2. THE BROWSER CHROME WEARS THE APP'S THEME. `theme-color` is what Android
 *     Chrome paints its toolbar with, what the TWA paints the status bar with,
 *     and what iOS Safari 15+ tints its bars with. It follows the `<html>`
 *     class, so toggling the theme recolours the phone's own bars too. */

const THEME_BG = { dark: "#0a0a0a", light: "#faf8f5" } as const;

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  /* iPadOS 13+ reports itself as a Mac — a Mac with a touchscreen is an iPad */
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function PhoneFit() {
  useEffect(() => {
    if (isIOS()) {
      const vp = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
      if (vp && !/maximum-scale/.test(vp.content)) vp.content = `${vp.content}, maximum-scale=1`;
    }

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    const sync = () => {
      const light = document.documentElement.className === "light";
      meta!.content = light ? THEME_BG.light : THEME_BG.dark;
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return null;
}
