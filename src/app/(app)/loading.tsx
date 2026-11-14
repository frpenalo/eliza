export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Cargando">
      <div className="h-36 rounded-2xl bg-card" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-24 rounded-2xl bg-card" />
        <div className="h-24 rounded-2xl bg-card" />
      </div>
      <div className="h-48 rounded-2xl bg-card" />
    </div>
  );
}
