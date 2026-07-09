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
        {fields.map((field) => {
          const value = values[field];
          const hasValue = value !== undefined && value !== "";
          return (
            <div className="settings-field-row" key={field}>
              <span>{field}</span>
              <strong>{hasValue ? value : "未返回"}</strong>
              <em className="settings-row-action">
                {hasValue ? "已读取" : "未读取"}
              </em>
            </div>
          );
        })}
      </div>
    </section>
  );
}
