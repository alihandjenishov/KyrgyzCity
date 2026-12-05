// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { normalizeAnswer, WordBank } from "./WordBank";

afterEach(cleanup);

it("normalizes punctuation, spaces and case while preserving Kyrgyz vowel and consonant distinctions", () => {
  expect(normalizeAnswer("  Ң, Ө, Ү!  ")).toBe("ң ө ү");
  expect(normalizeAnswer("ң ө ү")).not.toBe(normalizeAnswer("н о у"));
  expect(normalizeAnswer("  МЕНИН\t атым «Аруу Нур»! ")).toBe("менин атым аруу нур");
});

it("supports two identical tiles and an accepted alternative, retaining order after a retry", () => {
  const next = vi.fn();
  const view = render(
    <WordBank
      words={["Сөз", "сөз", "болот."]}
      distractors={["түн", "жол"]}
      accepted={["Сөз сөз болот.", "Сөз болот сөз."]}
      explanation="Try a different order."
      lang="en"
      next={next}
    />,
  );
  const pool = view.container.querySelector(".token-pool") as HTMLElement;
  const check = screen.getByRole("button", { name: "Check" });
  expect((check as HTMLButtonElement).disabled).toBe(true);
  const order = [...pool.children].map((el) => (el as HTMLElement).dataset.tile);
  fireEvent.click(within(pool).getByRole("button", { name: "түн" }));
  fireEvent.click(check);
  expect(screen.getByText("Try a different order.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^түн ·/ }));
  expect([...pool.children].map((el) => (el as HTMLElement).dataset.tile)).toEqual(order);
  for (const tile of ["Сөз", "болот.", "сөз"])
    fireEvent.click(within(pool).getByRole("button", { name: tile }));
  fireEvent.click(check);
  const button = screen.getByRole("button", { name: "Next" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(next).toHaveBeenCalledTimes(1);
});
