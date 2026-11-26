import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  FileText,
  FileUp,
  RotateCcw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TemplatePickerDialog } from "@/components/editor/TemplatePickerDialog";
import { Button } from "@/components/ui/button";
import { saveSnapshot, useResumeStore } from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import { relativeTime } from "@/lib/utils";
import { canAddVersion, uniqueVersionName, versionCapacity } from "@/lib/versionLimits";
import { toast } from "@/components/ui/toast";
import { parseResumeFile } from "@/utils/resumeParser";
import type { ParseResult } from "@/utils/resumeParser";
import type { ResumeVersion, TemplateId } from "@/types/resume";
import { useT } from "@/i18n";

type Stage = "idle" | "parsing" | "review" | "error";

function nameFromFile(fileName: string, result: ParseResult, fallback: string) {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return base || result.data.personal.fullName || fallback;
}

function findExistingDraft(
  versions: ResumeVersion[],
  fileName: string,
  targetName: string,
) {
  return (
    versions.find((version) => {
      const sameFile = Boolean(
        version.sourceFileName &&
        fileName &&
        version.sourceFileName.toLowerCase() === fileName.toLowerCase(),
      );
      return (
        sameFile || version.name.toLowerCase() === targetName.toLowerCase()
      );
    }) ?? null
  );
}

export function ImportDialog({
  open,
  onOpenChange,
  initialFile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFile?: File | null;
}) {
  const t = useT();
  const [stage, setStage] = useState<Stage>("idle");
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [conflict, setConflict] = useState<ResumeVersion | null>(null);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [draftSaveFailed, setDraftSaveFailed] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const handledRef = useRef<File | null>(null);
  const requestRef = useRef(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const importResume = useResumeStore((state) => state.importResume);
  const saveImportDraft = useResumeStore((state) => state.saveImportDraft);
  const createVersion = useResumeStore((state) => state.createVersion);
  const switchVersion = useResumeStore((state) => state.switchVersion);
  const versions = useResumeStore((state) => state.versions);
  const documentLimit = useResumeStore((state) => state.documentLimit);
  const activeVersionId = useResumeStore((state) => state.activeVersionId);
  const lastSavedAt = useUiStore((state) => state.lastSavedAt);
  const currentTheme = useResumeStore((state) => state.theme);

  const recentImports = useMemo(
    () =>
      versions
        .filter((version) => Boolean(version.sourceFileName))
        .map((version) => ({
          version,
          editedAt:
            version.id === activeVersionId
              ? (lastSavedAt ?? version.updatedAt)
              : version.updatedAt,
        }))
        .sort((a, b) => b.editedAt - a.editedAt)
        .slice(0, 5),
    [activeVersionId, lastSavedAt, versions],
  );
  const conflictEditedAt = conflict
    ? conflict.id === activeVersionId
      ? (lastSavedAt ?? conflict.updatedAt)
      : conflict.updatedAt
    : null;
  // Overwriting is allowed at the cap; only adding is not. These two flags are
  // read from the live list, so the UI updates the moment a draft is deleted
  // in the other dialog.
  const atCap = !canAddVersion(versions.length, documentLimit);
  const nearCap = versionCapacity(versions.length, documentLimit) === "near";
  const remaining = Math.max(0, documentLimit - versions.length);
  const blockedDraft =
    stage === "review" && Boolean(result) && !conflict && !savedDraftId && atCap;

  const reset = () => {
    requestRef.current += 1;
    setStage("idle");
    setResult(null);
    setError("");
    setFileName("");
    setDrag(false);
    setConflict(null);
    setSavedDraftId(null);
    setDraftSaveFailed(false);
    handledRef.current = null;
    if (inputRef.current) inputRef.current.value = "";
  };

  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
      return;
    }
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(reset, 220);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;
    const requestId = (requestRef.current += 1);
    setFileName(file.name);
    setError("");
    setConflict(null);
    setSavedDraftId(null);
    setStage("parsing");
    try {
      const parsed = await parseResumeFile(file);
      if (requestId !== requestRef.current) return;
      const targetName = nameFromFile(file.name, parsed, t("import.importedName"));
      const latestVersions = useResumeStore.getState().versions;
      const existing = findExistingDraft(latestVersions, file.name, targetName);
      setResult(parsed);
      setStage("review");

      if (existing) {
        setConflict(existing);
        setSavedDraftId(null);
        return;
      }

      const theme =
        parsed.source === "json"
          ? parsed.theme
          : { ...currentTheme, pageLimit: 3 as const };
      const id = saveImportDraft(parsed.data, theme, targetName, {
        sourceFileName: file.name,
        sourceType: parsed.source,
      });
      // Null means the 30-draft cap refused it; `blockedDraft` below shows the
      // way out. Do not write a snapshot that would claim a draft was saved.
      if (!id) return;
      // Mark it saved before the (async) write so the review screen does not
      // flash the limit notice while the count is already 30.
      setSavedDraftId(id);
      const saved = await saveSnapshot();
      setDraftSaveFailed(!saved);
    } catch (caught) {
      if (requestId !== requestRef.current) return;
      setError(
        caught instanceof Error
          ? caught.message
          : t("import.errorFallback"),
      );
      setStage("error");
    }
  };

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  // The template picker sits on top of this dialog; closing this one must not
  // leave the picker behind on its own.
  useEffect(() => {
    if (!open) setTemplateOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (!initialFile) {
      reset();
      return;
    }
    if (handledRef.current === initialFile) return;
    handledRef.current = initialFile;
    void handleFile(initialFile);
    // handleFile only touches local state; the ref prevents a duplicate parse in StrictMode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  const importedName = () =>
    result ? nameFromFile(fileName, result, t("import.importedName")) : t("import.importedName");

  /**
   * The name "Keep both" will save under. Computed from the live list, so the
   * button says `… (2)` / `… (3)` before it is pressed — the same helper the
   * store uses for new drafts, never a second suffix implementation.
   */
  const keepBothName = uniqueVersionName(
    importedName(),
    versions.map((version) => version.name),
  );

  const addLocalDraft = (kind: "sample") => {
    if (!createVersion(kind)) {
      toast(t("versions.addBlocked", { limit: documentLimit }), "danger");
      return;
    }
    toast(t("import.sampleAdded"));
    close(false);
  };

  const startBlank = () => {
    if (atCap) {
      toast(t("versions.addBlocked", { limit: documentLimit }), "danger");
      return;
    }
    setTemplateOpen(true);
  };

  const createBlank = (template: TemplateId) => {
    setTemplateOpen(false);
    if (!createVersion("blank", { template })) {
      toast(t("versions.addBlocked", { limit: documentLimit }), "danger");
      return;
    }
    toast(t("import.blankAdded"));
    close(false);
  };

  const findConflict = () => {
    if (!result) return null;
    return findExistingDraft(versions, fileName, importedName());
  };

  const openSavedDraft = () => {
    if (!savedDraftId) return;
    switchVersion(savedDraftId);
    const name = importedName();
    void saveSnapshot().then((saved) => {
      toast(
        saved
          ? t("import.opened", { name })
          : t("import.openedUnsaved", { name }),
        saved ? "success" : "danger",
      );
    });
    setConflict(null);
    close(false);
  };

  const performImport = async ({
    replaceVersionId,
    saveAs,
  }: { replaceVersionId?: string; saveAs?: string } = {}) => {
    if (!result) return;
    // Last line of defence (the button is already disabled): an overwrite is
    // fine, a new draft is not.
    if (!replaceVersionId && !canAddVersion(versions.length)) {
      toast(t("versions.addBlocked", { limit: documentLimit }), "danger");
      return;
    }
    const name = importedName();
    const targetName = replaceVersionId ? undefined : (saveAs ?? name);
    const existing = replaceVersionId
      ? versions.find((version) => version.id === replaceVersionId)
      : null;

    importResume(
      result.data,
      result.source === "json"
        ? result.theme
        : { ...currentTheme, pageLimit: 3 as const },
      targetName,
      {
        sourceFileName: fileName,
        sourceType: result.source,
        replaceVersionId,
      },
    );
    const saved = await saveSnapshot();
    // Only the saved branch may promise 30 days: a failed write leaves the
    // snapshot in memory, and the person would lose it on reload.
    const replacedName = existing?.name ?? name;
    const message = saved
      ? replaceVersionId
        ? t("import.replaced", { name: replacedName, file: fileName })
        : targetName && targetName !== name
          ? t("import.keepBothDone", { name, newName: targetName })
          : t("import.imported", { count: result.stats.sections })
      : replaceVersionId
        ? t("import.replacedUnsaved", { name: replacedName, file: fileName })
        : t("import.importedUnsaved", { count: result.stats.sections });
    toast(message, saved ? "success" : "danger");
    setConflict(null);
    close(false);
  };

  const confirmImport = () => {
    if (!result) return;
    if (savedDraftId) {
      openSavedDraft();
      return;
    }
    const existing = findConflict();
    if (existing) {
      setConflict(existing);
      return;
    }
    if (atCap) return;
    void performImport();
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title={t("import.title")}
        description={t("import.description")}
        wide
        footer={
          stage === "review" && result ? (
            <>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw size={13} aria-hidden="true" />
                {t("import.chooseAnother")}
              </Button>
              {conflict ? (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    variant="primary"
                    size="sm"
                    autoFocus={!atCap}
                    disabled={atCap}
                    aria-describedby={atCap ? "import-keep-both-hint" : undefined}
                    onClick={() => void performImport({ saveAs: keepBothName })}
                  >
                    {t("import.keepBothNamed", { name: keepBothName })}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    autoFocus={atCap}
                    onClick={() => void performImport({ replaceVersionId: conflict.id })}
                  >
                    {t("import.replace", { name: conflict.name })}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => close(false)}
                  >
                    {t("import.discard")}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={confirmImport}
                  disabled={blockedDraft}
                  aria-describedby={blockedDraft ? "import-limit-hint" : undefined}
                >
                  {savedDraftId ? t("import.openDraft") : t("import.importSave")}
                  <ArrowRight size={13} aria-hidden="true" />
                </Button>
              )}
            </>
          ) : stage === "idle" ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={atCap}
                title={atCap ? t("versions.limitBody") : undefined}
                onClick={startBlank}
              >
                <FileText size={13} aria-hidden="true" />
                {t("import.startBlank")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={atCap}
                title={atCap ? t("versions.limitBody") : undefined}
                onClick={() => addLocalDraft("sample")}
              >
                <Sparkles size={13} aria-hidden="true" />
                {t("import.loadSample")}
              </Button>
            </>
          ) : (
            <>
              <span className="text-[11px] text-ink-3">{t("import.supported")}</span>
              <Button variant="ghost" size="sm" onClick={() => close(false)}>
                {t("common.cancel")}
              </Button>
            </>
          )
        }
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md,.json"
          className="sr-only"
          id="cv-file"
          aria-label={t("import.uploadAria")}
          tabIndex={-1}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />

        {stage === "idle" ? (
          <div className="flex flex-col gap-4">
            {atCap ? (
              <div className="notice notice--warn" role="status">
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
                </div>
              </div>
            ) : null}
            {nearCap ? (
              <p className="text-[11.5px] font-medium text-ink-2" role="status">
                {t("versions.nearLimitTitle", {
                  count: versions.length,
                  remaining,
                })}
              </p>
            ) : null}
            <div
              className="dropzone"
              data-drag={drag}
              onDragOver={(event) => {
                event.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDrag(false);
                void handleFile(event.dataTransfer.files?.[0]);
              }}
            >
              <span className="dropzone__icon">
                <FileUp size={19} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13px] font-medium text-ink">{t("import.dropHere")}</p>
                <p className="mt-1 text-[11.5px] text-ink-3">{t("import.orChoose")}</p>
              </div>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => inputRef.current?.click()}
              >
                {t("import.choosePdf")}
              </button>
            </div>
            {recentImports.length ? (
              <div className="draft-list">
                <div className="draft-list__head">
                  <span className="eyebrow">{t("import.recent")}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
                    {t("import.localOnly")}
                  </span>
                </div>
                {recentImports.map(({ version, editedAt }) => {
                  const active = version.id === activeVersionId;
                  return (
                    <button
                      key={version.id}
                      type="button"
                      className="draft-row"
                      data-active={active || undefined}
                      onClick={() => {
                        if (!active) switchVersion(version.id);
                        toast(
                          active
                            ? t("import.continuing", { name: version.name })
                            : t("import.restored", { name: version.name }),
                        );
                        close(false);
                      }}
                    >
                      <span className="draft-row__icon" aria-hidden="true">
                        <FileText size={14} />
                      </span>
                      <span className="draft-row__main">
                        <strong>{version.name}</strong>
                        <span>
                          {version.sourceType ? (
                            <span className="draft-row__badge">
                              {version.sourceType.toUpperCase()}
                            </span>
                          ) : null}
                          {version.sourceFileName ? (
                            <>
                              {version.sourceFileName}
                              <span aria-hidden="true"> · </span>
                            </>
                          ) : null}
                          {active
                            ? t("import.openNow")
                            : t("import.edited", { time: relativeTime(editedAt) })}
                        </span>
                      </span>
                      <span className="draft-row__action">
                        {active ? t("import.continue") : t("import.restore")}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="notice">
              <Sparkles
                size={14}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>{t("import.ruleNotice")}</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={atCap}
                className="rounded-lg border border-line bg-surface-2 p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-line disabled:hover:bg-surface-2"
                onClick={() => addLocalDraft("sample")}
              >
                <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <Sparkles size={13} aria-hidden="true" />
                  {t("import.exploreSample")}
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-ink-3">
                  {t("import.exploreSampleBody")}
                </span>
              </button>
              <button
                type="button"
                disabled={atCap}
                className="rounded-lg border border-line bg-surface-2 p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-line disabled:hover:bg-surface-2"
                onClick={startBlank}
              >
                <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <FileText size={13} aria-hidden="true" />
                  {t("import.startScratch")}
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-ink-3">
                  {t("import.startScratchBody")}
                </span>
              </button>
            </div>
          </div>
        ) : null}

        {stage === "parsing" ? (
          <div className="import-progress" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <div className="text-center">
              <p className="text-[13px] font-medium text-ink">
                {t("import.reading", { name: fileName || t("import.readingFallback") })}
              </p>
              <p className="mt-1 text-[11.5px] text-ink-3">{t("import.extracting")}</p>
            </div>
          </div>
        ) : null}

        {stage === "error" ? (
          <div className="flex flex-col gap-3">
            <div className="notice notice--danger" role="alert">
              <TriangleAlert
                size={14}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>{error}</p>
            </div>
            <p className="text-[11.5px] leading-relaxed text-ink-3">{t("import.errorHint")}</p>
          </div>
        ) : null}

        {stage === "review" && result ? (
          <div className="import-result">
            {nearCap ? (
              <p className="mb-3 text-[11.5px] font-medium text-ink-2" role="status">
                {t("versions.nearLimitTitle", {
                  count: versions.length,
                  remaining,
                })}
              </p>
            ) : null}
            <div className="stat-row">
              <div className="stat">
                <b>{result.stats.lines}</b>
                <span>{t("import.lines")}</span>
              </div>
              <div className="stat">
                <b>{result.stats.sections}</b>
                <span>{t("import.sections")}</span>
              </div>
              <div className="stat">
                <b>{result.stats.items}</b>
                <span>{t("import.entries")}</span>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface-2 p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
                {t("import.detected")}
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-ink">
                {result.data.personal.fullName || t("import.nameNotDetected")}
              </p>
              <p className="text-[11.5px] text-ink-2">
                {result.data.personal.headline || t("import.headlineNotDetected")}
              </p>
              <p className="mt-1 text-[11px] text-ink-3">
                {[
                  result.data.personal.email,
                  result.data.personal.phone,
                  result.data.personal.location,
                ]
                  .filter(Boolean)
                  .join(" · ") || t("import.contactNotDetected")}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {result.data.sections.map((section) => (
                  <span className="chip" key={section.id}>
                    {section.title}
                    <span className="font-mono text-[9px] text-ink-3">
                      {section.items.length || "—"}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {savedDraftId && !conflict ? (
              draftSaveFailed ? (
                <div className="notice notice--danger" role="alert">
                  <TriangleAlert
                    size={14}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{t("import.draftFailed")}</p>
                </div>
              ) : (
                <div className="notice">
                  <FileText
                    size={14}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>{t("import.draftSavedTitle")}</strong> {t("import.draftSavedBody")}
                  </p>
                </div>
              )
            ) : null}

            {blockedDraft ? (
              <div className="notice notice--warn" role="alert">
                <TriangleAlert
                  size={14}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-ink">
                    {t("versions.limitTitle", { limit: documentLimit })}
                  </p>
                  <p className="mt-1" id="import-limit-hint">
                    {t("import.blockedNewImport", { limit: documentLimit })}
                  </p>
                </div>
              </div>
            ) : null}

            {conflict ? (
              <div className="notice notice--warn" role="alert">
                <TriangleAlert
                  size={14}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-ink">{t("import.conflictTitle")}</p>
                  <p className="mt-1">
                    {t("import.conflictBody", {
                      name: conflict.name,
                      time: relativeTime(conflictEditedAt ?? conflict.updatedAt),
                    })}
                  </p>
                  <p className="mt-1">
                    {atCap
                      ? t("import.conflictChoiceAtCap")
                      : t("import.conflictChoice")}
                  </p>
                  {atCap ? (
                    <p className="mt-1" id="import-keep-both-hint">
                      {t("import.keepBothBlocked", { name: conflict.name })}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {result.source === "json" ? (
              <div className="notice">
                <FileText
                  size={14}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <p>{t("import.jsonRestored")}</p>
              </div>
            ) : null}

            {result.warnings.length ? (
              <div className="notice notice--warn">
                <TriangleAlert
                  size={14}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-ink">{t("import.reviewWarnings")}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {result.warnings.map((warning) => (
                      <li key={warning}>{t(warning)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-[11.5px] leading-relaxed text-ink-3">
                {t("import.reviewNote")}
              </p>
            )}
          </div>
        ) : null}
      </DialogContent>

      <TemplatePickerDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        onPick={createBlank}
      />
    </Dialog>
  );
}
