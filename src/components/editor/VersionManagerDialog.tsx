import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FilePlus2,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TemplatePickerDialog } from "@/components/editor/TemplatePickerDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { saveSnapshot, useResumeStore } from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import { relativeTime } from "@/lib/utils";
import { isSnapshotFresh } from "@/lib/versionSnapshots";
import { storageEstimate } from "@/lib/storage";
import { formatStorageUsage } from "@/lib/formatBytes";
import {
  GUEST_DOCUMENT_LIMIT,
  canAddVersion,
  versionCapacity,
} from "@/lib/versionLimits";
import { toast } from "@/components/ui/toast";
import { exportActiveResumeJson } from "@/lib/backup";
import type { ImportSource, ResumeVersion, TemplateId } from "@/types/resume";
import { useT } from "@/i18n";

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
  const t = useT();
  const versions = useResumeStore((state) => state.versions);
  const documentLimit = useResumeStore((state) => state.documentLimit);
  const activeVersionId = useResumeStore((state) => state.activeVersionId);
  const data = useResumeStore((state) => state.data);
  const switchVersion = useResumeStore((state) => state.switchVersion);
  const duplicateVersion = useResumeStore((state) => state.duplicateVersion);
  const renameVersion = useResumeStore((state) => state.renameVersion);
  const deleteVersion = useResumeStore((state) => state.deleteVersion);
  const createVersion = useResumeStore((state) => state.createVersion);
  const restoreSnapshot = useResumeStore((state) => state.restoreSnapshot);
  const lastSavedAt = useUiStore((state) => state.lastSavedAt);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [templateOpen, setTemplateOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [restoreId, setRestoreId] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<{
    used: string;
    quota: string;
  } | null>(null);

  // The template picker sits on top of this dialog. Closing this one (Escape,
  // the overlay, the top bar) must not leave the picker open on its own.
  useEffect(() => {
    if (!open) setTemplateOpen(false);
  }, [open]);

  // Measured on open and whenever the draft count changes (add, delete,
  // import). No polling: `navigator.storage.estimate()` is coarse anyway, and
  // a number that moves while the dialog sits idle would only distract.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void storageEstimate().then((estimate) => {
      if (!cancelled) setStorageUsage(formatStorageUsage(estimate));
    });
    return () => {
      cancelled = true;
    };
  }, [open, versions.length]);

  const capacity = versionCapacity(versions.length, documentLimit);
  const addBlocked = !canAddVersion(versions.length, documentLimit);
  const remaining = Math.max(0, documentLimit - versions.length);
  const limitMessage = () =>
    documentLimit === GUEST_DOCUMENT_LIMIT
      ? t("versions.signInForMore")
      : t("versions.addBlocked", { limit: documentLimit });

  const sourceLabel = (version: ResumeVersion) => {
    if (version.origin === "blank") return t("versions.sourceBlank");
    if (version.origin === "sample") return t("versions.sourceSample");
    if (version.origin === "duplicate") return t("versions.sourceDuplicate");
    if (version.sourceType && version.sourceType !== "manual") {
      return SOURCE_LABELS[version.sourceType];
    }
    return t("versions.sourceCreated");
  };

  const addLocalDraft = (kind: "sample") => {
    if (!createVersion(kind)) {
      toast(limitMessage(), "danger");
      return;
    }
    toast(t("import.sampleAdded"));
  };

  const startBlank = () => {
    if (addBlocked) {
      toast(limitMessage(), "danger");
      return;
    }
    setTemplateOpen(true);
  };

  const createBlank = (template: TemplateId) => {
    setTemplateOpen(false);
    if (!createVersion("blank", { template })) {
      toast(limitMessage(), "danger");
      return;
    }
    toast(t("import.blankAdded"));
  };

  // Freshness is evaluated on every render, so a copy that passed 30 days
  // while this tab stayed open stops being offered (the store refuses it too).
  const now = Date.now();
  const previousOf = (version: (typeof versions)[number]) =>
    isSnapshotFresh(version.previous, now) ? version.previous : null;
  const restoreTarget = versions.find((version) => version.id === restoreId) ?? null;
  const restorePrevious = restoreTarget ? previousOf(restoreTarget) : null;
  const restoreDate = restorePrevious ? relativeTime(restorePrevious.savedAt) : "";
  const hasPrevious = versions.some((version) => previousOf(version) !== null);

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

  const confirmRestore = async () => {
    const previous = restoreTarget ? previousOf(restoreTarget) : null;
    if (!restoreTarget || !previous) {
      setRestoreId(null);
      toast(t("versions.previousExpired"), "danger");
      return;
    }
    const date = previous.savedAt;
    const targetId = restoreTarget.id;
    const wasActive = targetId === activeVersionId;
    const result = restoreSnapshot(targetId);
    setRestoreId(null);
    if (result !== "ok") {
      toast(t("versions.previousExpired"), "danger");
      return;
    }
    // Restoring a draft that was not on screen must show the restored content,
    // otherwise the page would keep looking unchanged.
    if (!wasActive) switchVersion(targetId);
    const saved = await saveSnapshot();
    // A failed write leaves the restore in memory only, so it must not claim
    // the copy is safe — same split as import.replaced vs replacedUnsaved.
    toast(
      saved
        ? t("versions.previousRestored", { date: relativeTime(date) })
        : t("versions.previousRestoredUnsaved", { date: relativeTime(date) }),
      saved ? "success" : "danger",
    );
    onOpenChange(false);
  };

  const downloadBackup = () => {
    try {
      const filename = exportActiveResumeJson();
      toast(t("storage.downloaded", { file: filename }));
    } catch {
      toast(t("storage.failed"), "danger");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t("versions.title")}
        description={t("versions.description")}
        wide
        footer={
          <>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void saveSnapshot().then((ok) => {
                    toast(ok ? t("app.saved") : t("app.saveFailed"), ok ? "success" : "danger");
                  });
                }}
              >
                <Save size={13} aria-hidden="true" />
                {t("versions.saveDraft")}
              </Button>
              <Button variant="ghost" size="sm" onClick={onOpenImport}>
                {t("versions.uploadFile")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-testid="backup-download"
                onClick={downloadBackup}
              >
                <Download size={13} aria-hidden="true" />
                {t("storage.export")}
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                title={addBlocked ? limitMessage() : undefined}
                onClick={() => addLocalDraft("sample")}
              >
                <Sparkles size={13} aria-hidden="true" />
                {t("versions.sample")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                title={addBlocked ? limitMessage() : undefined}
                onClick={startBlank}
              >
                <FilePlus2 size={13} aria-hidden="true" />
                {t("versions.newBlank")}
              </Button>
            </div>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[11.5px] font-medium text-ink-2">
            {versions.length > documentLimit
              ? t("versions.countOver", {
                  count: versions.length,
                  limit: documentLimit,
                })
              : t("versions.count", {
                  count: versions.length,
                  limit: documentLimit,
                })}
          </p>
          {storageUsage ? (
            <p className="text-[11px] text-ink-3">
              {t("versions.spaceUsed", storageUsage)}
            </p>
          ) : null}
        </div>

        {capacity === "near" ? (
          <div className="notice notice--warn mb-3" role="status">
            <TriangleAlert
              size={14}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink">
                {t("versions.nearLimitTitle", {
                  count: versions.length,
                  remaining,
                })}
              </p>
              <p className="mt-1">
                {t("versions.nearLimitBody", { limit: documentLimit })}
              </p>
            </div>
          </div>
        ) : capacity === "full" ? (
          <div className="notice notice--warn mb-3" role="status">
            <TriangleAlert
              size={14}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink">
                {t("versions.limitTitle", { limit: documentLimit })}
              </p>
              <p className="mt-1">{t("versions.limitBody")}</p>
              <p className="mt-1 font-medium" data-testid="draft-limit-hint">
                {limitMessage()}
              </p>
            </div>
          </div>
        ) : null}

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
                      aria-label={t("versions.versionName")}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") commitRename();
                        if (event.key === "Escape") setEditingId(null);
                      }}
                    />
                    <button
                      className="icon-btn"
                      aria-label={t("versions.saveName")}
                      onClick={commitRename}
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label={t("versions.cancelRename")}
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
                      active
                        ? t("versions.currentlyOpen")
                        : t("versions.restoreNamed", { name: version.name })
                    }
                    onClick={() => {
                      if (active) return;
                      switchVersion(version.id);
                      toast(t("versions.restored", { name: version.name }));
                      onOpenChange(false);
                    }}
                    aria-current={active ? "true" : undefined}
                  >
                    <span className="version-row__name">
                      {version.name}
                      <span className="version-source">
                        {sourceLabel(version)}
                      </span>
                    </span>
                    <span className="version-row__meta">
                      {active
                        ? lastSavedAt
                          ? t("versions.savedAgo", { time: relativeTime(lastSavedAt) })
                          : t("versions.openNow")
                        : t("versions.lastEdited", { time: relativeTime(version.updatedAt) })}
                      <span aria-hidden="true">·</span>
                      {t("versions.sectionCount", { count: versionData.sections.length })}
                      <span aria-hidden="true">·</span>
                      {t("versions.entryCount", { count: itemCount })}
                      {version.sourceFileName ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="version-row__file">
                            {version.sourceFileName}
                          </span>
                        </>
                      ) : null}
                      {previousOf(version) ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="version-row__previous">
                            {t("versions.previousLabel", {
                              date: relativeTime(previousOf(version)!.savedAt),
                            })}
                          </span>
                        </>
                      ) : null}
                    </span>
                  </button>
                )}

                {confirmId === version.id ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-[10.5px] text-ink-3">{t("versions.deleteQ")}</span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteVersion(version.id);
                        setConfirmId(null);
                        toast(t("versions.deleted"), "info");
                      }}
                    >
                      {t("common.delete")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmId(null)}
                    >
                      {t("common.cancel")}
                    </Button>
                  </div>
                ) : (
                  <div className="version-row__actions">
                    {!active ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          switchVersion(version.id);
                          toast(t("versions.restored", { name: version.name }));
                          onOpenChange(false);
                        }}
                      >
                        {t("versions.openNow")}
                      </Button>
                    ) : null}
                    {previousOf(version) ? (
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        aria-label={t("versions.restorePreviousNamed", {
                          name: version.name,
                        })}
                        title={t("versions.previousLabel", {
                          date: relativeTime(previousOf(version)!.savedAt),
                        })}
                        onClick={() => setRestoreId(version.id)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={t("versions.renameNamed", { name: version.name })}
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
                      aria-label={t("versions.duplicateNamed", { name: version.name })}
                      title={addBlocked ? limitMessage() : undefined}
                      onClick={() => {
                        if (!duplicateVersion(version.id)) {
                          toast(
                            limitMessage(),
                            "danger",
                          );
                          return;
                        }
                        toast(t("versions.duplicated"));
                        onOpenChange(false);
                      }}
                    >
                      <Copy size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm hover:!text-danger"
                      aria-label={t("versions.deleteNamed", { name: version.name })}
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

        <p className="mt-4 text-[11px] leading-relaxed text-ink-3">{t("versions.footer")}</p>
        {hasPrevious ? (
          <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
            {t("versions.previousNote")}
          </p>
        ) : null}
      </DialogContent>

      <Dialog
        open={Boolean(restorePrevious)}
        onOpenChange={(next) => {
          if (!next) setRestoreId(null);
        }}
      >
        <DialogContent
          title={t("versions.restorePrevious")}
          description={t("versions.restorePreviousConfirm", { date: restoreDate })}
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={() => setRestoreId(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void confirmRestore()}
              >
                {t("versions.restorePrevious")}
              </Button>
            </>
          }
        >
          <p className="text-[11.5px] leading-relaxed text-ink-3">
            {t("versions.previousNote")}
          </p>
        </DialogContent>
      </Dialog>

      <TemplatePickerDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        onPick={createBlank}
      />
    </Dialog>
  );
}
