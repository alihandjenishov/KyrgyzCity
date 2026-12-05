import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Star, Volume2, RotateCcw } from "lucide-react";
import type {
  Catalogue,
  Lang,
  Word,
  Lesson,
  LessonExercise,
  Dialogue,
  Progress,
  Review,
} from "../types";
import { t } from "../localization";
import { Recorder } from "../audio/Recorder";
import { normalizeAnswer, shuffle, WordBank } from "./WordBank";
export function WordCard({
  word,
  lang,
  learned,
  review,
  favorite,
  onLearn,
  onFavorite,
}: {
  word: Word;
  lang: Lang;
  learned: boolean;
  review?: Review;
  favorite: boolean;
  onLearn: () => void;
  onFavorite: () => void;
}) {
  const [audioMsg, setAudioMsg] = useState(false);
  const playback = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => playback.current?.pause(), [word.id]);
  return (
    <>
      <div className="word-heading">
        <div>
          <span className="eyebrow">
            {word.context[lang]} · {word.level}
          </span>
          <h3 lang="ky">{word.ky}</h3>
          <p>{word.translations[lang]}</p>
        </div>
        <button
          className={`icon-btn ${favorite ? "gold" : ""}`}
          onClick={onFavorite}
          aria-label={t("favorites", lang)}
        >
          <Star size={23} fill={favorite ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="example">
        <span>{t("example", lang)}</span>
        <p lang="ky">{word.example}</p>
      </div>
      <div className="row">
        <button
          className="btn secondary"
          onClick={() => {
            if (word.audio) {
              playback.current?.pause();
              const audio = new Audio(word.audio);
              playback.current = audio;
              audio
                .play()
                .then(() => setAudioMsg(false))
                .catch(() => setAudioMsg(true));
            } else setAudioMsg(true);
          }}
        >
          <Volume2 size={17} />
          {t("audio", lang)}
        </button>
        <button className="btn primary" onClick={onLearn}>
          {learned ? <Check size={17} /> : <Star size={17} />}{" "}
          {t(learned ? "learned" : "learnWord", lang)}
          {!learned && " +5 XP"}
        </button>
      </div>
      {audioMsg && (
        <p className="notice" role="status">
          {t("noAudio", lang)}
        </p>
      )}
      {review && (
        <p className="tiny muted">
          {t("nextReview", lang)}:{" "}
          {new Intl.DateTimeFormat(lang === "ky" ? "ky-KG" : lang === "en" ? "en-GB" : "ru-RU", {
            dateStyle: "medium",
            timeZone: "Asia/Bishkek",
          }).format(review.due)}
        </p>
      )}
      <Recorder lang={lang} text={word.ky} />
    </>
  );
}
export function LessonPlayer({
  lesson,
  catalogue,
  lang,
  onAnswer,
  onComplete,
  already,
}: {
  lesson: Lesson;
  catalogue: Catalogue;
  lang: Lang;
  onAnswer: (id: string, correct: boolean) => void;
  onComplete: () => void;
  already: boolean;
}) {
  const [words] = useState(() =>
    lesson.word_ids.flatMap((id) => catalogue.vocabulary.find((word) => word.id === id) ?? []),
  );
  const [preview, setPreview] = useState(true);
  const [stage, setStage] = useState(0);
  const [wasAlready] = useState(already);
  const [round, setRound] = useState(0);
  const size = words.length;
  const exercises = [lesson.reading, lesson.grammar_exercise].filter(
    (item): item is LessonExercise => !!item,
  );
  const afterReading = size + exercises.length;
  function next() {
    if (stage === afterReading && round === 0) onComplete();
    setStage((old) => old + 1);
  }
  if (!size) return null;
  if (stage > afterReading)
    return (
      <div className="completion">
        <div className="completion-icon">✦</div>
        <h3>{t("lessonDone", lang)}</h3>
        <p>{wasAlready || round > 0 ? t("doneBefore", lang) : "+30 XP"}</p>
        <p className="muted">{lesson.note[lang]}</p>
        <button
          className="btn secondary"
          onClick={() => {
            setStage(0);
            setRound((old) => old + 1);
            setPreview(true);
          }}
        >
          <RotateCcw size={17} />
          {t("repeatLesson", lang)}
        </button>
      </div>
    );
  if (preview)
    return (
      <>
        <p className="notice">{lesson.note[lang]}</p>
        <h3>{t("newWords", lang)}</h3>
        <dl className="lesson-preview">
          {words.map((word) => (
            <div key={word.id}>
              <dt lang="ky">{word.ky}</dt>
              <dd>
                {lang !== "ky" && <span>{word.translations[lang]} · </span>}
                <span lang="ky">{word.example}</span>
              </dd>
            </div>
          ))}
        </dl>
        <button className="btn primary" onClick={() => setPreview(false)}>
          {t("start", lang)}
          <ArrowRight size={17} />
        </button>
      </>
    );
  return (
    <>
      <div className="lesson-meta">
        <span>
          {lesson.level} · {stage + 1}/{afterReading + 1}
        </span>
        <span>
          {lesson.minutes} {t("minutes", lang)}
        </span>
      </div>
      <div className="bar">
        <i style={{ width: (stage / (afterReading + 1)) * 100 + "%" }} />
      </div>
      {stage < size ? (
        <VocabularyExercise
          key={stage}
          word={words[stage]}
          bank={catalogue.vocabulary}
          mode={stage % 3}
          lang={lang}
          next={next}
          onAnswer={(ok) => onAnswer(words[stage].id, ok)}
        />
      ) : stage < afterReading ? (
        <ReadingExercise key={stage} reading={exercises[stage - size]} lang={lang} next={next} />
      ) : (
        <>
          <p className="notice">{lesson.note[lang]}</p>
          <span className="eyebrow">{t("buildSentence", lang)}</span>
          <h3 className="question">{lesson.sentence_translation[lang]}</h3>
          <WordBank
            key={round}
            words={lesson.sentence}
            distractors={lesson.distractors ?? []}
            accepted={lesson.sentence_variants ?? [lesson.sentence.join(" ")]}
            explanation={lesson.note[lang]}
            lang={lang}
            next={next}
          />
        </>
      )}
      <p className="tiny muted">{t("noPunishment", lang)}</p>
    </>
  );
}

function ReadingExercise({
  reading,
  lang,
  next,
}: {
  reading: LessonExercise;
  lang: Lang;
  next: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [options] = useState(() =>
    shuffle(reading.choices.map((text, index) => ({ text, index }))),
  );
  const correct = selected === reading.answer;
  return (
    <>
      {reading.text && (
        <p className="speech" lang="ky">
          {reading.text}
        </p>
      )}
      <h3 className="question">{reading.question[lang]}</h3>
      <div className="answers">
        {options.map(({ text, index }) => (
          <button
            key={index}
            className="answer"
            disabled={correct}
            onClick={() => setSelected(index)}
          >
            {text}
          </button>
        ))}
      </div>
      {selected !== null && (
        <div className={`feedback ${correct ? "correct" : "incorrect"}`} role="status">
          <strong>{t(correct ? "correct" : "incorrect", lang)}</strong>
          <p>{reading.explanation[lang]}</p>
          {correct && (
            <button className="btn primary" onClick={next}>
              {t("next", lang)}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function VocabularyExercise({
  word,
  bank,
  mode,
  lang,
  next,
  onAnswer,
}: {
  word: Word;
  bank: Word[];
  mode: number;
  lang: Lang;
  next: () => void;
  onAnswer: (ok: boolean) => void;
}) {
  const typed = mode === 2;
  const [value, setValue] = useState("");
  const [selected, setSelected] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const label = (item: Word) => (mode === 0 ? item.translations[lang] : item.ky);
  const [options] = useState(() => {
    const texts = new Set([normalizeAnswer(label(word))]);
    const other = shuffle(
      bank.filter((item) => item.id !== word.id && item.category === word.category),
    );
    return shuffle([
      word,
      ...other
        .filter((item) => {
          const text = normalizeAnswer(label(item));
          if (texts.has(text)) return false;
          texts.add(text);
          return true;
        })
        .slice(0, 3),
    ]);
  });
  const correct = feedback === "correct";
  function check(id: string) {
    if (correct) return;
    const ok = typed ? normalizeAnswer(value) === normalizeAnswer(word.ky) : id === word.id;
    setSelected(id);
    setFeedback(ok ? "correct" : "incorrect");
    onAnswer(ok);
  }
  function insert(char: string) {
    const el = input.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + char + value.slice(end));
    setFeedback(null);
    el?.focus();
    requestAnimationFrame(() =>
      input.current?.setSelectionRange(start + char.length, start + char.length),
    );
  }
  function clue() {
    const term = normalizeAnswer(word.ky);
    const start = word.example.toLocaleLowerCase().indexOf(term);
    if (start < 0 || mode === 0) return word.example;
    return word.example.slice(0, start) + "___" + word.example.slice(start + term.length);
  }
  return (
    <>
      <span className="eyebrow">
        {t(typed ? "typeWord" : mode === 1 ? "chooseWord" : "chooseTranslation", lang)}
      </span>
      <h3 className="question">
        {lang === "ky" && mode !== 0 ? clue() : mode === 0 ? word.ky : word.translations[lang]}
      </h3>
      {typed ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (correct) next();
            else check("");
          }}
        >
          <input
            ref={input}
            aria-label={t("typeWord", lang)}
            lang="ky"
            value={value}
            readOnly={correct}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => {
              setValue(event.target.value);
              setFeedback(null);
            }}
          />
          <div className="token-pool">
            {["ө", "ү", "ң", "Ө", "Ү", "Ң"].map((char) => (
              <button
                key={char}
                type="button"
                className="word-token"
                disabled={correct}
                onClick={() => insert(char)}
              >
                {char}
              </button>
            ))}
          </div>
          {!correct && (
            <button className="btn primary" disabled={!value.trim()}>
              {t("check", lang)}
            </button>
          )}
        </form>
      ) : (
        <div className="answers">
          {options.map((option) => (
            <button
              key={option.id}
              className={`answer ${option.id === selected ? feedback : ""}`}
              disabled={correct}
              onClick={() => check(option.id)}
            >
              {label(option)}
            </button>
          ))}
        </div>
      )}
      {feedback && (
        <div className={`feedback ${feedback}`} role="status">
          <strong>{t(feedback, lang)}</strong>
          {!correct && (
            <p>
              {word.ky} · {word.translations[lang]}
              <br />
              {word.example}
            </p>
          )}
          {correct && (
            <button className="btn primary" onClick={next}>
              {t("next", lang)}
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function DialoguePlayer({
  dialogue,
  location,
  lang,
  name,
  onComplete,
  already,
}: {
  dialogue: Dialogue;
  location: Catalogue["locations"][number];
  lang: Lang;
  name: string;
  onComplete: () => void;
  already: boolean;
}) {
  const [wasAlready] = useState(already);
  const [index, setIndex] = useState(0);
  const complete = useRef(false);
  const [steps] = useState(() => {
    const path: Dialogue["nodes"] = [];
    let id: string | null | undefined = "0";
    while (id != null) {
      const node = dialogue.nodes.find((item) => item.id === id);
      if (!node || path.includes(node)) break;
      path.push(node);
      id = node.input_mode ? node.next : node.options?.find((option) => option.correct)?.next;
    }
    return path;
  });
  const current = steps[index];
  if (!current)
    return (
      <div className="completion">
        <div className="completion-icon">☺</div>
        <h3>{t("dialogueDone", lang)}</h3>
        <p>{wasAlready ? t("doneBefore", lang) : "+25 XP"}</p>
      </div>
    );
  const answer =
    current.expected_answer ?? current.options?.find((option) => option.correct)?.text ?? "";
  const playerName = name.trim() || "";
  return (
    <>
      <div className="npc-header">
        <div className="npc-avatar">{location.npc.name[0]}</div>
        <div>
          <strong>{location.npc.name}</strong>
          <p className="muted">{location.npc.role[lang]}</p>
        </div>
        <span className="tag">
          {dialogue.level ?? "A1"} · {index + 1}/{steps.length}
        </span>
      </div>
      <div className="speech">
        <h3 lang="ky">{current.text}</h3>
        {lang !== "ky" && (
          <details>
            <summary>{t("translation", lang)}</summary>
            <p>{current.translation[lang]}</p>
          </details>
        )}
        {current.audio && (
          <audio src={current.audio} controls preload="none" aria-label={t("audio", lang)} />
        )}
      </div>
      <p className="dialogue-task">
        <strong>{t("translateReply", lang)}</strong>
        <br />
        {(current.answer_translation?.[lang] ?? current.explanation[lang]).replaceAll(
          "{name}",
          () => playerName,
        )}
      </p>
      <WordBank
        key={current.id}
        words={current.word_bank ?? answer.split(/\s+/)}
        distractors={
          current.distractors ??
          current.options
            ?.filter((option) => !option.correct)
            .flatMap((option) => option.text.split(/\s+/)) ??
          []
        }
        accepted={current.accepted_answers ?? [answer]}
        explanation={current.explanation[lang]}
        name={playerName}
        lang={lang}
        next={() => {
          if (index + 1 === steps.length && !complete.current) {
            complete.current = true;
            onComplete();
          }
          setIndex((old) => old + 1);
        }}
      />
    </>
  );
}
export function MiniMap({
  locations,
  position,
  visited,
  onSelect,
  lang,
}: {
  locations: Catalogue["locations"];
  position: [number, number];
  visited: string[];
  onSelect: (id: string) => void;
  lang: Lang;
}) {
  return (
    <div className="mini-map" aria-label={t("map", lang)}>
      <svg viewBox="0 0 106 106" role="img">
        <rect width="106" height="106" rx="12" fill="#e1e6d5" />
        {[-17, 17].map((v) => (
          <g key={v}>
            <rect x={v + 50} y={3} width={6} height={100} fill="#bac7ba" />
            <rect x={3} y={v + 50} width={100} height={6} fill="#bac7ba" />
          </g>
        ))}
        {locations.map((l) => (
          <g
            key={l.id}
            role="button"
            tabIndex={0}
            aria-label={l.title[lang]}
            onClick={() => onSelect(l.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") onSelect(l.id);
            }}
          >
            <rect
              x={l.position[0] + 53 - l.size[0] / 2}
              y={l.position[1] + 53 - l.size[1] / 2}
              width={l.size[0]}
              height={l.size[1]}
              rx={2}
              fill={visited.includes(l.id) ? "#769a86" : l.color}
            />
          </g>
        ))}
        <circle
          cx={position[0] + 53}
          cy={position[1] + 53}
          r={4}
          stroke="#fff9e9"
          strokeWidth={2}
          fill="#c86d52"
        />
      </svg>
      <span>
        <i />
        {t("you", lang)}
      </span>
    </div>
  );
}
