import Link from "next/link";
import { DOS_UI } from "@/lib/design/tokens";

/** the door to "You & {name}" (money re-cut part 4) — drawn above the detail
 *  pages that still hold Pay, the classes and the stats, until parts 5–7 make
 *  "You & {name}" the page those cards open. */
export function YouAndLink({ href, label }: { href: string; label: string }) {
  return (
    <div style={{ maxWidth: 430, margin: "0 auto", padding: "10px var(--dos-gutter) 0", boxSizing: "border-box", fontFamily: DOS_UI }}>
      <Link
        href={href}
        data-testid="youand-link"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 44, padding: "0 14px", borderRadius: 14, background: "var(--card)", border: "1.5px solid var(--el)", color: "var(--text)", fontSize: 12.5, fontWeight: 900, textDecoration: "none", boxSizing: "border-box" }}
      >
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
