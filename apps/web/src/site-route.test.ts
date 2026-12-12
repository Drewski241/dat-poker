import { describe, expect, it } from "vitest";
import { pageToPath, pathToPage, testerSiteUrls } from "./site-route.js";

describe("pathToPage", () => {
  it("treats / as the public landing site", () => {
    expect(pathToPage("/")).toBe("landing");
    expect(pathToPage("")).toBe("landing");
  });

  it("maps /casino to the casino floor", () => {
    expect(pathToPage("/casino")).toBe("casino");
    expect(pathToPage("/casino/")).toBe("casino");
  });

  it("maps /arcade to the waiting room", () => {
    expect(pathToPage("/arcade")).toBe("arcade");
    expect(pathToPage("/arcade/")).toBe("arcade");
    expect(pageToPath("arcade")).toBe("/arcade");
  });

  it("maps /play to the table UI", () => {
    expect(pathToPage("/play")).toBe("play");
    expect(pathToPage("/play/")).toBe("play");
  });

  it("maps /feedback to the tester feedback form", () => {
    expect(pathToPage("/feedback")).toBe("feedback");
    expect(pathToPage("/feedback/")).toBe("feedback");
  });

  it("maps /privacy to the privacy page", () => {
    expect(pathToPage("/privacy")).toBe("privacy");
    expect(pathToPage("/privacy/")).toBe("privacy");
  });

  it("sends unknown paths home so testers still find the site", () => {
    expect(pathToPage("/tables")).toBe("landing");
  });
});

describe("pageToPath", () => {
  it("round-trips landing, play, and feedback", () => {
    expect(pageToPath("landing")).toBe("/");
    expect(pageToPath("play")).toBe("/play");
    expect(pageToPath("casino")).toBe("/casino");
    expect(pathToPage(pageToPath("casino"))).toBe("casino");
    expect(pageToPath("feedback")).toBe("/feedback");
    expect(pageToPath("privacy")).toBe("/privacy");
    expect(pathToPage(pageToPath("feedback"))).toBe("feedback");
    expect(pathToPage(pageToPath("privacy"))).toBe("privacy");
  });
});

describe("testerSiteUrls", () => {
  it("builds shareable home, play, and feedback URLs", () => {
    expect(testerSiteUrls("https://54-12-34-56.sslip.io")).toEqual({
      home: "https://54-12-34-56.sslip.io/",
      play: "https://54-12-34-56.sslip.io/play",
      slots: "https://54-12-34-56.sslip.io/slots",
      casino: "https://54-12-34-56.sslip.io/casino",
      arcade: "https://54-12-34-56.sslip.io/arcade",
      feedback: "https://54-12-34-56.sslip.io/feedback",
    });
  });
});
