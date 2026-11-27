import { useEffect, useState } from "react";
import { useStore } from "zustand";
import {
  ChevronDown,
  FileDown,
  FileText,
  FileUp,
  HardDrive,
  Loader2,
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
import { triggerVectorPdf } from "@/components/preview/PreviewPane";
import { runSaveResumePdf } from "@/lib/savePdf";
import { useOptionalSession } from "@/hooks/useOptionalSession";
import { useT } from "@/i18n";
import { APP_VERSION_LABEL } from "@/lib/version";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";

function SaveState() {
  const t = useT();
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
      ? t("topbar.saving")
      : saveState === "dirty"
        ? t("topbar.dirty")
        : saveState === "error"
          ? t("topbar.saveError")
          : lastSavedAt
            ? t("topbar.savedAgo", { time: relativeTime(lastSavedAt) })
            : t("topbar.savedLocally");

  const saveNow = () => {
    void saveSnapshot().then((ok) => {
      toast(ok ? t("app.saved") : t("app.saveFailed"), ok ? "success" : "danger");
    });
  };

  return (
    <>
      <button
        type="button"
        className="save-state hide-md"
        data-state={saveState}
        aria-live="polite"
        title={t("topbar.saveNowTitle")}
        onClick={saveNow}
      >
        <span className="save-dot" data-state={saveState} aria-hidden="true" />
        {/* Between 1025px and 1099px the header has room for the dot but not the
            word, so the text stays in the accessibility tree only. */}
        <span className="max-[1099px]:sr-only">{label}</span>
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
          aria-label={t("topbar.couldNotSave")}
          title={t("topbar.couldNotSave")}
          onClick={saveNow}
        >
          <span className="save-dot" data-state="error" aria-hidden="true" />
          <span>{t("topbar.notSaved")}</span>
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
  const t = useT();
  const versionName =
    useResumeStore(
      (state) =>
        state.versions.find((version) => version.id === state.activeVersionId)
          ?.name,
    ) ?? t("topbar.untitled");
  const versionsCount = useResumeStore((state) => state.versions.length);
  const canUndo = useStore(
    useResumeStore.temporal,
    (state) => state.pastStates.length > 0,
  );
  const canRedo = useStore(
    useResumeStore.temporal,
    (state) => state.futureStates.length > 0,
  );
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const designOpen = useUiStore((state) => state.designOpen);
  const setDesignOpen = useUiStore((state) => state.setDesignOpen);
  const mobileView = useUiStore((state) => state.mobileView);
  const setMobileView = useUiStore((state) => state.setMobileView);
  const pdfBusy = useUiStore((state) => state.pdfBusy);
  const { session } = useOptionalSession();

  const savePdf = () => {
    void runSaveResumePdf(t);
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <header className="topbar">
      <div className="flex items-center gap-2.5">
        <a href="/" className="flex items-center gap-2.5" title={t("topbar.home")}>
          <span className="brand-mark" aria-hidden="true">
            <FileText size={17} strokeWidth={2} />
          </span>
          <div className="brand-text">
            <div className="brand-word">cv-builder</div>
            <div className="brand-sub">{t("topbar.brandSub")}</div>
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
        title={t("topbar.manageVersions", { name: versionName })}
      >
        <span className="version-name">{versionName}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>

      <div className="ml-auto flex items-center gap-1">
        {/* 1025–1399px has no room for the passive badges next to the Print
            button on laptop widths, so they return at 1400px and up. Every
            action button stays visible and labelled. */}
        <span className="hidden min-[1400px]:inline-flex">
          <span className="chip hide-md" data-testid="app-version" title={t("topbar.versionTitle")}>
            {APP_VERSION_LABEL}
          </span>
        </span>
        <span className="hidden min-[1400px]:inline-flex">
          <span
            className="chip hide-md tabular"
            data-testid="draft-count"
            title={t("topbar.draftCountTitle")}
          >
            {versionsCount === 1
              ? t("topbar.draftCountOne")
              : t("topbar.draftCount", { count: versionsCount })}
          </span>
        </span>
        {!session ? (
          <a href="/login" className="chip hide-md" title={t("topbar.guestTitle")}>
            <UserRound size={11} aria-hidden="true" />
            {t("topbar.guest")}
          </a>
        ) : null}
        <span
          className="chip hide-md"
          title={t("topbar.localTitle")}
        >
          <HardDrive size={11} aria-hidden="true" />
          {t("topbar.localOnly")}
        </span>
        <SaveState />
        <button
          type="button"
          className="icon-btn hide-sm"
          aria-label={t("topbar.saveNow")}
          title={t("topbar.saveShort")}
          onClick={() => {
            void saveSnapshot().then((ok) => {
              toast(ok ? t("app.saved") : t("app.saveFailed"), ok ? "success" : "danger");
            });
          }}
        >
          <Save size={15} aria-hidden="true" />
        </button>

        <div className="hidden items-center gap-0.5 md:flex">
          <button
            type="button"
            className="icon-btn"
            aria-label={t("topbar.undo")}
            title={t("topbar.undoHint")}
            disabled={!canUndo}
            onClick={undo}
          >
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("topbar.redo")}
            title={t("topbar.redoHint")}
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
          aria-label={t("topbar.viewLabel")}
        >
          <button
            type="button"
            className="seg__btn !h-6 gap-1 !text-[10.5px]"
            data-active={mobileView === "edit"}
            aria-pressed={mobileView === "edit"}
            aria-label={t("topbar.edit")}
            onClick={() => setMobileView("edit")}
          >
            <Pencil size={11} aria-hidden="true" />
            <span className="switch-label">{t("topbar.edit")}</span>
          </button>
          <button
            type="button"
            className="seg__btn !h-6 gap-1 !text-[10.5px]"
            data-active={mobileView === "preview"}
            aria-pressed={mobileView === "preview"}
            aria-label={t("topbar.preview")}
            onClick={() => setMobileView("preview")}
          >
            <FileText size={11} aria-hidden="true" />
            <span className="switch-label">{t("topbar.preview")}</span>
          </button>
        </div>

        <a
          href={session ? "/login?manage=1" : "/login"}
          className={session ? "account-chip" : "icon-btn hide-sm"}
          aria-label={
            session
              ? t("topbar.account", { email: session.user.email })
              : t("topbar.signInAccount")
          }
          title={session ? session.user.email : t("topbar.signInAccountShort")}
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
            theme === "dark" ? t("topbar.switchLight") : t("topbar.switchDark")
          }
          title={theme === "dark" ? t("topbar.lightTheme") : t("topbar.darkTheme")}
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <Sun size={15} aria-hidden="true" />
          ) : (
            <Moon size={15} aria-hidden="true" />
          )}
        </button>

        <LanguageSwitcher variant="app" />

        {/* Import and Design keep their icon from 1025px up but only spell the
            word out from 1400px, so Print fits without clipping Download PDF on
            1100–1399px laptop windows. The aria-label keeps the accessible name
            intact while the visible label is hidden. */}
        <Button
          variant="ghost"
          size="sm"
          className="hide-sm"
          onClick={onOpenImport}
          title={t("topbar.uploadTitle")}
          aria-label={t("topbar.upload")}
        >
          <FileUp size={14} aria-hidden="true" />
          <span className="hidden min-[1400px]:inline">{t("topbar.upload")}</span>
        </Button>

        <Button
          variant={designOpen ? "secondary" : "ghost"}
          size="sm"
          className="hide-sm"
          aria-pressed={designOpen}
          onClick={() => setDesignOpen(!designOpen)}
          title={t("topbar.design")}
          aria-label={t("topbar.design")}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span className="hidden min-[1400px]:inline">{t("topbar.design")}</span>
        </Button>

        <Dropdown>
          <DropdownTrigger asChild>
            <button
              type="button"
              className="icon-btn show-mobile"
              aria-label={t("topbar.moreActions")}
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
              {t("topbar.designSettings")}
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={onOpenImport}>
              <FileUp size={13} aria-hidden="true" />
              {t("topbar.uploadPdf")}
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                window.location.href = "/login";
              }}
            >
              <UserRound size={13} aria-hidden="true" />
              {t("topbar.signInAccountShort")}
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              disabled={pdfBusy}
              onSelect={savePdf}
            >
              <FileDown size={13} aria-hidden="true" />
              {pdfBusy ? t("pdf.working") : t("pdf.download")}
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={triggerVectorPdf}>
              <Printer size={13} aria-hidden="true" />
              {t("topbar.printSave")}
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              onSelect={() => {
                void saveSnapshot().then((ok) => {
                  toast(ok ? t("app.saved") : t("app.saveFailed"), ok ? "success" : "danger");
                });
              }}
            >
              <Save size={13} aria-hidden="true" />
              {t("topbar.saveDraft")}
            </DropdownItem>
            <DropdownSeparator className="menu__sep" />
            <DropdownItem
              className="menu__item"
              disabled={!canUndo}
              onSelect={undo}
            >
              <Undo2 size={13} aria-hidden="true" />
              {t("topbar.undo")}
            </DropdownItem>
            <DropdownItem
              className="menu__item"
              disabled={!canRedo}
              onSelect={redo}
            >
              <Redo2 size={13} aria-hidden="true" />
              {t("topbar.redo")}
            </DropdownItem>
            <DropdownItem className="menu__item" onSelect={toggleTheme}>
              {theme === "dark" ? (
                <Sun size={13} aria-hidden="true" />
              ) : (
                <Moon size={13} aria-hidden="true" />
              )}
              {theme === "dark" ? t("topbar.lightInterface") : t("topbar.darkInterface")}
            </DropdownItem>
          </DropdownContent>
        </Dropdown>

        <Button
          variant="secondary"
          size="sm"
          className="hide-sm"
          onClick={triggerVectorPdf}
          title={t("topbar.printHint")}
          aria-label={t("topbar.printVector")}
          data-testid="print-pdf"
        >
          <Printer size={14} aria-hidden="true" />
          <span className="hidden min-[1025px]:inline">
            {t("topbar.print")}
          </span>
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={savePdf}
          disabled={pdfBusy}
          title={t("pdf.downloadHint")}
          aria-label={t("pdf.downloadTitle")}
          data-testid="download-pdf"
        >
          {pdfBusy ? (
            <Loader2 size={14} className="btn__spin" aria-hidden="true" />
          ) : (
            <FileDown size={14} aria-hidden="true" />
          )}
          <span className="pdf-label">
            {pdfBusy ? t("pdf.working") : t("pdf.download")}
          </span>
        </Button>
      </div>
    </header>
  );
}
