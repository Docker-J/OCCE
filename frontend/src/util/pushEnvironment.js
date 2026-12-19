/**
 * @file pushEnvironment.js
 * @description Browser, OS, in-app browser, and PWA standalone detection helpers
 * for Web Push notifications and the notification setup guide page.
 */

import { useSyncExternalStore } from "react";

let deferredInstallPrompt = null;
const installPromptListeners = new Set();
let installListenersAttached = false;

function notifyInstallPromptListeners() {
  installPromptListeners.forEach((listener) => listener());
}

function attachInstallPromptListeners() {
  if (installListenersAttached || typeof window === "undefined") return;
  installListenersAttached = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyInstallPromptListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyInstallPromptListeners();
  });
}

attachInstallPromptListeners();

export function subscribeInstallPrompt(listener) {
  attachInstallPromptListeners();
  installPromptListeners.add(listener);
  return () => {
    installPromptListeners.delete(listener);
  };
}

export function getInstallPrompt() {
  return deferredInstallPrompt;
}

export async function triggerInstallPrompt() {
  const promptEvent = deferredInstallPrompt;
  if (!promptEvent) return "unavailable";

  promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  deferredInstallPrompt = null;
  notifyInstallPromptListeners();
  return choice?.outcome || "dismissed";
}

export function usePwaInstall() {
  const promptEvent = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstallPrompt,
    () => null,
  );
  return {
    canInstall: Boolean(promptEvent),
    promptInstall: triggerInstallPrompt,
  };
}

const IN_APP_BROWSER_PATTERNS = [
  { regex: /KAKAOTALK/i, name: "카카오톡", isKakaoTalk: true },
  { regex: /NAVER/i, name: "네이버", isKakaoTalk: false },
  { regex: /Instagram/i, name: "인스타그램", isKakaoTalk: false },
  { regex: /FBAN|FBAV/i, name: "페이스북", isKakaoTalk: false },
  { regex: /Line\//i, name: "라인", isKakaoTalk: false },
  { regex: /DaumApps/i, name: "다음", isKakaoTalk: false },
];

export function detectPushEnvironment() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      os: "desktop",
      isIOS: false,
      isAndroid: false,
      isInAppBrowser: false,
      isKakaoTalk: false,
      inAppName: null,
      isStandalone: false,
      isPushSupported: false,
      permission: "unsupported",
      recommendedTab: "desktop",
      getStatus: () => "unsupported",
    };
  }

  const ua = navigator.userAgent || "";
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const os = isIOS ? "ios" : isAndroid ? "android" : "desktop";

  const matchedInApp = IN_APP_BROWSER_PATTERNS.find(({ regex }) =>
    regex.test(ua),
  );
  const inAppName = matchedInApp ? matchedInApp.name : null;
  const isKakaoTalk = Boolean(matchedInApp?.isKakaoTalk);
  const isInAppBrowser = Boolean(matchedInApp);

  const isStandalone = Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator?.standalone === true,
  );

  const isPushSupported =
    "Notification" in window && "serviceWorker" in navigator;
  const permission =
    "Notification" in window ? Notification.permission : "unsupported";

  const getStatus = (enabled = false) => {
    if (isInAppBrowser) return "in_app";
    if (isIOS && !isStandalone) return "ios_needs_pwa";
    if (!isPushSupported) return "unsupported";
    if (permission === "denied") return "denied";
    if (enabled) return "enabled";
    return "ready";
  };

  return {
    os,
    isIOS,
    isAndroid,
    isInAppBrowser,
    isKakaoTalk,
    inAppName,
    isStandalone,
    isPushSupported,
    permission,
    recommendedTab: os,
    getStatus,
  };
}

export function getAndroidChromeIntentUrl(targetUrl) {
  const raw =
    targetUrl || (typeof window !== "undefined" ? window.location.href : "");
  const stripped = raw.replace(/^https?:\/\//i, "");
  return `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
}

export async function copyTextToClipboard(text) {
  if (!text) return false;

  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand for restricted webviews (e.g. KakaoTalk).
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
