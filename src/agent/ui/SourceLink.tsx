import type { ViewMode } from "../../context/viewContextBase";
import { sourceLabel, type SourceId } from "../sources";

interface SourceLinkProps {
  source: SourceId;
  view: ViewMode;
  onOpen: (source: SourceId) => void;
}

export const SourceLink = ({ source, view, onOpen }: SourceLinkProps) => (
  <button
    type="button"
    onClick={() => onOpen(source)}
    // Yazı küçük kalır, dokunma alanı 44 pikseli bulur
    className="relative text-left text-[0.8rem] text-amber-400 underline underline-offset-4 decoration-amber-400/40 hover:text-amber-300 transition-colors before:absolute before:-inset-x-1 before:-inset-y-3"
  >
    {sourceLabel(source, view)}
  </button>
);
