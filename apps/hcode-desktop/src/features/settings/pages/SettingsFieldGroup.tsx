export function SettingsFieldGroup({
  fields,
  title,
  values = {},
}: {
  fields: string[];
  title: string;
  values?: Record<string, string>;
}) {
  return (
    <section className="settings-field-group">
      <h2>{title}</h2>
      <div className="settings-field-list">
        {fields.map((field) => (
          <div className="settings-field-row" key={field}>
            <span>{field}</span>
            <strong>{values[field] ?? "等待 app-server API"}</strong>
            <em className="settings-row-action">
              {values[field] ? "已读取" : "待接入"}
            </em>
          </div>
        ))}
      </div>
    </section>
  );
}
