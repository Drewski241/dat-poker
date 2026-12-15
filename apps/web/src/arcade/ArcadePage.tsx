import { SiteNav } from "../SiteNav.js";
import type { SitePage } from "../site-route.js";
import { ArcadeHub } from "./ArcadeHub.js";
import "./arcade.css";

export function ArcadePage({ onNavigate }: { onNavigate: (next: SitePage) => void }) {
  return (
    <div className="app arcade-app">
      <SiteNav page="arcade" onNavigate={onNavigate} />
      <ArcadeHub />
    </div>
  );
}
