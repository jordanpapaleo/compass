// The app-level error notice for the right panel's tools and Settings › Models.
// It floats above every modal (Settings is z-50), so an error reported while a
// dialog covers the app is still seen.
import { usePanelErrors } from "../store/errors";

export function PanelErrorBanner() {
  const error = usePanelErrors((s) => s.message);
  const dismiss = usePanelErrors((s) => s.dismiss);
  if (!error) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-xl items-start gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2 text-xs text-error shadow-lg"
      >
        <p className="min-w-0 flex-1">{error}</p>
        <button type="button" className="btn btn-ghost btn-xs" onClick={dismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
