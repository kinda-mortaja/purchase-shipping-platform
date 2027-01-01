import { usePreferences } from "../context/usePreferences";

function Pagination({ page, limit, total, onChange }) {
  const { t } = usePreferences();
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="pagination">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        {t("previous")}
      </button>
      <span>{t("pageOf", { page, pages })}</span>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        {t("next")}
      </button>
    </div>
  );
}

export default Pagination;
