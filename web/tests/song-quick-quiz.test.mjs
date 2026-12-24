import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import {
  createQuizRound,
  scoreQuiz,
  QUIZ_DOMAINS,
} from "../src/panorama/song-quick-quiz.mjs";
const bank = JSON.parse(
  readFileSync(
    new URL("../../docs/data/song-quick-quiz.json", import.meta.url),
    "utf8",
  ),
).questions;
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
describe("independent Song quiz", () => {
  test("always chooses eight different questions, two from each domain, randomizes positions", () => {
    const seen = new Set(),
      positions = new Set();
    for (let i = 0; i < 60; i++) {
      const questions = createQuizRound(bank, seeded(i));
      expect(questions).toHaveLength(8);
      expect(new Set(questions.map((q) => q.id)).size).toBe(8);
      for (const group of QUIZ_DOMAINS)
        expect(questions.filter((q) => q.group === group)).toHaveLength(2);
      questions.forEach((q) => {
        expect([...q.order].sort()).toEqual([0, 1, 2, 3]);
        positions.add(q.order.indexOf(q.answer));
      });
      seen.add(questions.map((q) => q.id).join());
    }
    expect(seen.size).toBeGreaterThan(55);
    expect(positions.size).toBe(4);
  });
  test("counts correct, incomplete and mixed outcomes independently of visual choice order", () => {
    const quiz = createQuizRound(bank, seeded(8));
    const empty = scoreQuiz(quiz, []);
    expect(empty).toMatchObject({
      correct: 0,
      answered: 0,
      total: 8,
      identity: "mixed",
    });
    const perfect = scoreQuiz(
      quiz,
      quiz.map((q) => q.answer),
    );
    expect(perfect).toMatchObject({
      correct: 8,
      answered: 8,
      total: 8,
      identity: "mixed",
    });
    const onlySky = scoreQuiz(
      quiz,
      quiz.map((q) => (q.group === "sky" ? q.answer : null)),
    );
    expect(onlySky).toMatchObject({
      correct: 2,
      answered: 2,
      total: 8,
      identity: "sky",
    });
    expect(onlySky.domains.sky).toEqual({ correct: 2, total: 2 });
    const wrong = scoreQuiz(
      quiz,
      quiz.map((q) => (q.answer + 1) % 4),
    );
    expect(wrong).toMatchObject({
      correct: 0,
      answered: 8,
      total: 8,
      identity: "mixed",
    });
  });
});
