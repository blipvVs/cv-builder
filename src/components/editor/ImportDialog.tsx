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
import { Button } from "@/components/ui/button";
import { saveSnapshot, useResumeStore } from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import { relativeTime } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { parseResumeFile } from "@/utils/resumeParser";
import type { ParseResult } from "@/utils/resumeParser";
import type { ResumeVersion } from "@/types/resume";

type Stage = "idle" | "parsing" | "review" | "error";

function nameFromFile(fileName: string, result: ParseResult) {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return base || `${result.data.personal.fullName || "Imported"} Resume`;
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
  const [stage, setStage] = useState<Stage>("idle");
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [conflict, setConflict] = useState<ResumeVersion | null>(null);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [draftSaveFailed, setDraftSaveFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const handledRef = useRef<File | null>(null);
  const requestRef = useRef(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const importResume = useResumeStore((state) => state.importResume);
  const saveImportDraft = useResumeStore((state) => state.saveImportDraft);
  const createVersion = useResumeStore((state) => state.createVersion);
  const switchVersion = useResumeStore((state) => state.switchVersion);
  const versions = useResumeStore((state) => state.versions);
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
      const targetName = nameFromFile(file.name, parsed);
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
          : { ...currentTheme, pageLimit: 1 as const };
      const id = saveImportDraft(parsed.data, theme, targetName, {
        sourceFileName: file.name,
        sourceType: parsed.source,
      });
      const saved = await saveSnapshot();
      setDraftSaveFailed(!saved);
      setSavedDraftId(id);
    } catch (caught) {
      if (requestId !== requestRef.current) return;
      setError(
        caught instanceof Error
          ? caught.message
          : "That file could not be read.",
      );
      setStage("error");
    }
  };

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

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
    result ? nameFromFile(fileName, result) : "Imported Resume";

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
          ? `Opened “${name}”.`
          : `Opened “${name}”, but the active draft could not be saved — browser storage may be full.`,
        saved ? "success" : "danger",
      );
    });
    setConflict(null);
    close(false);
  };

  const performImport = async (replaceVersionId?: string) => {
    if (!result) return;
    const name = importedName();
    const existing = replaceVersionId
      ? versions.find((version) => version.id === replaceVersionId)
      : null;

    importResume(
      result.data,
      result.source === "json"
        ? result.theme
        : { ...currentTheme, pageLimit: 1 as const },
      replaceVersionId ? undefined : name,
      {
        sourceFileName: fileName,
        sourceType: result.source,
        replaceVersionId,
      },
    );
    const saved = await saveSnapshot();
    toast(
      saved
        ? replaceVersionId
          ? `Replaced “${existing?.name ?? name}” with ${fileName}.`
          : `Imported ${result.stats.sections} sections and saved this draft. You can close the tab and restore it later.`
        : `Imported ${result.stats.sections} sections, but the draft could not be saved — browser storage may be full.`,
      saved ? "success" : "danger",
    );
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
    void performImport();
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        title="Upload an existing CV"
        description="Start from your current PDF, DOCX or JSON. Parsing happens locally in this browser, and the import is saved as a draft you can finish later."
        wide
        footer={
          stage === "review" && result ? (
            <>
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw size={13} aria-hidden="true" />
                Choose another file
              </Button>
              {conflict ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => close(false)}
                  >
                    Discard new import
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void performImport(conflict.id)}
                  >
                    Replace “{conflict.name}”
                  </Button>
                </div>
              ) : (
                <Button variant="primary" size="sm" onClick={confirmImport}>
                  {savedDraftId
                    ? "Open draft & continue"
                    : "Import & save draft"}
                  <ArrowRight size={13} aria-hidden="true" />
                </Button>
              )}
            </>
          ) : stage === "idle" ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  createVersion("blank");
                  toast("Blank resume added.");
                  close(false);
                }}
              >
                <FileText size={13} aria-hidden="true" />
                Start blank
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  createVersion("sample");
                  toast("Sample resume added.");
                  close(false);
                }}
              >
                <Sparkles size={13} aria-hidden="true" />
                Load sample
              </Button>
            </>
          ) : (
            <>
              <span className="text-[11px] text-ink-3">
                Supported: PDF, DOCX, TXT, JSON
              </span>
              <Button variant="ghost" size="sm" onClick={() => close(false)}>
                Cancel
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
          aria-label="Upload a CV file"
          tabIndex={-1}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />

        {stage === "idle" ? (
          <div className="flex flex-col gap-4">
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
                <p className="text-[13px] font-medium text-ink">
                  Drop your existing PDF here
                </p>
                <p className="mt-1 text-[11.5px] text-ink-3">
                  or choose a file — PDF, DOCX, TXT, JSON
                </p>
              </div>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => inputRef.current?.click()}
              >
                Choose PDF
              </button>
            </div>
            {recentImports.length ? (
              <div className="draft-list">
                <div className="draft-list__head">
                  <span className="eyebrow">Recent imports</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
                    Local only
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
                            ? `Continuing “${version.name}”.`
                            : `Restored “${version.name}”.`,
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
                            ? "Open now"
                            : `Edited ${relativeTime(editedAt)}`}
                        </span>
                      </span>
                      <span className="draft-row__action">
                        {active ? "Continue" : "Restore"}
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
              <p>
                Parsing is rule-based: dates, section headings and contact
                details are matched with regex, not generated. Expect to review
                and correct a few fields — your draft is saved automatically as
                soon as parsing finishes.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                className="rounded-lg border border-line bg-surface-2 p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-3"
                onClick={() => {
                  createVersion("sample");
                  toast("Sample resume added.");
                  close(false);
                }}
              >
                <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <Sparkles size={13} aria-hidden="true" />
                  Explore a sample
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-ink-3">
                  A complete two-page example to test templates and export.
                </span>
              </button>
              <button
                type="button"
                className="rounded-lg border border-line bg-surface-2 p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-3"
                onClick={() => {
                  createVersion("blank");
                  toast("Blank resume added.");
                  close(false);
                }}
              >
                <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <FileText size={13} aria-hidden="true" />
                  Start from scratch
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-ink-3">
                  Empty sections with sensible defaults, ready to fill in.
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
                Reading {fileName || "your document"}…
              </p>
              <p className="mt-1 text-[11.5px] text-ink-3">
                Extracting text lines and matching section headings.
              </p>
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
            <p className="text-[11.5px] leading-relaxed text-ink-3">
              If this is a scanned PDF, text extraction will not work — there is
              no OCR in cv-builder. Try the original DOCX export, or start from
              a blank resume.
            </p>
          </div>
        ) : null}

        {stage === "review" && result ? (
          <div className="import-result">
            <div className="stat-row">
              <div className="stat">
                <b>{result.stats.lines}</b>
                <span>Lines read</span>
              </div>
              <div className="stat">
                <b>{result.stats.sections}</b>
                <span>Sections</span>
              </div>
              <div className="stat">
                <b>{result.stats.items}</b>
                <span>Entries</span>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface-2 p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
                Detected
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-ink">
                {result.data.personal.fullName || "Name not detected"}
              </p>
              <p className="text-[11.5px] text-ink-2">
                {result.data.personal.headline || "No headline detected"}
              </p>
              <p className="mt-1 text-[11px] text-ink-3">
                {[
                  result.data.personal.email,
                  result.data.personal.phone,
                  result.data.personal.location,
                ]
                  .filter(Boolean)
                  .join(" · ") || "No contact details detected"}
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
                  <p>
                    The parsed draft is open in this tab but could not be
                    written to local storage — browser storage may be full.
                    Export a JSON backup or free some space.
                  </p>
                </div>
              ) : (
                <div className="notice">
                  <FileText
                    size={14}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>Draft saved locally.</strong> You can close this
                    window now and restore it from{" "}
                    <strong>Recent imports</strong> or{" "}
                    <strong>Drafts &amp; resumes</strong>.
                  </p>
                </div>
              )
            ) : null}

            {conflict ? (
              <div className="notice notice--warn" role="alert">
                <TriangleAlert
                  size={14}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-ink">
                    A draft with this name already exists
                  </p>
                  <p className="mt-1">
                    “{conflict.name}” was last edited{" "}
                    {relativeTime(conflictEditedAt ?? conflict.updatedAt)}.
                    Replacing it overwrites that draft with this upload; other
                    drafts are untouched.
                  </p>
                  <p className="mt-1">
                    Choose <strong>Replace</strong> to overwrite it, or{" "}
                    <strong>Discard new import</strong> to keep the existing
                    draft.
                  </p>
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
                <p>
                  Format recognised. Styling settings from the backup will be
                  restored too.
                </p>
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
                  <p className="font-medium text-ink">
                    Review before exporting
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {result.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-[11.5px] leading-relaxed text-ink-3">
                Dates and groupings can be imperfect in complex layouts. Open
                each section after importing to check titles, dates and bullet
                points.
              </p>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
