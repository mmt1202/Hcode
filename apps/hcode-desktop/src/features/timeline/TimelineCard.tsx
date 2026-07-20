import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";

import type { TimelineItemTone } from "./timelineItemViewModel";

export interface TimelineCardProps {
  children?: ReactNode;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  icon?: ReactNode;
  isRunning?: boolean;
  meta?: ReactNode;
  status: string;
  summary?: string;
  title: string;
  tone: TimelineItemTone;
}

export function TimelineCard({
  children,
  collapsible = false,
  defaultExpanded = false,
  icon,
  isRunning = false,
  meta,
  status,
  summary,
  title,
  tone,
}: TimelineCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const heading = (
    <>
      {icon ? <span className="timeline-card-icon">{icon}</span> : null}
      <span className="timeline-card-heading">
        <strong>{title}</strong>
        {summary ? <small>{summary}</small> : null}
      </span>
      {meta ? <span className="timeline-card-meta">{meta}</span> : null}
      <span className="timeline-card-status">{status}</span>
      {collapsible ? <ChevronRight aria-hidden="true" className="timeline-card-chevron" size={15} /> : null}
    </>
  );

  return (
    <article aria-busy={isRunning} aria-label={title} className="timeline-card" data-tone={tone}>
      {collapsible ? (
        <button
          aria-expanded={expanded}
          aria-label={`${expanded ? "收起" : "展开"} ${title}`}
          className="timeline-card-disclosure"
          onClick={() => setExpanded((value) => !value)}
          type="button"
        >
          {heading}
        </button>
      ) : <header className="timeline-card-header">{heading}</header>}
      {(!collapsible || expanded) && children ? <div className="timeline-card-content">{children}</div> : null}
    </article>
  );
}
