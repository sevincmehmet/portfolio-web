import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import type { ViewMode } from "../../context/viewContextBase";
import type { JobPosting } from "../agentState";
import { checkFile, type PdfProblem, type PdfText } from "../pdfText";
import { MAX_JOB_LENGTH } from "../protocol";
import { agentTheme } from "./agentTheme";
import { WorkingDots } from "./WorkingDots";

/** Bundan kısası ilan değil, soru */
const MIN_JOB_LENGTH = 60;

type Problem = PdfProblem | "unavailable";

const problemText: Record<Problem, string> = {
  not_pdf: "Bu dosya PDF değil. İlanın metnini kopyalayıp yapıştırabilirsiniz.",
  too_big:
    "Dosya 5 MB'tan büyük, bana ağır geldi :) İlanın metnini yapıştırın, oradan bakayım.",
  too_many_pages:
    "10 sayfadan uzun bir ilan ilk kez görüyorum :) Görev ve nitelikler kısmını yapıştırır mısınız?",
  locked:
    "PDF şifreli, içine bakamadım. Metnini yapıştırırsanız hemen karşılaştırayım.",
  scanned:
    "Bu PDF yazı değil fotoğraf gibi, içinden metin çıkmadı. İlanı yapıştırır mısınız?",
  broken: "PDF'i açamadım, dosya bozuk olabilir. Metnini yapıştırabilirsiniz.",
  unavailable:
    "PDF okuyucu inmedi, bağlantı kopmuş olabilir. Yeniden deneyin ya da metni yapıştırın.",
};

const readFile = async (
  file: File,
): Promise<PdfText | { ok: false; problem: Problem }> => {
  const problem = await checkFile(file);
  if (problem) return { ok: false, problem };
  const reader = await import("../readPdf").catch(() => null);
  return reader
    ? reader.readPdf(file)
    : { ok: false, problem: "unavailable" };
};

type FileState =
  | { status: "none" }
  | { status: "reading"; name: string }
  | { status: "read"; name: string }
  | { status: "failed"; problem: Problem };

interface JobFormProps {
  view: ViewMode;
  initial: JobPosting;
  onCompare: (job: JobPosting) => void;
  onCancel: () => void;
}

export const JobForm = ({
  view,
  initial,
  onCompare,
  onCancel,
}: JobFormProps) => {
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(initial.text);
  const [file, setFile] = useState<FileState>(
    initial.fileName
      ? { status: "read", name: initial.fileName }
      : { status: "none" },
  );
  const [dragging, setDragging] = useState(false);
  // Peş peşe iki dosya seçilirse yavaş biten eskisi yenisini ezmesin
  const latestRead = useRef(0);
  const theme = agentTheme[view];
  const length = draft.trim().length;
  const tooLong = length > MAX_JOB_LENGTH;
  const reading = file.status === "reading";
  const ready = length >= MIN_JOB_LENGTH && !tooLong && !reading;

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    // Formun yanına bırakılan dosyayı tarayıcı açıp siteden çıkarmasın
    const keepPage = (event: Event) => event.preventDefault();
    window.addEventListener("dragover", keepPage);
    window.addEventListener("drop", keepPage);
    return () => {
      window.removeEventListener("dragover", keepPage);
      window.removeEventListener("drop", keepPage);
    };
  }, []);

  const read = async (picked: File) => {
    const turn = ++latestRead.current;
    setFile({ status: "reading", name: picked.name });
    const result = await readFile(picked);
    if (turn !== latestRead.current) return;
    if (!result.ok) {
      setFile({ status: "failed", problem: result.problem });
      return;
    }
    setDraft(result.text);
    setFile({ status: "read", name: picked.name });
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files[0];
    if (dropped) void read(dropped);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    onCompare({
      text: draft.trim(),
      fileName: file.status === "read" ? file.name : null,
    });
  };

  return (
    <form
      onSubmit={submit}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={drop}
      className="flex flex-col gap-3 min-h-0 overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="asistan-ilan" className="text-[0.95rem] text-white/85">
          İlanı yapıştırın ya da
        </label>
        <button
          type="button"
          onClick={() => picker.current?.click()}
          disabled={reading}
          className={`shrink-0 h-11 text-sm transition-colors disabled:opacity-40 ${theme.link}`}
        >
          PDF seç
        </button>
        <input
          ref={picker}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="İlan PDF'i"
          tabIndex={-1}
          className="hidden"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            // Aynı dosya yeniden seçilince de olay gelsin
            event.target.value = "";
            if (picked) void read(picked);
          }}
        />
      </div>
      <textarea
        ref={field}
        id="asistan-ilan"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          // Metin silindiyse artık o dosyanın içeriği değildir
          if (!event.target.value.trim() && file.status === "read")
            setFile({ status: "none" });
        }}
        rows={5}
        readOnly={reading}
        placeholder={dragging ? "PDF'i buraya bırakın" : undefined}
        aria-describedby="asistan-ilan-not"
        aria-invalid={tooLong}
        className={`w-full min-h-28 shrink-0 resize-none py-3 bg-transparent text-base leading-snug text-white placeholder:text-white/60 outline-none ${view === "zen" ? "" : "px-4 !rounded-2xl"} ${theme.field.replaceAll("focus-within:", "focus:")} ${dragging ? "!border-amber-500" : ""}`}
      />
      <div role="status" className="text-sm leading-snug empty:hidden">
        {file.status === "reading" && (
          <p className="flex items-center gap-3 text-white">
            <WorkingDots /> PDF'i okuyorum…
          </p>
        )}
        {file.status === "read" && (
          <p className="text-white/75 [overflow-wrap:anywhere]">
            {file.name} okundu. Göndermeden önce metne göz atın.
          </p>
        )}
        {file.status === "failed" && (
          <p className="text-amber-400">{problemText[file.problem]}</p>
        )}
      </div>
      {tooLong && (
        <p role="alert" className="text-sm text-amber-400">
          Metin sınırdan {(length - MAX_JOB_LENGTH).toLocaleString("tr")}{" "}
          karakter uzun. Şirket tanıtımını çıkarıp görev ve nitelikleri bırakın.
        </p>
      )}
      <p
        id="asistan-ilan-not"
        className="text-[0.8rem] leading-relaxed text-white/65"
      >
        PDF cihazınızda okunur, dosya hiçbir yere gönderilmez. Kutudaki metin
        cevap için Google Gemini'ye gider, bu site kaydetmez. Gizli bir şey
        varsa çıkarın.
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!ready}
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
