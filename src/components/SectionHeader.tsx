export default function SectionHeader({ title, command }: { title: string; command: string }) {
  return (
    <div className="section-header">
      <h2 className="section-title">{title}</h2>
      <p className="section-command">{command}</p>
    </div>
  );
}
