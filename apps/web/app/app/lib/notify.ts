import { create } from "zustand";
import { useUi } from "~/state/ui";

/**
 * "Tell me when it's done": a message from the browser when it is the person's turn and they are elsewhere.
 * The browser is asked only after a press on our own button, once. No sound.
 */
export type Permission =
  /** The browser has not been asked yet. */
  | "ask"
  | "allowed"
  /** The person or the browser said no; only the browser's own settings change that. */
  | "blocked"
  /** This browser shows no messages from a page. */
  | "unsupported";

function permissionNow(): Permission {
  // browsers on Android have the word but refuse the message of a page; on an iPhone the word is missing
  if (typeof Notification === "undefined" || !window.isSecureContext) return "unsupported";
  if (/Android/i.test(navigator.userAgent)) return "unsupported";
  const { permission } = Notification;
  return permission === "granted" ? "allowed" : permission === "denied" ? "blocked" : "ask";
}

interface Asked {
  permission: Permission;
  /** The browser's own question is open. */
  asking: boolean;
  /** The question was closed without an answer. */
  left: boolean;
}

const useAsked = create<Asked>(() => ({
  permission: typeof window === "undefined" ? "unsupported" : permissionNow(),
  asking: false,
  left: false,
}));

export type TellState = "off" | "asking" | "left" | "on" | "blocked" | "unsupported";

export function useTelling(): TellState {
  const on = useUi((s) => s.tellMe);
  const { permission, asking, left } = useAsked();
  if (permission === "unsupported") return "unsupported";
  if (asking) return "asking";
  if (!on) return left ? "left" : "off";
  return permission === "allowed" ? "on" : permission === "blocked" ? "blocked" : "off";
}

/** Only from a press: a browser shows its question for nothing else, and a person expects it then. */
export async function startTelling(): Promise<void> {
  let permission = permissionNow();
  if (permission === "ask") {
    useAsked.setState({ asking: true, left: false });
    try {
      await Notification.requestPermission();
    } catch {
      // an old browser: what it says now is the answer
    }
    permission = permissionNow();
  }
  // a "no" is kept as asked for: the control then says that the browser blocks it, and how to change that
  useUi.getState().setTellMe(permission === "allowed" || permission === "blocked");
  useAsked.setState({ permission, asking: false, left: permission === "ask" });
}

export function stopTelling(): void {
  useUi.getState().setTellMe(false);
  useAsked.setState({ left: false });
}

/** The browser's settings can change while the page is open. Returns a function that stops looking. */
export function followPermission(): () => void {
  const look = () => {
    const permission = permissionNow();
    if (permission !== useAsked.getState().permission) useAsked.setState({ permission });
  };
  look();
  window.addEventListener("focus", look);
  return () => window.removeEventListener("focus", look);
}

/**
 * Shows a message, unless the person is looking at the page already. A second one about the same thing takes
 * the place of the first.
 */
export function tell(message: { about: string; title: string; text: string; onOpen: () => void }): boolean {
  const here = document.visibilityState === "visible" && document.hasFocus();
  if (here || !useUi.getState().tellMe || permissionNow() !== "allowed") return false;
  try {
    const shown = new Notification(message.title, {
      body: message.text,
      tag: message.about,
      silent: true,
    });
    shown.onclick = () => {
      window.focus();
      message.onOpen();
      shown.close();
    };
    return true;
  } catch {
    useAsked.setState({ permission: "unsupported" });
    return false;
  }
}
