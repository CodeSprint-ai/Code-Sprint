import type { Metadata } from "next";
import { privateRobots } from "@/features/marketing/seo";
import "@/features/marketing/marketing.css";
export const metadata: Metadata = {
  title: "Account",
  description: "Sign in to or manage your CodeSprint account.",
  robots: privateRobots,
};
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="marketing-site marketing-auth">{children}</div>;
}
