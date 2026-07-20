import type { ReleaseNoteSection } from './types';

interface ReleaseNotesProps {
  notes: ReleaseNoteSection[];
  summary?: string;
}

export function ReleaseNotes({ notes, summary }: ReleaseNotesProps) {
  if (!summary && notes.length === 0) {
    return <div className="hcode-update-notes-empty">当前版本未提供更新说明。</div>;
  }

  return (
    <div className="hcode-update-notes" aria-label="版本说明">
      {summary && <p className="hcode-update-notes-summary">{summary}</p>}
      {notes.map((section, sectionIndex) => (
        <section key={`${section.title ?? 'notes'}-${sectionIndex}`}>
          {section.title && <h3>{section.title}</h3>}
          <ul>
            {section.items.map((item, itemIndex) => (
              <li key={`${item}-${itemIndex}`}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

