import { useEffect, useState } from "react";
import { useStore } from "zustand";
import {
  ChevronDown,
  Download,
  FileText,
  FileUp,
  HardDrive,
  Moon,
  MoreHorizontal,
  Pencil,
  Printer,
  Redo2,
  Save,
  SlidersHorizontal,
  Sun,
  Undo2,
  UserRound,
} from "lucide-react";
import {
  saveSnapshot,
  useResumeStore,
  redo,
  undo,
} from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import { Button } from "@/components/ui/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { relativeTime } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { triggerPdfDownload, triggerVectorPdf } from "@/components/preview/PreviewPane";
import { useOptionalSession } from "@/hooks/useOptionalSession";

function SaveState() {
  const lastSavedAt = useUiStore((state) => state.lastSavedAt);
  const saveState = useUiStore((state) => state.saveState);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(
      () => setTick((tick) => tick + 1),
      30000,
    );
    return () => window.clearInterval(interval);
  }, []);

  const label =
    saveState === "saving"
      ? "Saving draft…"
      : saveState === "dirty"
        ? "Unsaved changes"
        : saveState === "error"
          ? "Could not save"
          : lastSavedAt
            ? `Draft saved ${relativeTime(lastSavedAt)}`
            : "Saved locally";

  const saveNow = () => {
    void saveSnapshot().then((ok) => {
      toast(
        ok
          ? "Draft saved locally."
          : "Draft could not be saved — browser storage may be full.",
        ok ? "success" : "danger",
      );
    });
  };

  return (
    <>
      <button
        type="button"
        className="save-state hide-md"
        data-state={saveState}
        aria-live="polite"
        title="Save draft now (⌘S)"
        onClick={saveNow}
      >
        <span className="save-dot" data-state={saveState} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {/* The badge above is hidden below 1024px, which used to hide a failed
          save on a phone too. Only the failure is repeated here, so the happy
          path stays uncluttered while nobody loses a draft silently. */}
      {saveState === "error" ? (
        <button
          type="button"
          className="save-state save-state--mobile"
          data-state="error"
          aria-live="polite"
          aria-label="Could not save — browser storage may be full. Tap to retry."
          title="Could not save — browser storage may be full. Tap to retry."
          onClick={saveNow}
        >
          <span className="save-dot" data-state="error" aria-hidden="true" />
          <span>Not saved</span>
        </button>
      ) : null}
    </>
  );
}

export function TopBar({
  onOpenVersions,
  onOpenImport,
}: {
  onOpenVersions: () => void;
  onOpenImport: () => void;
}) {
  const versionName =
    useResumeStore(
      (state) =>
        state.versions.find((version) => version.id === state.activeVersionId)
          ?.name,
    ) ?? "Untitled";
  const canUndo = useStore(
    useResumeStore.temporal,
    (state) => state.pastStates.length > 0,
  );
  const canRedo = useStore(
    useResumeStore.temporal,
    (state) => state.futureStates.length > 0,
  );
  const theme = useUiStore((state) => state.theme);
  const pageSize = useResumeStore((state) => state.theme.pageSize);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const designOpen = useUiStore((state) => state.designOpen);
  const setDesignOpen = useUiStore((state) => state.setDesignOpen);
  const mobileView = useUiStore((state) => state.mobileView);
  const setMobileView = useUiStore((state) => state.setMobileView);
  const { session } = useOptionalSession();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <header className="topbar">
      <div className="flex items-center gap-2.5">
        <a href="/" className="flex items-center gap-2.5" title="Back to cv-builder home">
          <span className="brand-mark" aria-hidden="true">
            <FileText size={17} strokeWidth={2} />
          </span>
          <div className="brand-text">
            <div className="brand-word">cv-builder</div>
            <div className="brand-sub">CV Studio</div>
          </div>
        </a>
      </div>

      <span
        className="mx-1 hidden h-6 w-px bg-line sm:block"
        aria-hidden="true"
      />

      <button
        type="button"
        className="version-btn"
        onClick={onOpenVersions}
        aria-haspopup="dialog"
        title={`Manage drafts & resumes — ${versionName}`}
      >
        <span className="version-name">{versionName}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>

      <div className="ml-auto flex items-center gap-1">
        <span
          className="chip hide-md"
          title="Your document is stored in this browser's IndexedDB. It is only uploaded if you turn on encrypted backup."
        >
          <HardDrive size={11} aria-hidden="true" />
          Local only
        </span>
        <SaveState />
        <button
          type="button"
          className="icon-btn hide-sm"
          aria-label="Save draft now"
          title="Save draft (⌘S)"
          onClick={() => {
            void saveSnapshot().then((ok) => {
              toast(
                ok
                  ? "Draft saved locally."
                  : "Draft could not be saved — browser storage may be full.",
                ok ? "success" : "danger",
              );
            });
          }}
        >
          <Save size={15} aria-hidden="true" />
        </button>

        <div className="hidden items-center gap-0.5 md:flex">
          <button
            type="button"
            className="icon-btn"
            aria-label="Undo"
            title="Undo (⌘Z)"
            disabled={!canUndo}
            onClick={undo}
          >
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Redo"
            title="Redo (⇧⌘Z)"
            disabled={!canRedo}
            onClick={redo}
          >
            <Redo2 size={15} aria-hidden="true" />
          </button>
        </div>

        <span
          className="mx-1 hidden h-6 w-px bg-line md:block"
          aria-hidden="true"
        />

        <div
          className="mobile-switch seg !h-8 !py-0.5"
          role="group"
          aria-label="Editor view"
        >
          <button
            type="button"
            className="seg__btn !h-6 gap-1 !text-[10.5px]"
            data-active={mobileView === "edit"}
            aria-pressed={mobileView === "edit"}
            aria-label="Edit"
            onClick={() => setMobileView("edit")}
          >
            <Pencil size={11} aria-hidden="true" />
            <span className="switch-label">Edit</span>
          </button>
          <button
            type="button"
            className="seg__btn !h-6 gap-1 !text-[10.5px]"
            data-active={mobileView === "preview"}
            aria-pressed={mobileView === "preview"}
            aria-label="Preview"
            onClick={() => setMobileView("preview")}
          >
            <FileText size={11} aria-hidden="true" />
            <span className="switch-label">Preview</span>
          </button>
        </div>

        <a
          href={session ? "/login?manage=1" : "/login"}
          className={session ? "account-chip" : "icon-btn hide-sm"}
          aria-label={
            session
              ? `Account: ${session.user.email}`
              : "Sign in or manage account"
          }
          title={session ? session.user.email : "Sign in / account"}
        >
          {session ? (
            <>
              <span className="account-chip__avatar" aria-hidden="true">
                {(session.user.name || session.user.email).slice(0, 1).toUpperCase()}
              </span>
              <span className="account-chip__label">
                {session.user.name || session.user.email}
              </span>
            </>
          ) : (
            <UserRound size={15} aria-hidden="true" />
          )}
        </a>

        <button
          type="button"
          className="icon-btn hide-sm"
          aria-label={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          title={theme === "dark" ? "Light theme" : "Dark theme"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <Sun size={15} aria-hidden="true" />
          ) : (
            <Moon size={15} aria-hidden="true" />
          )}
        </button>

        <Button
          variant="ghost"
          size="sm"
          className="hide-sm"
          onClick={onOpenImport}
          title="Upload an existing PDF, DOCX or JSON resume"
        >
          <FileUp size={14} aria-hidden="true" />
          <span className="hidden lg:inline">Upload PDF</span>
        </Button>

        <Button
          variant={designOpen ? "secondary" : "ghost"}
          size="sm"
          className="hide-sm"
          aria-pressed={designOpen}
          onClick={() => setDesignOpen(!designOpen)}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span className="hidden lg:inline">Design</span>
        </Button>

        <Dropdown>
          <DropdownTrigger asChild>
            <button
              type="button"
              className="icon-btn show-mobile"
              aria-label="More actions"
            >
              <MoreHorizontal size={16} aria-hidden="true" />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem
              className="menu__item"
              onSelect={() => setDesignOpen(true)}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              Design settings
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={onOpenImport}>
              <FileUp size={13} aria-hidden="true" />
              Upload a PDF
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                window.location.href = "/login";
              }}
            >
              <UserRound size={13} aria-hidden="true" />
              Sign in / account
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={triggerVectorPdf}>
              <Printer size={13} aria-hidden="true" />
              Print / Save as PDF
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                void saveSnapshot().then((ok) => {
                  toast(
                    ok
                      ? "Draft saved locally."
                      : "Draft could not be saved — browser storage may be full.",
                    ok ? "success" : "danger",
                  );
                });
              }}
            >
              <Save size={13} aria-hidden="true" />
              Save draft now
            </DropdownItem>
            <DropdownSeparator className="menu__sep" />
            <DropdownItem
              className="menu__item"
              disabled={!canUndo}
              onSelect={undo}
            >
              <Undo2 size={13} aria-hidden="true" />
              Undo
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              disabled={!canRedo}
              onSelect={redo}
            >
              <Redo2 size={13} aria-hidden="true" />
              Redo
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={toggleTheme}>
              {theme === "dark" ? (
                <Sun size={13} aria-hidden="true" />
              ) : (
                <Moon size={13} aria-hidden="true" />
              )}
              {theme === "dark" ? "Light interface" : "Dark interface"}
            </DropdownItem>
          </DropdownContent>
        </Dropdown>

        <div className="pdf-split">
          <Button
            variant="primary"
            size="sm"
            onClick={triggerVectorPdf}
            title="Print or save a vector PDF — selectable, ATS-readable text (⌘P)"
          >
            <Printer size={14} aria-hidden="true" />
            <span className="pdf-label">PDF</span>
          </Button>
          <Dropdown>
            <DropdownTrigger asChild>
              <button
                type="button"
                className="icon-btn pdf-split__more"
                aria-label="PDF export options"
                title="PDF export options"
              >
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </DropdownTrigger>
            <DropdownContent align="end">
              {/* The print dialog keeps its own defaults (Letter, headers with
                  the page URL and date). Nothing in CSS can override them, so
                  the settings have to be said out loud, next to the button. */}
              <div className="menu__label">
                Print settings: {pageSize} · Margins None · Headers off
              </div>
              <DropdownItem className="menu__item" onSelect={triggerVectorPdf}>
                <Printer size={13} aria-hidden="true" />
                Print / Save as PDF — vector text
              </DropdownItem>
              <DropdownItem className="menu__item" onSelect={triggerPdfDownload}>
                <Download size={13} aria-hidden="true" />
                Download image PDF (fallback)
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
