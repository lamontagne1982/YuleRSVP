import { Fragment, type ReactNode } from "react";

/**
 * v6.24: the invitation note's small formatting set. Stored as plain text with a few marks:
 *   **bold**   *italic*   "- " at the start of a line for a bulleted list   [words](https://link)
 * Nothing else. No HTML is ever stored or shown: the text is split into pieces and each piece is
 * rendered as text, so a guest can never be shown markup from the note. Links must start with https://.
 * Cards saved before v6.24 have message_format 'plain' and render exactly as before.
 */
export type MessageFormat = "plain" | "basic";

type Inline = { t: "text"; v: string } | { t: "b"; c: Inline[] } | { t: "i"; c: Inline[] } | { t: "a"; href: string; c: Inline[] };
type Block = { t: "p"; lines: Inline[][] } | { t: "ul"; items: Inline[][] };

const LINK = /\[([^\]\n]{1,200})\]\((https:\/\/[^\s)]{1,500})\)/;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let rest = s;
  while (rest) {
    const link = LINK.exec(rest);
    const bold = /\*\*([^*\n]+?)\*\*/.exec(rest);
    const ital = /(^|[^*])\*([^*\n]+?)\*(?!\*)/.exec(rest);
    const cands = [
      link ? { i: link.index, kind: "a" as const, m: link } : null,
      bold ? { i: bold.index, kind: "b" as const, m: bold } : null,
      ital ? { i: ital.index + ital[1].length, kind: "i" as const, m: ital } : null,
    ].filter(Boolean) as { i: number; kind: "a" | "b" | "i"; m: RegExpExecArray }[];
    if (!cands.length) {
      out.push({ t: "text", v: rest });
      break;
    }
    cands.sort((x, y) => x.i - y.i);
    const c = cands[0];
    if (c.i > 0) out.push({ t: "text", v: rest.slice(0, c.i) });
    if (c.kind === "a") {
      out.push({ t: "a", href: c.m[2], c: parseInline(c.m[1]) });
      rest = rest.slice(c.i + c.m[0].length);
    } else if (c.kind === "b") {
      out.push({ t: "b", c: parseInline(c.m[1]) });
      rest = rest.slice(c.i + c.m[0].length);
    } else {
      out.push({ t: "i", c: parseInline(c.m[2]) });
      rest = rest.slice(c.i + c.m[0].length - c.m[1].length);
    }
  }
  return out;
}

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const li = /^\s*[-•]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (li) {
      if (last?.t === "ul") last.items.push(parseInline(li[1]));
      else blocks.push({ t: "ul", items: [parseInline(li[1])] });
    } else if (!line.trim()) {
      blocks.push({ t: "p", lines: [] });
    } else if (last?.t === "p" && last.lines.length > 0) {
      last.lines.push(parseInline(line));
    } else {
      blocks.push({ t: "p", lines: [parseInline(line)] });
    }
  }
  return blocks.filter((b) => (b.t === "p" ? b.lines.length > 0 : b.items.length > 0));
}

function renderInline(xs: Inline[], linkClass: string): ReactNode {
  return xs.map((x, i) =>
    x.t === "text" ? (
      <Fragment key={i}>{x.v}</Fragment>
    ) : x.t === "b" ? (
      <strong key={i} className="font-semibold">{renderInline(x.c, linkClass)}</strong>
    ) : x.t === "i" ? (
      <em key={i}>{renderInline(x.c, linkClass)}</em>
    ) : (
      <a key={i} href={x.href} target="_blank" rel="noopener nofollow noreferrer" className={linkClass}>
        {renderInline(x.c, linkClass)}
      </a>
    ),
  );
}

/** The note as React. Plain notes keep their line breaks, exactly as before v6.24. */
export function RichText({ text, format, className = "", linkClass = "font-semibold text-berry underline" }: { text: string; format: MessageFormat | null | undefined; className?: string; linkClass?: string }) {
  if (format !== "basic") return <span className={"whitespace-pre-wrap " + className}>{text}</span>;
  return (
    <span className={"block " + className} data-rich="">
      {parseBlocks(text).map((b, i) =>
        b.t === "ul" ? (
          <ul key={i} className="my-1 list-disc pl-5">
            {b.items.map((it, j) => (
              <li key={j}>{renderInline(it, linkClass)}</li>
            ))}
          </ul>
        ) : (
          <span key={i} className="block [&+span]:mt-2">
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {renderInline(l, linkClass)}
              </Fragment>
            ))}
          </span>
        ),
      )}
    </span>
  );
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inlineHtml(xs: Inline[], linkColor: string): string {
  return xs
    .map((x) =>
      x.t === "text" ? esc(x.v) : x.t === "b" ? "<strong>" + inlineHtml(x.c, linkColor) + "</strong>" : x.t === "i" ? "<em>" + inlineHtml(x.c, linkColor) + "</em>" : '<a href="' + esc(x.href) + '" style="color:' + linkColor + ';" rel="noopener nofollow">' + inlineHtml(x.c, linkColor) + "</a>",
    )
    .join("");
}

/** For emails: escaped HTML (plain notes: escaped text with <br>). */
export function richHtml(text: string, format: MessageFormat | null | undefined, linkColor = "#7a1f1f"): string {
  if (format !== "basic") return esc(text).replace(/\n/g, "<br>");
  return parseBlocks(text)
    .map((b) =>
      b.t === "ul"
        ? '<ul style="margin:4px 0;padding-left:20px;">' + b.items.map((it) => "<li>" + inlineHtml(it, linkColor) + "</li>").join("") + "</ul>"
        : "<div>" + b.lines.map((l) => inlineHtml(l, linkColor)).join("<br>") + "</div>",
    )
    .join("");
}

function inlinePlain(xs: Inline[]): string {
  return xs.map((x) => (x.t === "text" ? x.v : x.t === "a" ? inlinePlain(x.c) + " (" + x.href + ")" : inlinePlain(x.c))).join("");
}

/** For plain-text emails: the marks removed, links written out. */
export function richPlain(text: string, format: MessageFormat | null | undefined): string {
  if (format !== "basic") return text;
  return parseBlocks(text)
    .map((b) => (b.t === "ul" ? b.items.map((it) => "• " + inlinePlain(it)).join("\n") : b.lines.map(inlinePlain).join("\n")))
    .join("\n\n");
}
