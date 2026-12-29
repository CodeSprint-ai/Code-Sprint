import { build } from "esbuild";
import { readFile, rm, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Monaco's published ESM and CDN/min bundles embed their own sanitizer.
// Rebundle the actual browser editor, substituting the reviewed registry
// DOMPurify package rather than merely changing its dependency on paper.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const monaco = path.join(root, "node_modules/monaco-editor");
const esm = path.join(monaco, "esm/vs");
const output = path.join(root, "public/editor-runtime");
const sanitizer = path.join(esm, "base/browser/dompurify/dompurify.js");
const patchedSanitizer = path.join(root, "node_modules/dompurify/dist/purify.es.mjs");
const expectedMonaco = "0.58.0";
const expectedPurify = "3.5.2";

const packageVersion = async (pkg) => JSON.parse(await readFile(path.join(root, "node_modules", pkg, "package.json"), "utf8")).version;
if (await packageVersion("monaco-editor") !== expectedMonaco ||
    await packageVersion("dompurify") !== expectedPurify) {
  throw new Error("Review Monaco bundling and sanitizer compatibility before changing its pinned versions.");
}
if (!(await readFile(sanitizer, "utf8")).includes("DOMPurify 3.4.17") ||
    !(await readFile(patchedSanitizer, "utf8")).includes("DOMPurify " + expectedPurify)) {
  throw new Error("Expected pinned sanitizer source was not found.");
}

const workers = {
  "editor.worker": path.join(esm, "editor/common/services/editorWebWorkerMain.js"),
  "ts.worker": path.join(esm,"languages/features/typescript/ts.worker.js"),
  "html.worker": path.join(esm,"languages/features/html/html.worker.js"),
  "css.worker": path.join(esm,"languages/features/css/css.worker.js"),
  "json.worker": path.join(esm,"languages/features/json/json.worker.js"),
};

await rm(output,{ recursive:true, force:true });
await mkdir(output,{ recursive:true });

let substituted = 0;
const workerUrls = new Set();
const result = await build({
  absWorkingDir: root,
  entryPoints: [
    { in: "editor-entry", out: "editor" },
    ...Object.entries(workers).map(([out, input]) => ({ in: input, out })),
  ],
  outdir: output,
  bundle: true,
  format: "esm",
  platform: "browser",
  splitting: true,
  target: ["es2022"],
  minify: true,
  legalComments: "linked",
  metafile: true,
  chunkNames: "chunks/[name]-[hash]",
  assetNames: "assets/[name]-[hash]",
  loader: { ".ttf": "file", ".woff": "file", ".woff2": "file", ".wasm": "file", ".svg":"file" },
  plugins: [{
    name: "local-patched-monaco",
    setup(b) {
      b.onResolve({ filter: /^editor-entry$/ }, () => ({ path: "editor-entry", namespace: "monaco-entry" }));
      b.onLoad({ filter: /.*/, namespace: "monaco-entry" }, () => ({
        contents: `
          import * as monaco from "monaco-editor";
          import purify from "dompurify";
          globalThis.__codeSprintMonacoRuntime = { monaco, sanitizerVersion: purify.version };
        `,
        loader: "js",
        resolveDir: root,
      }));
      b.onResolve({ filter: /dompurify\/dompurify\.js$/ }, (args) => {
        if (path.resolve(args.resolveDir,args.path) !== sanitizer) {
          throw new Error("Unexpected Monaco sanitizer import " + args.path);
        }
        substituted++;
        return { path: patchedSanitizer };
      });
      // esbuild leaves new URL(..., import.meta.url) alone, whereas Monaco
      // expects its bundler to emit language-specific worker files.
      b.onLoad({ filter: /[\/](workerManager|editorWorkerService)\.js$/ }, async (args) => {
        if (!args.path.startsWith(esm + path.sep)) return;
        let contents = await readFile(args.path, "utf8");
        contents = contents.replace(/new URL\(['"]([^'"]+\.js)['"], import\.meta\.url\)/g,
          (original, relativeFile) => {
            const file = path.basename(relativeFile);
            const name = file === "editorWebWorkerMain.js" ? "editor.worker" : file.replace(/\.js$/, "");
            if (!(name in workers)) return original;
            workerUrls.add(name);
            return `new URL("/editor-runtime/${name}.js", self.location.origin)`;
          });
        return { contents,loader:"js" };
      });
    },
  }],
});
if (substituted !== 1 || workerUrls.size !== Object.keys(workers).length) {
  throw new Error("Monaco sanitizer/worker bundler contract changed; refuse to ship: " + substituted + " " + [...workerUrls].join(","));
}
const inputs = Object.keys(result.metafile.inputs);
if (inputs.some(input => input.includes("monaco-editor/esm/vs/base/browser/dompurify/dompurify.js")) ||
    !inputs.some(input => input.includes("dompurify/dist/purify.es.mjs"))) {
  throw new Error("Editor output does not use the patched sanitizer.");
}
await copyFile(path.join(monaco,"LICENSE"),path.join(output,"MONACO-LICENSE.txt"));
await copyFile(path.join(root,"node_modules/dompurify/LICENSE"),path.join(output,"DOMPURIFY-LICENSE.txt"));
await copyFile(path.join(root,"node_modules/dompurify/LICENSE-MPL"),path.join(output,"DOMPURIFY-LICENSE-MPL.txt"));
const bytes = Object.values(result.metafile.outputs).reduce((total, item) => total+item.bytes,0);
console.log(`Built local Monaco ${expectedMonaco} with DOMPurify ${expectedPurify} (${Math.round(bytes/1024)} KiB across ${Object.keys(result.metafile.outputs).length} files, lazily loaded).`);
