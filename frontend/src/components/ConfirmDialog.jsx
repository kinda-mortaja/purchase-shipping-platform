import { useEffect, useRef } from "react";
import { usePreferences } from "../context/usePreferences";

function ConfirmDialog({ title, message, onConfirm, onCancel }) {
  const { t } = usePreferences();
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="dialog-title" onClose={onCancel}>
      <h2 id="dialog-title">{title}</h2>
      <p>{message}</p>
      <div className="actions">
        <button type="button" onClick={onCancel}>
          {t("cancel")}
        </button>
        <button type="button" className="primary" onClick={onConfirm}>
          {t("confirm")}
        </button>
      </div>
    </dialog>
  );
}

export default ConfirmDialog;
