import { useState } from "react";
import { Copy } from "lucide-react";
import { Btn } from "@zoer/plugin-ui/controls";

/** Copyable chat instructions. Only names, IDs and folders: no site content or credentials. */
export default function ChatInstructions({ text, label = "Chat instructions", open = false }: { text: string; label?: string; open?: boolean }) {
  const [copied, setCopied] = useState(""), [error, setError] = useState("");
  async function copy() {
    setError(""); setCopied("");
    try { await navigator.clipboard.writeText(text); setCopied("Copied. Paste it into a chat with @wordpress."); }
    catch { setError("Copying is blocked here. Select the text and copy it."); }
  }
  return <details open={open} className="min-w-0 rounded-lg border border-border-default p-3 text-sm">
    <summary data-zoer-disclosure="" className="cursor-pointer font-medium text-text-heading">{label}</summary>
    <pre aria-label={label} className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-surface-secondary p-2 text-xs">{text}</pre>
    <div className="mt-2 flex flex-wrap items-center gap-2"><Btn size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => void copy()}>Copy chat instructions</Btn>
      {copied && <span role="status" className="text-xs text-status-success">{copied}</span>}{error && <span role="alert" className="text-xs text-status-error">{error}</span>}</div>
  </details>;
}
