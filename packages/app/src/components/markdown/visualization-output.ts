import { fromMarkdown } from "mdast-util-from-markdown";
import type { Nodes } from "mdast";
import { classifyAssistantFileLink } from "@/assistant-file-links/parse";

/** Desktop clients cannot render the hosted visualize protocol; retain its artifact as one file link. */
export function normalizeVisualizationOutputs(source: string, workspaceRoot?: string): string {
  if (!source.includes("visualize")) return source;
  const protectedRanges: { start: number; end: number }[] = [];
  function visit(node: Nodes) {
    if (["code", "inlineCode", "html", "link", "image", "definition"].includes(node.type)) {
      if (node.position)
        protectedRanges.push({
          start: node.position.start.offset!,
          end: node.position.end.offset!,
        });
    } else if ("children" in node) node.children.forEach(visit);
  }
  visit(fromMarkdown(source));
  return source.replace(/visualize([^]*?)/g, (raw, json: string, offset: number) => {
    if (protectedRanges.some(({ start, end }) => offset >= start && offset < end)) return raw;
    let value: unknown;
    try {
      value = JSON.parse(json);
    } catch {
      return raw;
    }
    if (!value || typeof value !== "object" || !("path" in value) || typeof value.path !== "string")
      return raw;
    // Some transcripts already contain Markdown links inserted into the path string.
    // Undo only lossless links whose label and destination agree, never arbitrary link labels.
    const path = value.path.replace(
      /\[([^\]\n]+)\]\((?:<([^>\n]+)>|([^()\n]+))\)/g,
      (link: string, label: string, angle: string | undefined, href: string | undefined) =>
        label === (angle ?? href) ? label : link,
    );
    if (!path || /[<>\r\n]/.test(path) || path.includes("](")) return raw;
    const classification = classifyAssistantFileLink(path, { explicitLink: true, workspaceRoot });
    if (classification?.kind !== "directFile") return raw;
    const target = path.startsWith("file:") ? classification.target.path : path;
    const label = (target.split(/[\\/]/).at(-1) || target).replace(/[\\`*_[\]<>]/g, "\\$&");
    try {
      return `[${label}](<${encodeURI(target).replace(/#/g, "%23").replace(/\?/g, "%3F")}>)`;
    } catch {
      return raw;
    }
  });
}
