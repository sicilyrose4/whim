export function Placeholder({ title, stage, note }: { title: string; stage: number; note: string }) {
  return (
    <div className="rise">
      <header className="masthead">
        <h1 className="masthead-h">{title}</h1>
      </header>
      <section className="stage-note">
        <p className="meta">Stage {stage}</p>
        <p>{note}</p>
      </section>
    </div>
  );
}
