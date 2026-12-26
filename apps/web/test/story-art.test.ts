import { describe, expect, it } from "vitest";
import { sceneOf } from "../src/components/StoryArt.tsx";

const story = (title: string, english: string, theme: Parameters<typeof sceneOf>[0]["theme"] = "other") => ({ title, theme, translations: { "en-IN": english } });

describe("the picture beside a story", () => {
  it("follows what the story says", () => {
    expect(sceneOf(story("The borrowed scooter", "The petrol ran out.", "family"))).toBe("scooter");
    expect(sceneOf(story("The evening it finally rained", "My father closed his umbrella."))).toBe("rain");
  });
  it("matches whole words, so training is not a train", () => {
    expect(sceneOf(story("My teacher training", "It was a long year.", "work"))).toBe("tea");
  });
  it("falls back to the theme, then to a cup of tea", () => {
    expect(sceneOf(story("Aaji's secret", "", "recipe"))).toBe("kitchen");
    expect(sceneOf({ title: "A quiet year", theme: "other", translations: {} })).toBe("tea");
  });
});
