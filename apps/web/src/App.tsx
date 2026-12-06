import { useState } from "react";
import { ArcadeHub } from "./arcade/ArcadeHub.js";
import { PokerRoom } from "./PokerRoom.js";

export function App() {
  const [tab, setTab] = useState<"poker" | "arcade">("poker");
  return (
    <div className={tab === "arcade" ? "app app-wide" : "app"}>
      <nav className="mode-nav" aria-label="DAT Poker">
        <button type="button" className={tab === "poker" ? "on" : ""} onClick={() => setTab("poker")}>
          Poker
        </button>
        <button type="button" className={tab === "arcade" ? "on" : ""} onClick={() => setTab("arcade")}>
          Arcade hub
        </button>
      </nav>
      {tab === "poker" ? <PokerRoom /> : <ArcadeHub />}
    </div>
  );
}
