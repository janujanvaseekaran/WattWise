const TAG = {
  info: 'System',
  success: 'Confirmed',
  echo: 'Echo',
  warn: 'Caution',
  alert: 'Alert',
};

/** Contextual tutorial line, driven by real gameplay events. */
export function TutorialToast({ toast }) {
  if (!toast) return <div className="toast-wrap" />;
  return (
    <div className="toast-wrap">
      <div className={`toast toast--${toast.tone}`} key={toast.text}>
        <span className="toast__tag">{TAG[toast.tone] || 'System'}</span>
        <span>{toast.text}</span>
      </div>
    </div>
  );
}

export default TutorialToast;
