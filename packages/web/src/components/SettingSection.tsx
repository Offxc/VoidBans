export function SettingSection({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="vb-setting">
      <h2 className="vb-setting-title">{title}</h2>
      <p className="vb-setting-desc">{desc}</p>
      {children}
    </section>
  );
}
