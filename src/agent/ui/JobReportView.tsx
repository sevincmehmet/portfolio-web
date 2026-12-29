import type { ReactNode } from "react";
import type { ViewMode } from "../../context/viewContextBase";
import type { JobReport } from "../jobReport";
import type { SourceId } from "../sources";
import { SourceLink } from "./SourceLink";

interface JobReportViewProps {
  report: JobReport;
  view: ViewMode;
  onOpenSource: (source: SourceId) => void;
}

const Group = ({ title, children }: { title: string; children: ReactNode[] }) =>
  children.length > 0 && (
    <section className="space-y-1.5">
      <h3 className="text-[0.8rem] font-semibold text-white/60">{title}</h3>
      <ul className="space-y-2.5 text-[0.9rem] leading-snug text-white/85 [overflow-wrap:anywhere]">
        {children}
      </ul>
    </section>
  );

export const JobReportView = ({
  report,
  view,
  onOpenSource,
}: JobReportViewProps) => (
  <div className="space-y-4">
    <Group title="Uyanlar">
      {report.matches.map(({ text, source }) => (
        <li key={text}>
          {text} <SourceLink source={source} view={view} onOpen={onOpenSource} />
        </li>
      ))}
    </Group>
    <Group title="Sitede göremediklerim">
      {report.missing.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </Group>
    <Group title="Ona sorabilecekleriniz">
      {report.questions.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </Group>
  </div>
);
