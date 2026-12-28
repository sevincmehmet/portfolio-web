import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ViewMode } from "../../context/viewContextBase";
import { cleanApiKey } from "../apiKey";
import { agentTheme } from "./agentTheme";

const KEY_PAGE = "https://aistudio.google.com/apikey";

export interface OwnKeyFormProps {
  view: ViewMode;
  onUse: (key: string) => void;
  onCancel: () => void;
}

export const OwnKeyForm = ({ view, onUse, onCancel }: OwnKeyFormProps) => {
  const field = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const theme = agentTheme[view];

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    // Döngü kodu, anahtar yazılırken hazır olsun
    void import("../askWithOwnKey").catch(() => undefined);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = field.current;
    const key = cleanApiKey(input?.value ?? "");
    if (!input || !key) {
      setInvalid(true);
      input?.focus();
      return;
    }
    // Alan dolu kaybolursa tarayıcı bunu bir giriş sanıp kaydetmeyi önerebilir
    input.value = "";
    onUse(key);
  };

  return (
    <form onSubmit={submit} className="space-y-3 min-h-0 overflow-y-auto">
      <label
        htmlFor="asistan-anahtar"
        className="block text-[0.95rem] text-white/85"
      >
        Gemini API anahtarınız
      </label>
      {/* Değer React durumuna girmez; alan yalnız gönderirken okunur */}
      <input
        ref={field}
        id="asistan-anahtar"
        type="password"
        // "off" parola alanında yok sayılıyor; tek kullanımlık kod kaydedilmez
        autoComplete="one-time-code"
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        spellCheck={false}
        autoCapitalize="none"
        aria-invalid={invalid}
        aria-describedby={
          invalid ? "asistan-anahtar-hata asistan-anahtar-not" : "asistan-anahtar-not"
        }
        onInput={() => setInvalid(false)}
        className={`w-full h-13 bg-transparent text-base text-white outline-none ${view === "zen" ? "" : "px-4"} ${theme.field.replaceAll("focus-within:", "focus:")}`}
      />
      {invalid && (
        <p
          id="asistan-anahtar-hata"
          role="alert"
          className="text-sm text-amber-400"
        >
          Bu bir Gemini anahtarına benzemiyor. Tamamını kopyaladığınızdan emin
          olun.
        </p>
      )}
      <p
        id="asistan-anahtar-not"
        className="text-[0.8rem] leading-relaxed text-white/65"
      >
        Anahtar yalnız bu sekmenin belleğinde durur, sayfa yenilenince silinir.
        Sorularınızla birlikte doğrudan Google'a gider, bu sitenin sunucusuna
        uğramaz. Kullanım sizin Google hesabınıza yazılır.{" "}
        <a
          href={KEY_PAGE}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white underline underline-offset-4 hover:text-amber-400"
        >
          Anahtar alın
        </a>
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          className={`h-11 text-sm transition-colors ${theme.preset}`}
        >
          Bu anahtarla sor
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
