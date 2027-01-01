function StatCard({ label, value, hint, tone = "default" }) {
  return (
    <article className={`kpi-card ${tone}`}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
    </article>
  );
}

export default StatCard;
