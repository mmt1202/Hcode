export function SettingsDataList({
  emptyLabel,
  items,
  title,
}: {
  emptyLabel: string;
  items: Array<{
    id: string;
    label: string;
    meta?: string;
    status?: string;
    details?: string[];
    badges?: string[];
  }>;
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
              {item.details?.length ? (
                <dl className="settings-data-details">
                  {item.details.map((detail, index) => (
                    <div key={`${detail}-${index}`}>
                      <dt>{detail.split(":")[0]}</dt>
                      <dd>{detail.includes(":") ? detail.slice(detail.indexOf(":") + 1).trim() : detail}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {item.badges?.length ? (
                <div className="settings-chip-row">
                  {item.badges.map((badge) => (
                    <span key={badge}>{badge}</span>
                  ))}
                </div>
              ) : null}
            </div>
            {item.status ? <span>{item.status}</span> : null}
          </article>
        ))}
      </div>
    </section>
  );
}
