import { usePreferences } from "../context/usePreferences";

const STATUS_COLORS = {
  pending: "#94a3b8",
  under_review: "#60a5fa",
  approved: "#f59e0b",
  purchasing: "#a855f7",
  purchased: "#22c55e",
  cancelled: "#ef4444",
  preparing: "#38bdf8",
  shipped: "#0ea5e9",
  in_transit: "#f59e0b",
  customs: "#a855f7",
  delivered: "#22c55e",
  delayed: "#fb923c",
  unpaid: "#ef4444",
  partially_paid: "#f59e0b",
  paid: "#22c55e",
};

function getColor(status) {
  return STATUS_COLORS[status] ?? "#8b5cf6";
}

function StatusChart({
  title,
  items = [],
  variant = "bar",
  currency,
  emptyText = "No records yet.",
}) {
  const { t, tStatus, formatConvertedMoney } = usePreferences();
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const maxCount = Math.max(1, ...items.map((item) => item.count));

  if (variant === "donut") {
    const size = 160;
    const strokeWidth = 24;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    const segments = items
      .filter((item) => item.count > 0)
      .reduce((acc, item) => {
        const previousLength =
          acc.length > 0
            ? acc[acc.length - 1].offset + acc[acc.length - 1].length
            : 0;
        const length = (item.count / total) * circumference;

        acc.push({
          ...item,
          length,
          offset: previousLength,
          color: getColor(item.status),
        });
        return acc;
      }, []);

    return (
      <section className="chart-card">
        <h2>{title}</h2>
        <div className="donut-layout">
          <svg
            className="donut-svg"
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`${title}: ${total}`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border)"
              strokeWidth={strokeWidth}
            />
            {segments.map((segment) => (
              <circle
                key={segment.status}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                strokeDashoffset={-segment.offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            ))}
            <text
              x="50%"
              y="47%"
              textAnchor="middle"
              className="donut-total"
            >
              {total}
            </text>
            <text
              x="50%"
              y="62%"
              textAnchor="middle"
              className="donut-caption"
            >
              {t("total")}
            </text>
          </svg>

          <ul className="chart-legend">
            {items.map((item) => {
              const pct =
                total > 0 ? Math.round((item.count / total) * 100) : 0;

              return (
                <li key={item.status}>
                  <span
                    className="legend-dot"
                    style={{ backgroundColor: getColor(item.status) }}
                  />
                  <span className="legend-label">{tStatus(item.status)}</span>
                  <span className="legend-value">
                    {item.count} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        {total === 0 && <p className="chart-empty">{emptyText}</p>}
      </section>
    );
  }

  return (
    <section className="chart-card">
      <h2>{title}</h2>
      {total === 0 ? (
        <p className="chart-empty">{emptyText}</p>
      ) : (
        <ul className="bar-list">
          {items.map((item) => {
            const widthPct = Math.round((item.count / maxCount) * 100);
            const sharePct = Math.round((item.count / total) * 100);

            return (
              <li key={item.status} className="bar-item">
                <div className="bar-header">
                  <span className="bar-label">{tStatus(item.status)}</span>
                  <span className="bar-meta">
                    {item.count} ({sharePct}%)
                    {item.amount !== undefined && currency
                      ? ` · ${formatConvertedMoney(item.amount, currency)}`
                      : ""}
                  </span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: getColor(item.status),
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default StatusChart;
