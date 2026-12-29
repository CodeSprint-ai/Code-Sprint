import Link from "next/link";
import { PageIntro } from "@/features/marketing/PublicShell";
import { publicPageMetadata } from "@/features/marketing/seo";

export const metadata = publicPageMetadata(
  "/guides/dsa-practice-for-beginners",
  "How to Practice DSA for Beginners: A Guided Routine",
  "Learn how to practise data structures and algorithms as a beginner, with a concrete array example, progressive hints, test cases and a repeatable study routine.",
);

const routine = [
  {
    title: "Read one problem and restate it",
    text: "Identify the input, expected output, constraints and what a correct result looks like. Before coding, invent a small example and work through it by hand.",
  },
  {
    title: "Write a simple approach",
    text: "Start with a solution you can explain, even if it is not optimal. Predict its time and space complexity. Once it is correct, look for repeated work you could avoid.",
  },
  {
    title: "Test before asking for help",
    text: "Use the sample cases, then create edge cases: an empty or minimal input if allowed by the constraints, repeated values and unexpected order. A failing case can tell you more than another random attempt.",
  },
  {
    title: "Use one hint at a time",
    text: "If you cannot make progress, look for a conceptual nudge. Pause to apply it before asking for a more explicit hint. CodeSprint’s AI tutor follows this progressive approach.",
  },
  {
    title: "Review and repeat",
    text: "After submitting, write down what changed and why. Try the problem again later without hints, or choose a related question to test whether you can transfer the idea.",
  },
];

export default function DsaPracticeGuide() {
  return (
    <>
      <PageIntro eyebrow="CodeSprint learning guide" title="How to practice DSA for beginners">
        Data structures and algorithms (DSA) practice starts with understanding a
        problem, predicting how your solution behaves and testing your reasoning.
        Learn one pattern at a time rather than memorising complete answers.
      </PageIntro>
      <article className="mx-auto max-w-3xl px-6">
        <p className="mb-8 text-sm text-zinc-500">A practice walkthrough by CodeSprint</p>
        <nav aria-label="On this page" className="m-panel mb-8">
          <p className="mb-3 font-semibold">In this guide</p>
          <ul className="space-y-2">
            <li><a className="m-text-link" href="#routine">A five-step DSA practice routine</a></li>
            <li><a className="m-text-link" href="#example">Worked example: find a repeated value</a></li>
            <li><a className="m-text-link" href="#next">What to practise next</a></li>
          </ul>
        </nav>
        <section id="routine" className="scroll-mt-28 space-y-6">
          <h2 className="text-2xl font-semibold">A five-step DSA practice routine</h2>
          <ol className="space-y-4">
            {routine.map(({ title, text }, index) => (
              <li key={title} className="m-panel">
                <h3 className="text-lg font-semibold">{index + 1}. {title}</h3>
                <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section id="example" className="mt-14 scroll-mt-28 space-y-5">
          <h2 className="text-2xl font-semibold">Worked example: find a repeated value in an array</h2>
          <p className="leading-relaxed">
            Return true if any integer occurs more than once in an array, otherwise
            return false. This illustrative exercise is independent of the platform’s
            live problem catalogue.
          </p>
          <div className="m-panel">
            <h3 className="text-lg font-semibold">Start with test cases</h3>
            <table className="mt-4 w-full text-left text-sm">
              <thead><tr><th scope="col" className="pb-2">Input</th><th scope="col" className="pb-2">Expected output</th></tr></thead>
              <tbody>
                {[
                  ["[4, 2, 4]", "true"],
                  ["[4, 2, 7]", "false"],
                  ["[]", "false"],
                  ["[0, 0]", "true"],
                  ["[7]", "false"],
                ].map(([input, output]) => (
                  <tr key={input} className="border-t border-zinc-200 dark:border-zinc-700">
                    <td className="py-2 font-mono">{input}</td><td className="py-2 font-mono">{output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="leading-relaxed">
            A straightforward approach compares each pair of elements. It works, but
            may require O(n²) time and O(1) additional space. Can you avoid going
            back through values already examined?
          </p>
          <div className="m-panel space-y-4">
            <h3 className="text-lg font-semibold">Try a hint before the explanation</h3>
            <details>
              <summary className="cursor-pointer font-medium">Hint 1: what do you need to remember?</summary>
              <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">Think about the values you have already visited. Can you check whether the current value is one of them?</p>
            </details>
            <details>
              <summary className="cursor-pointer font-medium">Hint 2: choose a data structure</summary>
              <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">Consider a set, which stores distinct values and supports efficient membership checks.</p>
            </details>
            <details>
              <summary className="cursor-pointer font-medium">Explain the improved approach</summary>
              <p className="mt-3 leading-relaxed text-zinc-600 dark:text-zinc-400">
                Visit each integer once. If the set already contains it, return
                true; otherwise insert it into the set. Return false at the end.
                With a hash set, the expected running time is O(n) and additional
                space is O(n) in the worst case. This trades memory for fewer
                comparisons. Trace both the repeated and distinct-value examples
                to see why it works.
              </p>
            </details>
          </div>
          <p className="leading-relaxed">
            In CodeSprint you can practise problems in the{" "}
            <Link href="/platform/coding-workspace" className="m-text-link">online coding workspace</Link>{" "}
            and use the{" "}
            <Link href="/platform/ai-tutor" className="m-text-link">AI tutor’s step-by-step hints</Link>{" "}
            when needed. This example shows the learning method; it is not a
            promise that every hint is correct.
          </p>
        </section>
        <section id="next" className="mt-14 scroll-mt-28 space-y-4">
          <h2 className="text-2xl font-semibold">What DSA topics should beginners practise next?</h2>
          <p className="leading-relaxed">
            A useful starting sequence is arrays and strings, hash sets and maps,
            sorting and searching, stacks and queues, then recursion and trees.
            Move into graphs and dynamic programming once you can reason about
            smaller examples and analyse complexity. Adapt this sequence to your
            course and current skill level.
          </p>
          <p className="leading-relaxed">
            Track the topics you find difficult and revisit them rather than
            counting solved problems alone. CodeSprint’s{" "}
            <Link href="/platform/learning-roadmap" className="m-text-link">personalized learning roadmap</Link>{" "}
            uses your practice history to inform that next step.
          </p>
          <Link href="/platform/problem-bank" className="m-button">Find your next DSA problem</Link>
        </section>
      </article>
    </>
  );
}
