import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { t } from "../localization";
import type { Lang } from "../types";

export function shuffle<T>(entries: readonly T[]): T[] {
  const result = [...entries];
  for (let end = result.length - 1; end > 0; end--) {
    const other = Math.floor(Math.random() * (end + 1));
    [result[end], result[other]] = [result[other], result[end]];
  }
  return result;
}

export function normalizeAnswer(text: string) {
  return text
    .normalize("NFC")
    .toLocaleLowerCase()
    .replace(/[.!?,;:…«»"“”]/gu, "")
    .trim()
    .replace(/\s+/gu, " ");
}

export function WordBank({
  words,
  distractors,
  accepted,
  explanation,
  name = "",
  lang,
  next,
}: {
  words: string[];
  distractors: string[];
  accepted: string[];
  explanation: string;
  name?: string;
  lang: Lang;
  next: () => void;
}) {
  const render = (text: string) => text.replaceAll("{name}", () => name);
  const [pool] = useState(() =>
    shuffle(
      [...words, ...distractors].map((value, id) => ({
        id,
        text: render(value),
      })),
    ),
  );
  const [selected, setSelected] = useState<typeof pool>([]);
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const continued = useRef(false);
  const correct = feedback === "correct";
  function move(id: number, offset: number) {
    const from = selected.findIndex((item) => item.id === id);
    const to = from + offset;
    if (correct || to < 0 || to >= selected.length) return;
    const next = [...selected];
    [next[from], next[to]] = [next[to], next[from]];
    setSelected(next);
    setFeedback(null);
  }
  function check() {
    const answer = normalizeAnswer(selected.map((item) => item.text).join(" "));
    setFeedback(
      accepted.some((value) => normalizeAnswer(render(value)) === answer) ? "correct" : "incorrect",
    );
  }
  return (
    <div className="word-bank">
      <p className="tiny muted">{t("yourSentence", lang)}</p>
      <div className="sentence-answer" aria-label={t("yourSentence", lang)}>
        {selected.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className="word-token"
            disabled={correct}
            aria-label={`${item.text} · ${t("removeTile", lang)}`}
            onKeyDown={(event) => {
              if (!event.altKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
              event.preventDefault();
              move(item.id, event.key === "ArrowLeft" ? -1 : 1);
            }}
            onClick={() => {
              setSelected((old) => old.filter((token) => token.id !== item.id));
              setFeedback(null);
            }}
          >
            {item.text}
            <span className="sr-only"> {i + 1}</span>
          </button>
        ))}
      </div>
      <p className="tiny muted">{t("wordBank", lang)}</p>
      <div className="token-pool">
        {pool.map((item) => (
          <button
            key={item.id}
            data-tile={item.id}
            type="button"
            className="word-token"
            disabled={correct || selected.some((token) => token.id === item.id)}
            onClick={() => {
              setSelected((old) => [...old, item]);
              setFeedback(null);
            }}
          >
            {item.text}
          </button>
        ))}
      </div>
      {!correct && (
        <button type="button" className="btn primary" disabled={!selected.length} onClick={check}>
          {t("check", lang)}
        </button>
      )}
      {feedback && (
        <div className={`feedback ${feedback}`} role="status">
          <strong>{t(feedback, lang)}</strong>
          <p>{explanation}</p>
          {correct && (
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                if (continued.current) return;
                continued.current = true;
                next();
              }}
            >
              {t("next", lang)} <ArrowRight size={17} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
