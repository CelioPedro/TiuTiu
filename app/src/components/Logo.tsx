import paths from "./logo-paths.json";

/** Logo TIU 26 — o mesmo desenho do topo da landing (gerado por scripts/build-logo.py lá). */
export function Logo({ className = "logo", titulo = "TIU 26" }: { className?: string; titulo?: string }) {
  return (
    <svg className={className} viewBox="0 0 100.59 28" role="img" aria-label={titulo}>
      {paths.map((d) => (
        <path key={d.slice(0, 24)} d={d} fill="currentColor" fillRule="evenodd" />
      ))}
    </svg>
  );
}
