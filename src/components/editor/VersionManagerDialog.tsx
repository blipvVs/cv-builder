import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FilePlus2,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { saveSnapshot, useResumeStore } from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import { downloadFile, relativeTime, safeFilename } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import type { ImportSource } from "@/types/resume";

const SOURCE_LABELS: Record<ImportSource, string> = {
  pdf: "PDF",
  docx: "DOCX",
  json: "JSON",
  text: "TXT",
  manual: "Manual",
};

export function VersionManagerDialog({
  open,
  onOpenChange,
  onOpenImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenImport: () => void;
}) {
  const versions = useResumeStore((state) => state.versions);
  const activeVersionId = useResumeStore((state) => state.activeVersionId);
  const data = useResumeStore((state) => state.data);
  const theme = useResumeStore((state) => state.theme);
  const switchVersion = useResumeStore((state) => state.switchVersion);
  const duplicateVersion = useResumeStore((state) => state.duplicateVersion);
  const renameVersion = useResumeStore((state) => state.renameVersion);
  const deleteVersion = useResumeStore((state) => state.deleteVersion);
  const createVersion = useResumeStore((state) => state.createVersion);
  const lastSavedAt = useUiStore((state) => state.lastSavedAt);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const editedAt = (version: (typeof versions)[number]) =>
    version.id === activeVersionId
      ? (lastSavedAt ?? version.updatedAt)
      : version.updatedAt;
  const orderedVersions = [...versions].sort(
    (a, b) => editedAt(b) - editedAt(a),
  );

  const commitRename = () => {
    if (editingId) renameVersion(editingId, draft);
    setEditingId(null);
  };

  const exportJson = () => {
    const payload = {
      app: "cv-builder",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      personal: data.personal,
      sections: data.sections,
      theme,
    };
    const name =
      versions.find((version) => version.id === activeVersionId)?.name ??
      "resume";
    downloadFile(
      `${safeFilename(data.personal.fullName).replace(/_Resume_.*$/, "")}_${name.replace(/\s+/g, "-").toLowerCase()}.json`,
      JSON.stringify(payload, null, 2),
    );
    toast("JSON backup downloaded.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Drafts & resumes"
        description="Restore a draft from your last upload, or switch between tailored resumes. Every draft is stored in this browser only."
        wide
        footer={
          <>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const ok = saveSnapshot();
                  toast(
                    ok
                      ? "Draft saved locally."
                      : "Draft could not be saved — browser storage may be full.",
                    ok ? "success" : "danger",
                  );
                }}
              >
                <Save size={13} aria-hidden="true" />
                Save draft
              </Button>
              <Button variant="secondary" size="sm" onClick={exportJson}>
                <Download size={13} aria-hidden="true" />
                Export JSON
              </Button>
              <Button variant="ghost" size="sm" onClick={onOpenImport}>
                Upload file
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  createVersion("sample");
                  toast("Sample resume added.");
                }}
              >
                <Sparkles size={13} aria-hidden="true" />
                Sample
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  createVersion("blank");
                  toast("Blank resume added.");
                }}
              >
                <FilePlus2 size={13} aria-hidden="true" />
                New blank
              </Button>
            </div>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          {orderedVersions.map((version) => {
            const active = version.id === activeVersionId;
            const versionData = active ? data : version.data;
            const itemCount = versionData.sections.reduce(
              (total, section) => total + section.items.length,
              0,
            );
            return (
              <div
                className="version-row"
                key={version.id}
                data-active={active}
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-md ${
                    active
                      ? "bg-brand text-on-brand"
                      : "bg-surface-3 text-ink-3"
                  }`}
                  aria-hidden="true"
                >
                  {active ? <Check size={13} /> : <FilePlus2 size={12} />}
                </span>

                {editingId === version.id ? (
                  <div className="flex flex-1 items-center gap-1.5">
                    <Input
                      value={draft}
                      autoFocus
                      aria-label="Version name"
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") commitRename();
                        if (event.key === "Escape") setEditingId(null);
                      }}
                    />
                    <button
                      className="icon-btn"
                      aria-label="Save name"
                      onClick={commitRename}
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="version-row__main"
                    title={
                      active ? "Currently open" : `Restore ${version.name}`
                    }
                    onClick={() => {
                      if (active) return;
                      switchVersion(version.id);
                      toast(`Restored “${version.name}”.`);
                      onOpenChange(false);
                    }}
                    aria-current={active ? "true" : undefined}
                  >
                    <span className="version-row__name">
                      {version.name}
                      {version.sourceType ? (
                        <span className="version-source">
                          {SOURCE_LABELS[version.sourceType]}
                        </span>
                      ) : null}
                    </span>
                    <span className="version-row__meta">
                      {active
                        ? lastSavedAt
                          ? `Draft saved ${relativeTime(lastSavedAt)}`
                          : "Open now"
                        : `Last edited ${relativeTime(version.updatedAt)}`}
                      <span aria-hidden="true">·</span>
                      {versionData.sections.length} sections
                      <span aria-hidden="true">·</span>
                      {itemCount} entries
                      {version.sourceFileName ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="version-row__file">
                            {version.sourceFileName}
                          </span>
                        </>
                      ) : null}
                    </span>
                  </button>
                )}

                {confirmId === version.id ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-[10.5px] text-ink-3">Delete?</span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteVersion(version.id);
                        setConfirmId(null);
                        toast("Version deleted.", "info");
                      }}
                    >
                      Delete
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="version-row__actions">
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={`Rename ${version.name}`}
                      onClick={() => {
                        setEditingId(version.id);
                        setDraft(version.name);
                      }}
                    >
                      <Pencil size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={`Duplicate ${version.name}`}
                      onClick={() => {
                        duplicateVersion(version.id);
                        toast("Version duplicated.");
                      }}
                    >
                      <Copy size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm hover:!text-danger"
                      aria-label={`Delete ${version.name}`}
                      disabled={versions.length <= 1}
                      onClick={() => setConfirmId(version.id)}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-ink-3">
          Undo history is per version and resets when you switch. Export a JSON
          backup before clearing site data — cv-builder does not sync to a
          server.
        </p>
      </DialogContent>
    </Dialog>
  );
}
