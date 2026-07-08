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
          <label key={field}>
            <span>{field}</span>
            <input value={values[field] ?? "未从 app-server 返回"} readOnly />
          </label>
        ))}
      </div>
    </section>
  );
}
