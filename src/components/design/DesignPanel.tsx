import { Palette, RotateCcw, Wand2, X } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { useUiStore } from "@/store/useUiStore";
import {
  ACCENT_PRESETS,
  DATE_FORMATS,
  FONT_OPTIONS,
  PAGE_LIMIT,
  TEMPLATES,
  TEXT_PRESETS,
} from "@/lib/constants";
import type {
  DateFormat,
  MarginSize,
  PageSize,
  TemplateId,
} from "@/types/resume";
import { Slider, Switch } from "@/components/ui/controls";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { clamp } from "@/lib/utils";

function Lines({ widths, accent }: { widths: number[]; accent?: boolean }) {
  return (
    <>
      {widths.map((width, index) => (
        <div
          key={index}
          className={
            accent && index === 0
              ? "mini-line mini-line--accent"
              : "mini-line mini-line--faint"
          }
          style={{ width: `${width}%` }}
        />
      ))}
    </>
  );
}

function MiniPreview({
  template,
  accent,
}: {
  template: TemplateId;
  accent: string;
}) {
  const style = { ["--mini-accent" as string]: accent };

  if (template === "sidebar") {
    return (
      <div className="mini-page" style={style}>
        <div className="mini-cols">
          <div className="mini-col mini-col--rail">
            <div
              className="mini-line mini-line--accent"
              style={{ width: "70%", height: 4 }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "90%" }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "76%" }}
            />
            <div className="mini-rule" style={{ marginTop: 3 }} />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "84%" }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "60%" }}
            />
          </div>
          <div className="mini-col">
            <div
              className="mini-line mini-line--ink"
              style={{ width: "82%", height: 5 }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "55%" }}
            />
            <div className="mini-rule" />
            <Lines widths={[96, 88, 72]} />
            <div className="mini-rule" />
            <Lines widths={[92, 80, 94, 64]} />
          </div>
        </div>
      </div>
    );
  }

  if (template === "swiss") {
    return (
      <div className="mini-page" style={style}>
        <div className="mini-name" style={{ width: "68%", height: 7 }} />
        <div className="mini-line mini-line--faint" style={{ width: "40%" }} />
        <div className="mini-rule" style={{ marginTop: 2 }} />
        {[0, 1, 2].map((row) => (
          <div className="mini-grid-row" key={row} style={{ marginTop: 2 }}>
            <div className="mini-gutter">
              <div
                className="mini-line mini-line--accent"
                style={{ width: "80%" }}
              />
            </div>
            <div className="mini-col">
              <Lines widths={[88, 96, 70]} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (template === "modern") {
    return (
      <div className="mini-page" style={style}>
        <div className="flex items-stretch gap-1">
          <div style={{ width: 3, background: accent, borderRadius: 1 }} />
          <div className="flex flex-1 flex-col gap-1">
            <div className="mini-name" style={{ width: "70%", height: 6 }} />
            <div
              className="mini-line mini-line--accent"
              style={{ width: "44%" }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "88%" }}
            />
          </div>
        </div>
        <div className="mini-rule" style={{ marginTop: 2 }} />
        {[0, 1].map((row) => (
          <div
            className="flex flex-col gap-1"
            key={row}
            style={{ marginTop: 2 }}
          >
            <div
              className="mini-line mini-line--accent"
              style={{ width: "30%" }}
            />
            <Lines widths={[96, 86, 62]} />
          </div>
        ))}
      </div>
    );
  }

  if (template === "compact") {
    return (
      <div className="mini-page" style={style}>
        <div className="flex items-start justify-between gap-1">
          <div className="flex flex-1 flex-col gap-1">
            <div className="mini-name" style={{ width: "62%", height: 6 }} />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "42%" }}
            />
            <div
              className="mini-line mini-line--faint"
              style={{ width: "80%", marginTop: 1 }}
            />
          </div>
          <div
            style={{
              width: 13,
              height: 16,
              background: "#e8edf3",
              borderRadius: 2,
            }}
          />
        </div>
        <div
          className="mini-rule"
          style={{ marginTop: 3, background: "#cbd5e1" }}
        />
        {[0, 1, 2].map((row) => (
          <div
            className="flex flex-col gap-1"
            key={row}
            style={{ marginTop: 2 }}
          >
            <div
              className="mini-line mini-line--ink"
              style={{ width: "26%" }}
            />
            <Lines widths={[96, 88, 68]} />
          </div>
        ))}
      </div>
    );
  }

  if (template === "banner") {
    return (
      <div className="mini-page" style={style}>
        <div
          style={{
            background: accent,
            margin: "-7px -7px 1px",
            padding: "8px 7px 7px",
            borderRadius: "3px 3px 0 0",
          }}
        >
          <div
            style={{
              width: "64%",
              height: 6,
              borderRadius: 1,
              background: "rgba(255,255,255,.92)",
            }}
          />
          <div
            style={{
              width: "40%",
              height: 2,
              borderRadius: 1,
              background: "rgba(255,255,255,.55)",
              marginTop: 3,
            }}
          />
          <div
            style={{
              width: "86%",
              height: 2,
              borderRadius: 1,
              background: "rgba(255,255,255,.4)",
              marginTop: 4,
            }}
          />
        </div>
        {[0, 1].map((row) => (
          <div
            className="flex flex-col gap-1"
            key={row}
            style={{ marginTop: 2 }}
          >
            <div className="flex items-center gap-1">
              <div
                className="mini-line mini-line--accent"
                style={{ width: "28%" }}
              />
              <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
            </div>
            <Lines widths={[96, 88, 64]} />
          </div>
        ))}
      </div>
    );
  }

  if (template === "editorial") {
    return (
      <div className="mini-page" style={style}>
        <div
          className="mini-name mx-auto"
          style={{ width: "58%", height: 6 }}
        />
        <div
          className="mini-line mini-line--faint mx-auto"
          style={{ width: "32%" }}
        />
        <div
          className="mini-line mini-line--faint mx-auto"
          style={{ width: "60%", marginTop: 1 }}
        />
        <div className="mini-rule" style={{ marginTop: 2 }} />
        <div className="mini-rule" style={{ marginTop: 1, opacity: 0.5 }} />
        {[0, 1, 2].map((row) => (
          <div key={row} style={{ marginTop: 2 }}>
            <div className="flex items-center gap-1">
              <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
              <div
                className="mini-line mini-line--accent"
                style={{ width: "26%" }}
              />
              <div style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
            </div>
            <div className="flex flex-col gap-1" style={{ marginTop: 2 }}>
              <Lines widths={[94, 84, 62]} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (template === "timeline") {
    return (
      <div className="mini-page" style={style}>
        <div className="flex items-start justify-between gap-1">
          <div className="flex flex-1 flex-col gap-1">
            <div className="mini-name" style={{ width: "66%", height: 6 }} />
            <div
              className="mini-line mini-line--accent"
              style={{ width: "38%" }}
            />
          </div>
          <div
            style={{
              width: 13,
              height: 13,
              background: "#e8edf3",
              borderRadius: "50%",
            }}
          />
        </div>
        <div className="mini-rule" style={{ marginTop: 2 }} />
        {[0, 1, 2].map((row) => (
          <div className="mini-grid-row" key={row} style={{ marginTop: 2 }}>
            <div
              className="mini-gutter"
              style={{ flexBasis: "22%", alignItems: "flex-end" }}
            >
              <div
                className="mini-line mini-line--faint"
                style={{ width: "70%" }}
              />
              <div
                className="mini-line mini-line--faint"
                style={{ width: "50%" }}
              />
            </div>
            <div
              className="mini-col"
              style={{ borderLeft: "1px solid #dbe2ea", paddingLeft: 5 }}
            >
              <div
                className="mini-line mini-line--accent"
                style={{ width: "42%" }}
              />
              <Lines widths={[94, 82, 58]} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mini-page" style={style}>
      <div className="mini-name mx-auto" style={{ width: "56%", height: 6 }} />
      <div
        className="mini-line mini-line--faint mx-auto"
        style={{ width: "36%" }}
      />
      <div
        className="mini-line mini-line--faint mx-auto"
        style={{ width: "62%", marginTop: 1 }}
      />
      <div className="mini-rule" style={{ marginTop: 3 }} />
      {[0, 1].map((row) => (
        <div className="flex flex-col gap-1" key={row} style={{ marginTop: 2 }}>
          <div
            className="mini-line mini-line--accent"
            style={{ width: "34%" }}
          />
          <Lines widths={[96, 84, 58]} />
        </div>
      ))}
    </div>
  );
}

export function DesignPanel() {
  const theme = useResumeStore((state) => state.theme);
  const updateTheme = useResumeStore((state) => state.updateTheme);
  const resetTheme = useResumeStore((state) => state.resetTheme);
  const setDesignOpen = useUiStore((state) => state.setDesignOpen);
  const appTheme = useUiStore((state) => state.theme);
  const toggleAppTheme = useUiStore((state) => state.toggleTheme);

  const selectedTemplate =
    TEMPLATES.find((template) => template.id === theme.template) ??
    TEMPLATES[0];
  const pageLimit = PAGE_LIMIT;
  const headingScale = theme.headingScale ?? 1;

  return (
    <aside className="design-panel" aria-label="Design settings">
      <div className="design-panel__head">
        <div>
          <div className="eyebrow">Appearance</div>
          <h2 className="display mt-1 text-[16px]">Design</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close design panel"
          onClick={() => setDesignOpen(false)}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="design-panel__body scroll-area">
        <section className="control-group">
          <div className="control-label">
            <span>Template</span>
            <span className="control-value">{selectedTemplate.ats}</span>
          </div>
          <div
            className="template-grid"
            role="radiogroup"
            aria-label="Resume template"
          >
            {TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                role="radio"
                aria-checked={theme.template === template.id}
                className="template-option"
                data-selected={theme.template === template.id}
                onClick={() => updateTheme({ template: template.id })}
              >
                <MiniPreview
                  template={template.id}
                  accent={theme.accentColor}
                />
                <span className="template-option__name">
                  {template.name}
                  <svg
                    className="template-option__check"
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M20 6 9 17l-5-5"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-3">
            {selectedTemplate.description}
          </p>
        </section>

        <section className="control-group">
          <div className="control-label">
            <span>Typeface</span>
            <button
              type="button"
              className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-3 underline decoration-line-strong underline-offset-2 hover:text-ink"
              onClick={() =>
                updateTheme({
                  fontFamily: "inter",
                  fontSize: 10,
                  lineHeight: 1.4,
                  headingFontFamily: "",
                  headingScale: 1,
                })
              }
            >
              Reset
            </button>
          </div>
          <select
            className="select"
            aria-label="Resume font family"
            value={theme.fontFamily}
            onChange={(event) =>
              updateTheme({ fontFamily: event.target.value })
            }
          >
            {FONT_OPTIONS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label}
              </option>
            ))}
          </select>

          <div className="control-label mt-1">
            <span>Heading font</span>
            <span className="control-value">
              {FONT_OPTIONS.find((font) => font.id === theme.headingFontFamily)
                ?.label ?? "Same as body"}
            </span>
          </div>
          <select
            className="select"
            aria-label="Resume heading font family"
            value={theme.headingFontFamily ?? ""}
            onChange={(event) =>
              updateTheme({ headingFontFamily: event.target.value })
            }
          >
            <option value="">Same as body font</option>
            {FONT_OPTIONS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label}
              </option>
            ))}
          </select>

          <div className="control-label mt-1">
            <span>Base size</span>
            <span className="control-value">
              {theme.fontSize.toFixed(1)} pt
            </span>
          </div>
          <Slider
            value={theme.fontSize}
            min={8}
            max={12}
            step={0.25}
            label="Base font size"
            onValueChange={(value) =>
              updateTheme({ fontSize: Number(value.toFixed(2)) })
            }
          />

          <div className="control-label mt-1">
            <span>Heading size</span>
            <span className="control-value">
              {Math.round(headingScale * 100)}%
            </span>
          </div>
          <Slider
            value={headingScale}
            min={0.7}
            max={2}
            step={0.05}
            label="Heading size"
            onValueChange={(value) =>
              updateTheme({ headingScale: Number(value.toFixed(2)) })
            }
          />

          <div className="control-label mt-1">
            <span>Line height</span>
            <span className="control-value">{theme.lineHeight.toFixed(2)}</span>
          </div>
          <Slider
            value={theme.lineHeight}
            min={1.05}
            max={1.6}
            step={0.05}
            label="Line height"
            onValueChange={(value) =>
              updateTheme({ lineHeight: Number(value.toFixed(2)) })
            }
          />
        </section>

        <section className="control-group">
          <div className="control-label">
            <span>Accent</span>
            <span className="control-value">
              {theme.accentColor.toUpperCase()}
            </span>
          </div>
          <div className="swatch-row" role="group" aria-label="Accent colour">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className="swatch"
                style={{ background: preset.value }}
                aria-label={`${preset.name} accent`}
                aria-pressed={theme.accentColor.toLowerCase() === preset.value}
                data-selected={theme.accentColor.toLowerCase() === preset.value}
                onClick={() => updateTheme({ accentColor: preset.value })}
              />
            ))}
            <label className="swatch__custom" title="Custom accent colour">
              <Palette size={13} aria-hidden="true" />
              <span className="sr-only">Custom accent colour</span>
              <input
                type="color"
                value={theme.accentColor}
                onChange={(event) =>
                  updateTheme({ accentColor: event.target.value })
                }
                aria-label="Custom accent colour"
              />
            </label>
          </div>

          <div className="control-label mt-2">
            <span>Text colour</span>
          </div>
          <div className="swatch-row" role="group" aria-label="Text colour">
            {TEXT_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className="swatch"
                style={{ background: preset.value }}
                aria-label={`${preset.name} text`}
                aria-pressed={theme.textColor.toLowerCase() === preset.value}
                data-selected={theme.textColor.toLowerCase() === preset.value}
                onClick={() => updateTheme({ textColor: preset.value })}
              />
            ))}
            <input
              type="color"
              className="input !h-7 !w-9 !p-1"
              value={theme.textColor}
              aria-label="Custom text colour"
              onChange={(event) =>
                updateTheme({ textColor: event.target.value })
              }
            />
          </div>
        </section>

        <section className="control-group">
          <div className="control-label">
            <span>Paper</span>
            <span className="control-value">
              {theme.pageSize === "A4" ? "210 × 297 mm" : "8.5 × 11 in"}
            </span>
          </div>
          <div className="seg" role="group" aria-label="Paper size">
            {(["A4", "Letter"] as PageSize[]).map((size) => (
              <button
                key={size}
                type="button"
                className="seg__btn"
                data-active={theme.pageSize === size}
                aria-pressed={theme.pageSize === size}
                onClick={() => updateTheme({ pageSize: size })}
              >
                {size}
              </button>
            ))}
          </div>

          <div className="control-label mt-1">
            <span>Margins</span>
          </div>
          <div className="seg" role="group" aria-label="Page margins">
            {(["compact", "normal", "generous"] as MarginSize[]).map(
              (margin) => (
                <button
                  key={margin}
                  type="button"
                  className="seg__btn capitalize"
                  data-active={theme.margin === margin}
                  aria-pressed={theme.margin === margin}
                  onClick={() => updateTheme({ margin })}
                >
                  {margin}
                </button>
              ),
            )}
          </div>

          <div className="control-label mt-1">
            <span>Section spacing</span>
            <span className="control-value">
              {theme.sectionSpacing.toFixed(2)}×
            </span>
          </div>
          <Slider
            value={theme.sectionSpacing}
            min={0.5}
            max={1.6}
            step={0.05}
            label="Section spacing"
            onValueChange={(value) =>
              updateTheme({
                sectionSpacing: Number(clamp(value, 0.5, 1.6).toFixed(2)),
              })
            }
          />

          <div className="control-label mt-1">
            <span>Page budget</span>
            <span className="control-value">1 page target</span>
          </div>
          <p className="text-[11px] leading-relaxed text-ink-3">
            cv-builder warns when the CV spills past one page and marks the
            overflow. Use Fill page to resize all text and spacing up or down to
            fill the page, or download the PDF and it will include every page.
          </p>
          {pageLimit > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() => {
                if (window.innerWidth <= 860) {
                  useUiStore.getState().setDesignOpen(false);
                  useUiStore.getState().setMobileView("preview");
                }
                window.setTimeout(
                  () => window.dispatchEvent(new Event("cvbuilder:fit-page")),
                  window.innerWidth <= 860 ? 120 : 0,
                );
              }}
            >
              <Wand2 size={13} aria-hidden="true" />
              Fill page — auto-resize all text
            </Button>
          ) : null}
        </section>

        <section className="control-group">
          <div className="control-label">
            <span>Dates</span>
          </div>
          <div className="seg" role="group" aria-label="Date format">
            {DATE_FORMATS.map((format: DateFormat) => (
              <button
                key={format}
                type="button"
                className="seg__btn !text-[10px]"
                data-active={theme.dateFormat === format}
                aria-pressed={theme.dateFormat === format}
                onClick={() => updateTheme({ dateFormat: format })}
              >
                {format}
              </button>
            ))}
          </div>

          <div className="switch-row mt-2">
            <div>
              <div className="switch-row__label">Contact icons</div>
              <div className="switch-row__hint">
                Small glyphs beside your contact details.
              </div>
            </div>
            <Switch
              checked={theme.showIcons}
              onCheckedChange={(checked) => updateTheme({ showIcons: checked })}
              aria-label="Show contact icons"
            />
          </div>
        </section>

        <section className="control-group">
          <div className="control-label">
            <span>Interface</span>
          </div>
          <div className="switch-row">
            <div>
              <div className="switch-row__label">Dark workspace</div>
              <div className="switch-row__hint">
                The exported CV always stays on white paper.
              </div>
            </div>
            <Switch
              checked={appTheme === "dark"}
              onCheckedChange={toggleAppTheme}
              aria-label="Use dark interface"
            />
          </div>
        </section>

        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => {
            resetTheme();
            toast("Styling reset to the cv-builder defaults.", "info");
          }}
        >
          <RotateCcw size={13} aria-hidden="true" />
          Reset styling
        </Button>
      </div>
    </aside>
  );
}
