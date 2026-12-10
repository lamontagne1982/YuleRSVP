"use client";

import { RecipePreview } from "@/components/recipe-preview";
import { tidySteps } from "@/lib/recipe-import";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { ShowMeHow } from "@/components/show-me-how";
import { PageUpload, pagesToFile, type PickedPage } from "@/components/shared-items/page-upload";
import { newStep, StepEditor, stepsToText, type EditStep } from "@/components/shared-items/step-editor";
import { createClient } from "@/lib/supabase/client";
import { isSlidesFile, LIMITS, onlyLink, parseRecipeText, PDF_MAX_BYTES, PHOTO_MAX_BYTES , listLines } from "@/lib/shared-items";

type Tab = "recipe" | "photo" | "pdf" | "link";
/** v6.13: three equal ways to add a recipe. */
export type RecipeHow = "page" | "steps" | "type";
export const RECIPE_HOWS: { id: RecipeHow; label: string; detail: string }[] = [
  { id: "page", label: "Show my recipe page as-is", detail: "A PDF, or photos of the pages. You turn the pages; everyone follows." },
  { id: "steps", label: "Turn a recipe link or text into steps", detail: "Paste a link or the text, or upload a PDF. We tidy it into steps." },
  { id: "type", label: "Type it in myself", detail: "Ingredients and steps, with optional timers." },
];
export type ShareActor = { token: string } | { cardId: string };

/** Shrink a photo to ≤1600px JPEG in the browser so uploads are quick on a phone. */
async function shrinkPhoto(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error("Please choose a JPEG, PNG or WebP photo.");
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob && blob.size <= PHOTO_MAX_BYTES) return blob;
  } catch {
    /* fall through to the original file */
  }
  if (file.size > PHOTO_MAX_BYTES) throw new Error("That photo is too big. Please use one under 4 MB.");
  return file;
}

const field =
  "w-full rounded-xl bg-white/[0.07] px-3 py-2 text-sm text-cream placeholder:text-cream/40 ring-1 ring-white/10 focus:ring-2 focus:ring-gold/60 focus:outline-none";
const label = "mb-1 block text-xs font-semibold text-cream/70";

/**
 * Share sheet for the video room: a recipe, a photo (say, of a recipe card),
 * slides or a document as a PDF, or a link (with an optional note). Posts to
 * /api/shared; PDFs go straight to storage first. `onShared` gets the new id.
 */
export function ShareComposer({ actor, onShared, onCancel }: { actor: ShareActor; onShared: (id: string) => void; onCancel: () => void }) {
  const [tab, setTab] = useState<Tab>("recipe");
  const [how, setHow] = useState<RecipeHow>("steps");
  const [picked, setPicked] = useState<PickedPage[]>([]);
  const [editSteps, setEditSteps] = useState<EditStep[]>(() => [newStep()]);
  const [title, setTitle] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function pickPhoto(f: File | null) {
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  function pickPdf(f: File | null) {
    setError(null);
    setPdf(null);
    if (!f) return;
    if (isSlidesFile(f.name)) {
      setError("PowerPoint and Keynote files can't be shown here. Export it as a PDF (File → Export → PDF) to show it page by page, or share a link to it under Link.");
      return;
    }
    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return setError("Choose a PDF file.");
    if (f.size > PDF_MAX_BYTES) return setError("That PDF is over 25 MB. Try exporting it smaller.");
    setPdf(f);
    if (!title.trim()) {
      const t = f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim().slice(0, LIMITS.title);
      setTitle(t.charAt(0).toUpperCase() + t.slice(1));
    }
  }

  /** PDFs are too big for a server request: get a one-time path, upload straight to storage. */
  async function uploadPdf(file: File): Promise<string> {
    setProgress("Uploading…");
    const res = await fetch("/api/shared/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...("token" in actor ? { token: actor.token } : { cardId: actor.cardId }), size: file.size }),
    });
    const body = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
    if (!res.ok || !body.path) throw new Error(body.error ?? "Couldn't start that upload.");
    const { error } = await createClient().storage.from("shared-items").upload(body.path, file, { contentType: "application/pdf", upsert: false });
    if (error) throw new Error("Couldn't upload that PDF. Please try again.");
    setProgress("Sharing…");
    return body.path;
  }

  /** Pasting a whole recipe into Ingredients fills in the name, ingredients and steps. */
  function pasteRecipe(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const parsed = parseRecipeText(e.clipboardData.getData("text"));
    if (!parsed) return;
    e.preventDefault();
    if (!title.trim() && parsed.title) setTitle(parsed.title);
    setIngredients(parsed.ingredients);
    setSteps(tidySteps(listLines(parsed.steps)).join("\n").slice(0, LIMITS.steps));
  }

  /** v6.12: load a recipe from a web link (the page's recipe data), then tidy it. */
  const [recipeLink, setRecipeLink] = useState("");
  const [loadingLink, setLoadingLink] = useState(false);
  async function loadRecipeLink() {
    setError(null);
    if (!recipeLink.trim()) return setError("Paste a link to a recipe page first.");
    setLoadingLink(true);
    try {
      const res = await fetch("/api/recipe-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: recipeLink.trim(), ...("token" in actor ? { token: actor.token } : { cardId: actor.cardId }) }),
      });
      const body = (await res.json().catch(() => ({}))) as { recipe?: { title: string; ingredients: string[]; steps: string[] }; error?: string };
      if (!res.ok || !body.recipe) return setError(body.error ?? "Couldn't load that recipe. Paste the text instead.");
      if (!title.trim() && body.recipe.title) setTitle(body.recipe.title.slice(0, LIMITS.title));
      setIngredients(body.recipe.ingredients.join("\n").slice(0, LIMITS.ingredients));
      setSteps(body.recipe.steps.join("\n").slice(0, LIMITS.steps));
      if (!url.trim()) setUrl(recipeLink.trim());
    } catch {
      setError("Couldn't load that recipe. Paste the text instead.");
    } finally {
      setLoadingLink(false);
    }
  }

  /** v6.11: read a recipe PDF in the browser (pdf.js) and lay it out as a recipe card. */
  const [readingPdf, setReadingPdf] = useState(false);
  async function importRecipePdf(file: File) {
    setError(null);
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return setError("Choose a PDF file.");
    if (file.size > PDF_MAX_BYTES) return setError("That PDF is over 25 MB.");
    setReadingPdf(true);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), enableXfa: false }).promise;
      const lines: string[] = [];
      for (let n = 1; n <= Math.min(doc.numPages, 6); n++) {
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        let line = "";
        let lastY: number | null = null;
        for (const it of content.items as { str?: string; transform?: number[]; hasEOL?: boolean }[]) {
          const y = it.transform?.[5] ?? null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && line.trim()) {
            lines.push(line.trim());
            line = "";
          }
          line += (it.str ?? "") + (it.hasEOL ? "\n" : "");
          lastY = y;
        }
        if (line.trim()) lines.push(line.trim());
      }
      const text = lines.join("\n");
      const parsed = parseRecipeText(text);
      if (parsed) {
        if (!title.trim()) setTitle(parsed.title || file.name.replace(/\.pdf$/i, ""));
        setIngredients(parsed.ingredients);
        setSteps(tidySteps(listLines(parsed.steps)).join("\n").slice(0, LIMITS.steps));
      } else if (text.trim()) {
        if (!title.trim()) setTitle(file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, LIMITS.title));
        setSteps(text.slice(0, LIMITS.steps));
        setError("We couldn't find Ingredients and Steps headings, so the text is under Steps. Tidy it up before sharing.");
      } else {
        setError("That PDF has no text we can read (it may be a scan). Type or paste the recipe instead.");
      }
    } catch {
      setError("Couldn't read that PDF. Paste the recipe text instead.");
    } finally {
      setReadingPdf(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const form = new FormData();
    if ("token" in actor) form.set("token", actor.token);
    else form.set("cardId", actor.cardId);
    form.set("title", title.trim());

    if (tab === "recipe" && how === "page") {
      if (!picked.length) return setError("Choose a PDF, or photos of the recipe pages.");
      if (!title.trim()) return setError("Give the recipe a name.");
      form.set("kind", "pdf");
    } else if (tab === "recipe" && how === "type") {
      const typed = stepsToText(editSteps);
      if (!title.trim() && !ingredients.trim() && !typed) return setError("Add a title, ingredients or steps.");
      form.set("kind", "recipe");
      form.set("ingredients", ingredients);
      form.set("steps", typed.slice(0, LIMITS.steps));
    } else if (tab === "recipe") {
      if (!title.trim() && !ingredients.trim() && !steps.trim()) return setError("Add a title, ingredients or steps.");
      form.set("kind", "recipe");
      form.set("ingredients", ingredients);
      form.set("steps", steps);
      if (url.trim()) form.set("url", url.trim());
    } else if (tab === "link") {
      const link = url.trim() ? url.trim() : onlyLink(text) ?? "";
      const note = url.trim() ? text.trim() : onlyLink(text) ? "" : text.trim();
      if (!link && !note) return setError("Paste a link, or write a note.");
      const parsed = !link ? parseRecipeText(note) : null;
      if (parsed) {
        // A pasted recipe with "Ingredients" and "Steps" headings is formatted as one.
        form.set("kind", "recipe");
        form.set("title", title.trim() || parsed.title);
        form.set("ingredients", parsed.ingredients);
        form.set("steps", parsed.steps);
        form.set("body", parsed.notes);
      } else {
        form.set("kind", link ? "link" : "note");
        if (link) form.set("url", link);
        form.set("body", note);
      }
    } else if (tab === "pdf") {
      if (!pdf) return setError("Choose a PDF to share.");
      form.set("kind", "pdf");
    } else {
      if (!photo) return setError("Choose a photo to share.");
      form.set("kind", "photo");
      form.set("body", text.trim());
    }

    setBusy(true);
    try {
      if (tab === "photo" && photo) form.set("photo", await shrinkPhoto(photo), "photo.jpg");
      if (tab === "pdf" && pdf) form.set("filePath", await uploadPdf(pdf));
      if (tab === "recipe" && how === "page") {
        setProgress("Getting the pages ready…");
        form.set("filePath", await uploadPdf(await pagesToFile(picked, title.trim())));
      }
      const res = await fetch("/api/shared", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !body.id) throw new Error(body.error ?? "Couldn't share that. Please try again.");
      onShared(body.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't share that. Please try again.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" data-testid="share-composer">
      <div className="flex gap-1 px-3 pt-3" role="tablist" aria-label="What are you sharing?">
        {(
          [
            ["recipe", "Recipe", "book"],
            ["photo", "Photo", "image"],
            ["pdf", "Slides or PDF", "slides"],
            ["link", "Link", "link"],
          ] as const
        ).map(([t, name, icon]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setError(null);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition sm:text-sm ${tab === t ? "bg-gold text-pine-950" : "bg-white/[0.06] text-cream/70 hover:text-cream"}`}
          >
            <Icon name={icon} className="h-3.5 w-3.5" /> {name}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {tab !== "link" && (
          <div>
            <label className={label} htmlFor="share-title">
              {tab === "recipe" ? "Recipe name" : "Title (optional)"}
            </label>
            <input
              id="share-title"
              className={field}
              value={title}
              maxLength={LIMITS.title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tab === "recipe" ? "Grandma's gingerbread" : tab === "pdf" ? "Q4 plan" : "Grandma's gingerbread card"}
              autoComplete="off"
            />
          </div>
        )}

        {tab === "recipe" && (
          <fieldset className="space-y-1.5" data-testid="recipe-how">
            <legend className={label}>How do you want to add it?</legend>
            {RECIPE_HOWS.map((h) => (
              <label key={h.id} className={"flex cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 ring-1 " + (how === h.id ? "bg-gold/15 ring-gold/60" : "bg-white/[0.04] ring-white/10 hover:bg-white/[0.08]")}>
                <input type="radio" name="recipe-how" value={h.id} checked={how === h.id} onChange={() => { setHow(h.id); setError(null); }} className="mt-1 accent-[#f2c14e]" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{h.label}</span>
                  <span className="block text-xs text-cream/55">{h.detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {tab === "recipe" && how === "page" && <PageUpload pages={picked} onChange={setPicked} onError={setError} />}

        {tab === "recipe" && how === "type" && (
          <>
            <div>
              <label className={label} htmlFor="share-ingredients-typed">
                Ingredients <span className="font-normal text-cream/45">· one per line</span>
              </label>
              <textarea id="share-ingredients-typed" className={`${field} min-h-24`} value={ingredients} maxLength={LIMITS.ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={"3 cups flour\n1 cup molasses\n2 tsp ginger"} />
            </div>
            <StepEditor steps={editSteps} onChange={setEditSteps} />
          </>
        )}

        {tab === "recipe" && how === "steps" && (
          <>
            <p className="text-xs text-cream/60" data-testid="recipe-link-help">Paste the web address of any recipe page, like one from your favorite cooking site. Or paste the recipe text, or upload a PDF.</p>
            <div className="flex gap-2">
              <input
                className={`${field} min-w-0 flex-1`}
                value={recipeLink}
                onChange={(e) => setRecipeLink(e.target.value)}
                placeholder="Paste a link to a recipe page"
                aria-label="Link to a recipe page"
                inputMode="url"
                data-testid="recipe-link"
              />
              <button type="button" className="btn btn-sm btn-outline-light shrink-0" disabled={loadingLink} onClick={() => void loadRecipeLink()} data-testid="recipe-link-load">
                {loadingLink ? "Loading…" : "Load recipe"}
              </button>
            </div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2.5 text-sm font-semibold text-cream/80 hover:border-gold/60 hover:text-cream" data-testid="recipe-pdf">
              <Icon name="book" className="h-4 w-4" />
              {readingPdf ? "Reading the recipe…" : "Paste the text below, or upload a recipe PDF"}
              <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={readingPdf} onChange={(e) => e.target.files?.[0] && void importRecipePdf(e.target.files[0])} />
            </label>
            <p className="-mt-1 text-right">
              <ShowMeHow part="cook-together" tone="dark" />
            </p>
            <div>
              <label className={label} htmlFor="share-ingredients">
                Ingredients <span className="font-normal text-cream/45">· one per line, or paste a whole recipe</span>
              </label>
              <textarea
                id="share-ingredients"
                className={`${field} min-h-24`}
                value={ingredients}
                maxLength={LIMITS.ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                onPaste={pasteRecipe}
                placeholder={"3 cups flour\n1 cup molasses\n2 tsp ginger"}
              />
            </div>
            <div>
              <label className={label} htmlFor="share-steps">
                Steps <span className="font-normal text-cream/45">· one per line</span>
              </label>
              <textarea
                id="share-steps"
                className={`${field} min-h-24`}
                value={steps}
                maxLength={LIMITS.steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder={"Whisk the dry ingredients.\nStir in the molasses.\nBake 10 minutes at 350°F."}
              />
            </div>
            <RecipePreview ingredients={ingredients} steps={steps} />
            <div>
              <label className={label} htmlFor="share-url">
                Link (optional)
              </label>
              <input
                id="share-url"
                className={field}
                value={url}
                inputMode="url"
                maxLength={LIMITS.url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                autoComplete="off"
              />
            </div>
          </>
        )}

        {tab === "link" && (
          <>
            <div>
              <label className={label} htmlFor="share-link">
                Link
              </label>
              <input
                id="share-link"
                className={field}
                value={url}
                inputMode="url"
                maxLength={LIMITS.url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://docs.google.com/presentation/…"
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-cream/45">Google Slides, a recipe page, a video… It opens in a new tab.</p>
            </div>
            <div>
              <label className={label} htmlFor="share-text">
                Note (optional)
              </label>
              <textarea
                id="share-text"
                className={`${field} min-h-24`}
                value={text}
                maxLength={LIMITS.body}
                onChange={(e) => setText(e.target.value)}
                placeholder="A few words, or a whole pasted recipe."
              />
            </div>
          </>
        )}

        {tab === "pdf" && (
          <>
            <input
              type="file"
              accept="application/pdf,.pdf,.pptx,.ppt,.key,.odp"
              className="sr-only"
              id="share-pdf"
              onChange={(e) => pickPdf(e.target.files?.[0] ?? null)}
            />
            <label
              htmlFor="share-pdf"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/20 px-4 py-7 text-center text-sm text-cream/70 hover:border-gold/60 hover:text-cream"
            >
              <Icon name="slides" className="h-6 w-6 text-gold-300" />
              {pdf ? <span className="font-semibold text-cream">{pdf.name}</span> : "Choose a PDF"}
              <span className="text-xs text-cream/45">Up to 25 MB · everyone sees the page you&apos;re on</span>
            </label>
            <p className="text-xs text-cream/55">
              PowerPoint, Keynote or Google Slides? Export as PDF to show it here, or share its link under Link.
            </p>
          </>
        )}

        {tab === "photo" && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id="share-photo"
              onChange={(e) => pickPhoto(e.target.files?.[0] ?? null)}
            />
            {preview ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                <img src={preview} alt="Photo to share" className="max-h-56 w-full rounded-xl bg-black/30 object-contain" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute right-2 bottom-2 rounded-full bg-pine-950/80 px-3 py-1 text-xs font-semibold text-cream"
                >
                  Change
                </button>
              </div>
            ) : (
              <label
                htmlFor="share-photo"
                className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/20 px-4 py-8 text-center text-sm text-cream/70 hover:border-gold/60 hover:text-cream"
              >
                <Icon name="image" className="h-6 w-6 text-gold-300" />
                Take or choose a photo of a recipe card
                <span className="text-xs text-cream/45">JPEG, PNG or WebP · up to 4 MB</span>
              </label>
            )}
            <div>
              <label className={label} htmlFor="share-caption">
                Caption (optional)
              </label>
              <input id="share-caption" className={field} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            </div>
          </>
        )}
        <p className="text-xs text-cream/45">Everyone at the party sees this, and it stays on the invitation afterwards.</p>
        {error && (
          <p role="alert" className="rounded-xl bg-berry/30 px-3 py-2 text-sm text-cream">
            {error}
          </p>
        )}
      </div>

      <div className="flex gap-2 border-t border-white/10 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <button type="button" onClick={onCancel} className="btn btn-sm btn-ghost-light flex-1">
          Cancel
        </button>
        <button type="submit" disabled={busy} className="btn btn-sm btn-gold flex-[2]">
          {busy ? (progress ?? "Sharing…") : "Share with everyone"}
        </button>
      </div>
    </form>
  );
}
