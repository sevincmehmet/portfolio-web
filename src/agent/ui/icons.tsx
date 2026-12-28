import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="shrink-0"
  >
    {children}
  </svg>
);

// İmleç: asistanın işi konuşmak değil, sayfayı kullanmak
export const PointerIcon = () => (
  <Icon>
    <path d="M4.5 4.1 9.9 19a.6.6 0 0 0 1.1 0l2.3-5.4a.6.6 0 0 1 .3-.3L19 11a.6.6 0 0 0 0-1.1L5.2 3.4a.6.6 0 0 0-.7.7Z" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </Icon>
);

export const SendIcon = () => (
  <Icon>
    <path d="M12 19V5" />
    <path d="m6 11 6-6 6 6" />
  </Icon>
);

export const StopIcon = () => (
  <Icon>
    <rect x="7" y="7" width="10" height="10" rx="1.5" />
  </Icon>
);
