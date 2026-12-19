export interface PrinterCandidate {
  id: string;
  name: string;
  role: string;
  active?: boolean;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function editDistanceAtMostOne(left: string, right: string): boolean {
  if (Math.abs(left.length - right.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (left.length > right.length) i += 1;
    else if (right.length > left.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + Number(i < left.length || j < right.length) <= 1;
}

/** Returns a printer only when the text identifies exactly one active printer.
 * A one-character typo is accepted only for a token of at least four chars. */
export function findUniquePrinterMatch<T extends PrinterCandidate>(
  text: string,
  users: T[],
): T | undefined {
  const mention = normalize(text.split("@").pop() ?? "");
  const active = users.filter(
    (u) => u.active !== false && u.role === "PRINTER",
  );
  const full = active.filter((u) => normalize(u.name) === mention);
  if (full.length) return full.length === 1 ? full[0] : undefined;
  const name = mention.replace(/^tho(?: in)?(?: |$)/, "").trim();
  if (name.length < 3) return;
  const exact = active.filter((u) =>
    (" " + normalize(u.name) + " ").includes(" " + name + " "),
  );
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  if (name.includes(" ") || name.length < 4) return;
  const candidates = active.filter((u) =>
    normalize(u.name)
      .split(" ")
      .some((token) => token.length >= 4 && editDistanceAtMostOne(token, name)),
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}
