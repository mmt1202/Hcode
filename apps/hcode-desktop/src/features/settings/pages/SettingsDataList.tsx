export function SettingsDataList({
  emptyLabel,
  items,
  title,
}: {
  emptyLabel: string;
  items: Array<{ id: string; label: string; meta?: string; status?: string }>;
  title: string;
}) {
  return (
    <section className="settings-field-group">
      <h2>{title}</h2>
      {items.length === 0 ? <p className="integration-note">{emptyLabel}</p> : null}
      <div className="settings-data-list">
        {items.map((item) => (
          <article key={item.id} className="settings-data-row">
            <div>
              <strong>{item.label}</strong>
              {item.meta ? <p>{item.meta}</p> : null}
            </div>
            {item.status ? <span>{item.status}</span> : null}
          </article>
        ))}
      </div>
    </section>
  );
}
