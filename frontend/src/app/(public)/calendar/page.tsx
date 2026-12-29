import { publicPageMetadata } from "@/features/marketing/seo";
import { ContestsPage } from "@/features/contests";
export const metadata = publicPageMetadata(
  "/calendar",
  "Competitive Programming Contest Calendar",
  "Find upcoming programming contests, filter by platform, and add coding events to your calendar.",
);
export default function CalendarPage() {
  return (
    <div className="mx-auto max-w-7xl px-4">
      <ContestsPage />
    </div>
  );
}
