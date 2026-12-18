import { site } from "@/lib/site";

export function PreviewBanner() {
  if (!site.previewMode) return null;
  return (
    <div className="bg-demo-bg px-4 py-2 text-center text-sm text-demo-fg" role="note">
      <strong>Preview build.</strong> Tuition requests and tutor document review are not open yet. Profiles marked “Demo profile” are samples.
    </div>
  );
}
