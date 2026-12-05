import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t } from "../localization";
import type { Lang } from "../types";
export function Modal({
  title,
  children,
  onClose,
  lang,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  lang: Lang;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    const nodes = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          "button,input,select,textarea,a[href],audio[controls],summary,[tabindex]",
        ) ?? [],
      ).filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(":disabled") &&
          !el.closest("[hidden], details:not([open]) :not(summary)") &&
          el.getClientRects().length > 0,
      );
    ref.current?.focus();
    nodes()[0]?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab") {
        const ns = nodes(),
          first = ns[0],
          last = ns.at(-1);
        if (!first || !last) {
          e.preventDefault();
          ref.current?.focus();
        } else if (!ns.includes(document.activeElement as HTMLElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      queueMicrotask(() => {
        if (
          before?.isConnected &&
          !before.closest("[inert]") &&
          !document.querySelector("[aria-modal=true]")
        )
          before.focus();
      });
    };
  }, []);
  return createPortal(
    <div
      className="modal-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={ref}
        tabIndex={-1}
      >
        <header>
          <h2 id="modal-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t("close", lang)}>
            <X size={21} />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
