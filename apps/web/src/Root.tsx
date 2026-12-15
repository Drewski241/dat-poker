import { useCallback, useEffect, useState } from "react";
import { App } from "./App.js";
import { Feedback } from "./Feedback.js";
import { Landing } from "./Landing.js";
import { Privacy } from "./Privacy.js";
import { ArcadePage } from "./arcade/ArcadePage.js";
import { CasinoApp } from "./CasinoApp.js";
import { SlotsApp } from "./SlotsApp.js";
import { pageToPath, pathToPage, type SitePage } from "./site-route.js";

export function Root() {
  const [page, setPage] = useState<SitePage>(() => pathToPage(window.location.pathname));
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname);
      setPage(pathToPage(window.location.pathname));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const onNavigate = useCallback((next: SitePage) => {
    const path = pageToPath(next);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setPathname(path);
    setPage(next);
  }, []);

  if (page === "play") {
    return <App onNavigate={onNavigate} />;
  }
  if (page === "slots") {
    return <SlotsApp onNavigate={onNavigate} pathname={pathname} />;
  }
  if (page === "casino") {
    return <CasinoApp onNavigate={onNavigate} />;
  }
  if (page === "arcade") {
    return <ArcadePage onNavigate={onNavigate} />;
  }
  if (page === "feedback") {
    return <Feedback onNavigate={onNavigate} />;
  }
  if (page === "privacy") {
    return <Privacy onNavigate={onNavigate} />;
  }
  return <Landing onNavigate={onNavigate} />;
}
