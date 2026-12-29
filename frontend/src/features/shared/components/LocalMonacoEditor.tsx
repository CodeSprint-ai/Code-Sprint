"use client";

import Editor, { loader, type EditorProps, type Monaco } from "@monaco-editor/react";
import { useEffect, useState } from "react";

type Runtime = { monaco: Monaco; sanitizerVersion: string };
let runtimePromise: Promise<void> | undefined;

function loadRuntime(): Promise<void> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "/editor-runtime/editor.css";
      await new Promise<void>((resolve, reject) => {
        css.onload = () => resolve();
        css.onerror = () => reject(new Error("Could not load editor stylesheet"));
        document.head.append(css);
      });

      const script = document.createElement("script");
      script.type = "module";
      script.src = "/editor-runtime/editor.js";
      await new Promise<void>((resolve, reject) => {
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Could not load editor runtime"));
        document.head.append(script);
      });

      const runtime = (globalThis as typeof globalThis & { __codeSprintMonacoRuntime?: Runtime })
        .__codeSprintMonacoRuntime;
      if (!runtime?.monaco?.editor || runtime.sanitizerVersion !== "3.5.2") {
        throw new Error("Unexpected Monaco sanitizer runtime");
      }
      // No CDN fallback: every editor instance uses the locally verified
      // patched bundle, including public demos and authenticated workspaces.
      loader.config({ monaco: runtime.monaco });
    })();
  }
  return runtimePromise;
}

export default function LocalMonacoEditor(props: EditorProps) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;
    loadRuntime().then(() => {
      if (active) setState("ready");
    }, () => {
      if (active) setState("error");
    });
    return () => { active = false; };
  }, []);

  if (state === "error") {
    return <div role="alert" className="flex h-full w-full items-center justify-center p-4 text-sm">
      The code editor could not be loaded. Please reload the page to retry.
    </div>;
  }
  if (state === "loading") {
    return <div role="status" className="flex h-full w-full items-center justify-center text-sm">Loading code editor…</div>;
  }
  return <Editor {...props} />;
}
