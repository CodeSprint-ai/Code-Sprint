import Link from "next/link";
import { features, product } from "./config";

const guidePath = "/guides/dsa-practice-for-beginners";

type Answer = {
  question: string;
  answer: string;
  link?: { href: string; label: string };
};

const homeAnswers: readonly Answer[] = [
  {
    question: "What is CodeSprint?",
    answer: "CodeSprint is an AI-powered coding practice and competitive programming platform for students learning data structures and algorithms. It combines a problem bank, a coding workspace, progressive hints, submission analysis and a practice roadmap.",
    link: { href: "/platform/problem-bank", label: "Browse DSA problems" },
  },
  {
    question: "How can I practise DSA online as a beginner?",
    answer: "Start with a problem at an appropriate difficulty, try examples by hand, write your approach and test your code. If you get stuck, unlock one hint rather than a complete solution. Review what went wrong, then try a similar problem without help.",
    link: { href: guidePath, label: "Read the beginner DSA practice guide" },
  },
  {
    question: "Is CodeSprint free to use?",
    answer: `CodeSprint is in Free Beta, with no credit card required. A free account includes ${product.limits.free.hints} hint unlocks and ${product.limits.free.analyses} submission analyses each calendar month. You can browse the public problem bank before creating an account.`,
    link: { href: "/pricing", label: "Check current plans and AI limits" },
  },
  {
    question: "Does CodeSprint support Python, Java and C++?",
    answer: "Yes. The signed-in coding workspace supports code evaluation in Python, Java and C++. You can also try an illustrative JavaScript browser demo without signing in.",
    link: { href: "/platform/coding-workspace", label: "Explore the coding workspace" },
  },
];

const featureAnswers: Record<keyof typeof features, readonly Answer[]> = {
  "problem-bank": [
    {
      question: "Can I browse DSA practice questions without an account?",
      answer: "Yes. The public problem bank lets you browse available problem statements, search by title and filter by difficulty. Sign in to open a problem in your own workspace, submit code and save your progress.",
    },
    {
      question: "How should I choose DSA problems as a beginner?",
      answer: "Choose one topic you understand, such as arrays or strings, and select an easy problem when available. Try explaining your approach and test cases before writing code. Increase difficulty when you can solve similar questions independently.",
      link: { href: guidePath, label: "Follow the beginner practice routine" },
    },
  ],
  "coding-workspace": [
    {
      question: "How can I run and test DSA code online?",
      answer: "Open a problem in your signed-in workspace, select Python, Java or C++, write your solution and submit it for evaluation. Use the resulting test verdict to identify the next change.",
    },
    {
      question: "Can I try the coding workspace without signing in?",
      answer: "The public browser demo on this page runs illustrative JavaScript examples locally. For your own submissions in Python, Java and C++, create a free account and open a problem.",
      link: { href: "/auth/signup", label: "Create a free account" },
    },
  ],
  "ai-tutor": [
    {
      question: "How does an AI tutor help with a coding problem without giving away the solution?",
      answer: "CodeSprint is designed to reveal hints progressively: begin with a conceptual question or direction, then request more specific guidance if you are still stuck. Try the next step yourself before opening another hint.",
      link: { href: guidePath, label: "See an example of guided DSA practice" },
    },
    {
      question: "How can I understand why my coding submission failed?",
      answer: "First inspect the verdict and reproduce the issue with a small input. A CodeSprint submission analysis can provide guidance on your approach, complexity and possible improvements. Compare the feedback against your own tests; AI explanations can be imperfect.",
    },
  ],
  "learning-roadmap": [
    {
      question: "How does a personalized DSA learning roadmap work?",
      answer: "CodeSprint uses your practice history and submissions to help identify topics that need more attention. After signing in and solving problems, use those signals to decide which topic to practise next.",
    },
    {
      question: "Should I follow a DSA roadmap in order or revisit weak topics?",
      answer: "Begin with fundamentals and revisit unfamiliar patterns instead of rushing to harder problems. A roadmap can help select your next session, but re-solving a problem without hints is a useful way to check whether the approach has stuck.",
      link: { href: guidePath, label: "Plan a repeatable practice session" },
    },
  ],
};

function Answers({ answers }: { answers: readonly Answer[] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {answers.map(({ question, answer, link }) => (
        <div key={question} className="m-panel">
          <dt className="text-lg font-semibold">{question}</dt>
          <dd className="mt-3 space-y-4 leading-relaxed text-zinc-600 dark:text-zinc-400">
            <p>{answer}</p>
            {link && (
              <Link href={link.href} className="m-text-link">
                {link.label} →
              </Link>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function HomeAnswers() {
  return (
    <section className="m-section" aria-labelledby="practice-questions">
      <div className="m-section-heading">
        <div>
          <p className="m-kicker">Getting started</p>
          <h2 id="practice-questions">Common questions about coding practice.</h2>
        </div>
      </div>
      <Answers answers={homeAnswers} />
    </section>
  );
}

export function FeatureAnswers({ feature }: { feature: keyof typeof features }) {
  return (
    <section className="m-container m-section" aria-labelledby="feature-questions">
      <div className="m-section-heading">
        <h2 id="feature-questions">Good to know.</h2>
      </div>
      <Answers answers={featureAnswers[feature]} />
    </section>
  );
}
