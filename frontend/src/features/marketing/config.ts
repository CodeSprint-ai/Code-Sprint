export const product = {
  name: "CodeSprint",
  email: "codesprint.ai@gmail.com",
  phase: "Free Beta",
  billingEnabled: false,
  pricing: { monthly: 5, yearly: 40, currency: "USD" },
  limits: {
    free: { hints: 20, analyses: 3 },
    pro: { hints: 200, analyses: 30 },
  },
  socials: [
    { label: "YouTube", href: "https://www.youtube.com/@CodeSprint_ai" },
    { label: "Instagram", href: "https://www.instagram.com/code_sprintai/" },
    { label: "LinkedIn", href: "https://www.linkedin.com/company/codesprint-ai/" },
    { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61598186433394" },
    { label: "GitHub", href: "https://github.com/CodeSprint-ai" },
  ],
  team: [
    {
      name: "Jamal Nadeem",
      role: "Frontend / Backend / Documentation",
      initials: "JN",
    },
    { name: "Syed Moinuddin", role: "Frontend / Backend", initials: "SM" },
    { name: "Muhammad Usman Khan", role: "Frontend / Backend", initials: "UK" },
    {
      name: "Muhammad Saad Usmani",
      role: "UI/UX / Documentation",
      initials: "SU",
    },
  ],
} as const;

export const features = {
  "problem-bank": {
    title: "DSA Problem Bank",
    eyebrow: "Build your foundations",
    description:
      "Browse data structures and algorithms practice problems by topic and difficulty. Read statements before signing up, then solve problems and review your submissions.",
    steps: [
      "Choose a problem by topic and difficulty.",
      "Read the statement, constraints, and sample cases.",
      "Open its workspace to run, submit, and track your progress.",
    ],
    action: "Browse problems",
    destination: "/problems",
    accent: "Practice with purpose",
  },
  "coding-workspace": {
    title: "Coding Workspace",
    eyebrow: "Think. Code. Test.",
    description:
      "Practice coding problems online in Python, Java or C++. Read the problem, write your solution in a browser-based editor, and use test verdicts to improve.",
    steps: [
      "Choose a problem and a supported language: Python, Java, or C++.",
      "Write your solution and submit it for isolated evaluation.",
      "Use test verdicts to understand what to improve next.",
    ],
    action: "Choose a problem",
    destination: "/problems",
    accent: "Keep your thinking in one place",
  },
  "ai-tutor": {
    title: "AI Tutor",
    eyebrow: "A nudge, then understanding",
    description:
      "Practise DSA with an AI coding tutor that offers step-by-step hints and post-submission explanations. Get guidance while developing your own solution.",
    steps: [
      "Try the problem yourself before revealing a hint.",
      "Unlock guidance one level at a time, from direction to structured pseudocode.",
      "Request an analysis of your submission for approach, complexity, and improvements.",
    ],
    action: "Try guided practice",
    destination: "/problems",
    accent: "Understand why, not just whether",
  },
  "learning-roadmap": {
    title: "Learning Roadmap",
    eyebrow: "Give your practice direction",
    description:
      "Follow a DSA learning roadmap informed by your own submissions. Identify weak topics, track progress, and choose what to practise next.",
    steps: [
      "Create an account and start solving problems.",
      "Build a picture of your topic mastery through submissions.",
      "Use your roadmap to choose what to practice next.",
    ],
    action: "Open my roadmap",
    destination: "/roadmap",
    accent: "Your progress, your next step",
  },
} as const;

export const navigation = [
  {
    label: "Platform",
    links: Object.entries(features).map(([slug, feature]) => ({
      label: feature.title,
      href: `/platform/${slug}`,
      description: feature.eyebrow,
    })),
  },
  {
    label: "Practice & Events",
    links: [
      {
        label: "Contest Calendar",
        href: "/calendar",
        description: "Find upcoming programming contests",
      },
      {
        label: "Badges",
        href: "/badges",
        description: "Understand achievements and mastery",
      },
      {
        label: "Coding Sprints",
        href: "/sprints",
        description: "Practice with a timed challenge",
      },
    ],
  },
] as const;

export function loginDestination(path: string) {
  return `/auth/login?redirect=${encodeURIComponent(path)}`;
}
