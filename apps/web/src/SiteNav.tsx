import type { MouseEvent } from "react";
import type { SitePage } from "./site-route.js";
import { pageToPath } from "./site-route.js";

export function SiteNav({
  page,
  onNavigate,
}: {
  page: SitePage;
  onNavigate: (next: SitePage) => void;
}) {
  const go = (next: SitePage) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onNavigate(next);
  };

  return (
    <nav className="site-nav" aria-label="Site">
      <a href={pageToPath("landing")} className={page === "landing" ? "active" : ""} onClick={go("landing")}>
        Home
      </a>
      <a href={pageToPath("play")} className={page === "play" ? "active" : ""} onClick={go("play")}>
        Poker
      </a>
      <a href={pageToPath("slots")} className={page === "slots" ? "active" : ""} onClick={go("slots")}>
        DAT Slots
      </a>
      <a href={pageToPath("casino")} className={page === "casino" ? "active" : ""} onClick={go("casino")}>
        Casino
      </a>
      <a href={pageToPath("arcade")} className={page === "arcade" ? "active" : ""} onClick={go("arcade")}>
        Arcade
      </a>
      <a href={pageToPath("feedback")} className={page === "feedback" ? "active" : ""} onClick={go("feedback")}>
        Feedback
      </a>
      <a href={pageToPath("privacy")} className={page === "privacy" ? "active" : ""} onClick={go("privacy")}>
        Privacy
      </a>
    </nav>
  );
}
