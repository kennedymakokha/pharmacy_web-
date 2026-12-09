import React from "react";
import Modal from "./Modal";

export default function FormModal({
  title,
  description,
  onClose,
  onSubmit,
  children,
  error,
  isSubmitting = false,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  className = "",
  submitDisabled = false,
}) {
  return (
    <Modal title={title} onClose={onClose}>
      {description && (
        <p className="form-modal-description">{description}</p>
      )}

      <form
        className={`form-modal-form ${className}`.trim()}
        onSubmit={onSubmit}
        aria-busy={isSubmitting}
      >
        {children}

        {error && (
          <div className="form-modal-error" role="alert">
            {error}
          </div>
        )}

        <div className="form-modal-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            {cancelLabel}
          </button>

          <button
            type="submit"
            className="btn primary"
            disabled={isSubmitting || submitDisabled}
          >
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
