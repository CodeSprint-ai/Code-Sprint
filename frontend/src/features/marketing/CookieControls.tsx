"use client";
import { useState } from "react";
import { useTheme } from "next-themes";
import { saveChoice, useAnalyticsChoice } from "@/features/analytics/consent";
import { secondaryClass } from "./PublicShell";
export function CookieControls() {
  const choice = useAnalyticsChoice();
  const { setTheme } = useTheme();
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Essential storage</h3>
          <p className="mt-1 text-sm text-zinc-500">
            Sign-in, session continuity, and security. Required for account
            features.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-700 dark:text-emerald-400">
          Always active
        </span>
      </div>
      <div>
        <h3 className="font-semibold">Optional analytics</h3>
        <p className="mt-1 text-sm text-zinc-500">
          Anonymous page and selected button counts are off unless you allow them.
          No advertising, session recording, or individual visitor tracking.
          Your choice applies to this browser.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs">Status: {choice === "granted" ? "Allowed" : "Off"}</span>
          <button type="button" className={secondaryClass} onClick={() => saveChoice("denied")}>Keep analytics off</button>
          <button type="button" className={secondaryClass} onClick={() => saveChoice("granted")}>Allow analytics</button>
        </div>
      </div>
      <button
        type="button"
        className={secondaryClass}
        onClick={() => {
          setTheme("system");
          setMessage("Appearance preference reset to your device setting.");
        }}
      >
        Use device appearance
      </button>
      <p
        role="status"
        className="text-sm text-emerald-700 dark:text-emerald-400"
      >
        {message}
      </p>
    </div>
  );
}
