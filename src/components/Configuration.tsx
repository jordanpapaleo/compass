// The Configuration view: provider keys, custom providers, and the
// Personalization sliders with their live routing preview.
import { useState } from "react";
import { PersonalizationSection } from "./Personalization";
import { ProvidersSection } from "./Providers";
import { ViewSection } from "./ViewSection";

export function ConfigurationView({ online }: { online: boolean }) {
  // Bumped when providers change, so the Personalization preview re-runs.
  const [previewKey, setPreviewKey] = useState(0);
  return (
    <div className="flex flex-col gap-6">
      <ViewSection title="Providers & keys" icon="uil:key-skeleton">
        {/* Remount when the gateway comes or goes, so the list refetches. */}
        <ProvidersSection
          key={online ? "online" : "offline"}
          onChange={() => setPreviewKey((k) => k + 1)}
        />
      </ViewSection>

      <ViewSection
        title="Personalization"
        icon="uil:sliders-v-alt"
        className="border-t border-[var(--color-border)] pt-5"
      >
        {online ? (
          <PersonalizationSection refreshKey={previewKey} />
        ) : (
          <p className="text-sm text-[var(--color-text-muted)]">Gateway inactive.</p>
        )}
      </ViewSection>
    </div>
  );
}
