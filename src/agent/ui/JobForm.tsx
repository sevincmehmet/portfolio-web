import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ViewMode } from "../../context/viewContextBase";
import { MAX_JOB_LENGTH } from "../protocol";
import { agentTheme } from "./agentTheme";

/** Bundan kısası ilan değil, soru */
const MIN_JOB_LENGTH = 60;

interface JobFormProps {
  view: ViewMode;
  initialText: string;
  onCompare: (jobPosting: string) => void;
  onCancel: () => void;
}

export const JobForm = ({
  view,
  initialText,
  onCompare,
  onCancel,
}: JobFormProps) => {
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(initialText);
  const theme = agentTheme[view];
  const length = draft.trim().length;
  const tooLong = length > MAX_JOB_LENGTH;

  useEffect(() => field.current?.focus({ preventScroll: true }), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (length >= MIN_JOB_LENGTH && !tooLong) onCompare(draft.trim());
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 min-h-0 overflow-y-auto"
    >
      <label htmlFor="asistan-ilan" className="text-[0.95rem] text-white/85">
        İlan metnini yapıştırın
      </label>
      <textarea
        ref={field}
        id="asistan-ilan"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        rows={5}
        aria-describedby="asistan-ilan-not"
        aria-invalid={tooLong}
        className={`w-full min-h-28 resize-none py-3 bg-transparent text-base leading-snug text-white outline-none ${view === "zen" ? "" : "px-4 !rounded-2xl"} ${theme.field.replaceAll("focus-within:", "focus:")}`}
      />
      {tooLong && (
        <p role="alert" className="text-sm text-amber-400">
          Metin {length - MAX_JOB_LENGTH} karakter uzun. Şirket tanıtımını çıkarıp
          görev ve nitelikleri bırakın.
        </p>
      )}
      <p
        id="asistan-ilan-not"
        className="text-[0.8rem] leading-relaxed text-white/65"
      >
        Metin cevap için Google Gemini'ye gönderilir, bu site kaydetmez. Gizli
        bir şey varsa çıkarın.
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={length < MIN_JOB_LENGTH || tooLong}
          className={`h-11 text-sm transition-colors disabled:opacity-40 ${theme.preset}`}
        >
          Karşılaştır
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`h-11 text-sm transition-colors ${theme.link}`}
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
};
