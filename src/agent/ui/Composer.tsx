import { useState, type FormEvent, type Ref } from "react";
import type { ViewMode } from "../../context/viewContextBase";
import { MAX_QUESTION_LENGTH } from "../protocol";
import { agentTheme } from "./agentTheme";
import { SendIcon, StopIcon } from "./icons";

interface ComposerProps {
  view: ViewMode;
  busy: boolean;
  inputRef: Ref<HTMLInputElement>;
  onAsk: (question: string) => void;
  onCancel: () => void;
  /** Soru alanına sığmayan yapıştırma büyük ihtimalle ilandır */
  onLongPaste: (text: string) => void;
}

// Taslak metin burada kalır: her tuşta yalnız bu bileşen çizilir
export const Composer = ({
  view,
  busy,
  inputRef,
  onAsk,
  onCancel,
  onLongPaste,
}: ComposerProps) => {
  const [draft, setDraft] = useState("");
  const theme = agentTheme[view];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;
    onAsk(question);
    setDraft("");
    // Telefonda klavye kapanmazsa asistanın sayfada yaptığı iş görünmez
    if (window.matchMedia("(pointer: coarse)").matches)
      event.currentTarget.querySelector("input")?.blur();
  };

  return (
    <form
      onSubmit={submit}
      className={`flex items-center gap-1 transition-colors ${view === "zen" ? "" : "pl-4 pr-1"} ${theme.field}`}
    >
      <input
        ref={inputRef}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text");
          if (pasted.length <= MAX_QUESTION_LENGTH) return;
          event.preventDefault();
          onLongPaste(pasted);
        }}
        maxLength={MAX_QUESTION_LENGTH}
        aria-label="Mehmet Ali'nin işleri hakkında soru"
        placeholder="Bir soru yazın"
        autoComplete="off"
        enterKeyHint="send"
        // 16px: iOS daha küçük yazıda odaklanınca sayfayı büyütür
        className="flex-1 min-w-0 h-13 bg-transparent text-base text-white placeholder:text-white/50 outline-none"
      />
      {busy ? (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Vazgeç"
          className={`grid place-items-center size-11 transition-colors ${theme.send}`}
        >
          <StopIcon />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Sor"
          className={`grid place-items-center size-11 transition-colors ${theme.send}`}
        >
          <SendIcon />
        </button>
      )}
    </form>
  );
};
