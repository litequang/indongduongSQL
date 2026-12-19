export interface ParsedOrderPrompt {
  quantity?: number;
  paperType?: string;
  paperGsm?: string;
  paperWidth?: string;
  paperHeight?: string;
  printerName?: string;
  color?: string;
  plateType?: "NEW" | "OLD" | "UNKNOWN" | "NONE";
  plateNote?: string;
  note?: string;
  sapoCode?: string;
  tags?: string[];
}

export interface ParseOptions {
  paperTypes?: string[];
  defaultGsmList?: string[];
}

/**
 * Super-fast and intelligent production order text parser.
 * Supports standard and dynamic workshop paper types (Kraft, OP, MG, Fort, Duplex, BB, Ivory, Couche, etc.),
 * dynamic GSMs (58, 250, 70, 60, 300, etc.), Sapo codes, tags, dimensions, quantities, and printer mentions.
 */
export function parseQuickOrderText(
  text: string,
  options?: ParseOptions,
): ParsedOrderPrompt {
  if (!text || !text.trim()) return {};

  const clean = text.trim();
  const lower = clean.toLowerCase();
  const result: ParsedOrderPrompt = {};

  // 1. Parse Tags & Sapo Codes (e.g. #SAPO-0198, #banhmi, sapo: SAPO-9821, tag: Bánh mì chả)
  const tags: string[] = [];
  const hashtagMatches = clean.match(/#([a-zA-Z0-9_\u00C0-\u1EF9-]+)/g);
  if (hashtagMatches) {
    hashtagMatches.forEach((tag) => {
      const cleanTag = tag.replace("#", "").trim();
      if (/^sapo[-_]?[0-9]+/i.test(cleanTag) && !result.sapoCode) {
        result.sapoCode = cleanTag.toUpperCase();
      }
      tags.push(cleanTag);
    });
  }

  const sapoDirectMatch = clean.match(
    /(?:sapo|mã\s*đơn|mã\s*sapo)[:\s]+([a-zA-Z0-9_-]+)/i,
  );
  if (sapoDirectMatch) {
    result.sapoCode = sapoDirectMatch[1].trim().toUpperCase();
    if (!tags.includes(result.sapoCode)) {
      tags.push(result.sapoCode);
    }
  }

  if (tags.length > 0) {
    result.tags = tags;
  }

  // 2. Parse Printer Mention (@Thợ in Thiện, @Thiện, @Bố Vinh, @Vinh, @Nguyễn Đức Thiện...)
  const mentionMatch = clean.match(/@([^\n,;#@]+)/u);
  if (mentionMatch)
    result.printerName = mentionMatch[1]
      .trim()
      .split(
        /\s+(?=\d+(?:[.,]\d+)?\s*(?:tờ|x|×)|kẽm\s|màu\s|duplex|bb\d|kraft|sapo)/iu,
      )[0];

  // 3. Parse Dimensions / Khổ giấy (e.g. 25x48, 27.5x46, 27,5 x 50, 30 × 44, 30*44, 25 x 48 cm)
  const sizeMatch = clean.match(
    /(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)/i,
  );
  if (sizeMatch) {
    result.paperWidth = sizeMatch[1].replace(",", ".");
    result.paperHeight = sizeMatch[2].replace(",", ".");
  }

  // 4. Parse Paper Type (Dynamic + Standard: Duplex, BB, Kraft, OP, MG, Fort, Ivory, Couche, Bristol, etc.)
  const knownPaperTypes =
    options?.paperTypes && options.paperTypes.length > 0
      ? options.paperTypes
      : [
          "Kraft",
          "OP",
          "MG",
          "Fort",
          "Duplex",
          "BB",
          "Ivory",
          "Couche",
          "Bristol",
          "Decal",
        ];

  // Check in reverse or exact matching
  for (const pType of knownPaperTypes) {
    if (pType === "Khác" || pType === "ALL") continue;
    // Word boundary or alphanumeric combination check (e.g. "duplex 250", "BB 58", "bb58", "duplex250")
    const escaped = pType.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(
      `(?:\\b|(?<=\\s))${escaped}(?:\\b|(?=\\d)|(?=\\s))`,
      "i",
    );
    if (regex.test(clean)) {
      result.paperType = pType;
      break;
    }
  }

  // Generic fallback if not matched yet
  if (!result.paperType) {
    if (/\bduplex\b/i.test(clean) || /duplex\d+/i.test(clean)) {
      result.paperType = "Duplex";
    } else if (/\bbb\b/i.test(clean) || /bb\d+/i.test(clean)) {
      result.paperType = "BB";
    } else if (/kraft/i.test(clean) || /kraft\d+/i.test(clean)) {
      result.paperType = "Kraft";
    } else if (/\bop\b/i.test(clean) || /op\d+/i.test(clean)) {
      result.paperType = "OP";
    } else if (/\bmg\b/i.test(clean) || /mg\d+/i.test(clean)) {
      result.paperType = "MG";
    } else if (/fort|ford/i.test(clean) || /fort\d+/i.test(clean)) {
      result.paperType = "Fort";
    } else if (/ivory/i.test(clean) || /ivory\d+/i.test(clean)) {
      result.paperType = "Ivory";
    } else if (/couche/i.test(clean)) {
      result.paperType = "Couche";
    } else if (/bristol/i.test(clean)) {
      result.paperType = "Bristol";
    }
  }

  // Mask unrelated numbers without shifting the position of the order title.
  const blank = (token: string) => " ".repeat(token.length);
  const numbers = clean
    .replace(/#[^\s,;]+|(?:sapo|mã\s*đơn)\s*[:_-]?\s*[\w-]+/giu, blank)
    .replace(/\d+(?:[.,]\d+)?\s*[x×*]\s*\d+(?:[.,]\d+)?/gi, blank)
    .replace(/(?<!\d)(?:\+84(?:[ .-]?\d){9}|0(?:[ .-]?\d){9})(?!\d)/g, blank)
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, blank);
  const sheets = numbers.match(
    /(?<![\p{L}\d])(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:tờ|to)(?!\p{L})/iu,
  );
  const technical = numbers.replace(
    /(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:tờ|to|túi|tui|sp|cái|pcs|bản|màu|hộp)(?!\p{L})/giu,
    blank,
  );
  const paper = result.paperType?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const combo =
    paper && technical.match(new RegExp(paper + "\\s*(\\d{2,3})(?!\\d)", "i"));
  const explicit =
    technical.match(
      /(?:định\s*lượng|dinh\s*luong|đl|dl|gsm)\s*[:=]?\s*(\d{2,3})(?!\d)/i,
    ) ?? technical.match(/\b(\d{2,3})\s*(?:gsm|g\b)/i);
  const defaults: Record<string, string> = {
    Kraft: "70",
    OP: "60",
    MG: "45",
    Fort: "70",
    Duplex: "250",
    BB: "58",
    Ivory: "250",
  };
  const gsm =
    explicit?.[1] ??
    (combo ? combo[1] : undefined) ??
    technical
      .match(/\b\d{2,3}\b/g)
      ?.find((n) => options?.defaultGsmList?.includes(n)) ??
    technical.match(
      /\b(40|45|50|52|55|58|60|65|70|75|80|90|100|115|120|140|150|160|180|200|230|250|280|300|350)\b/,
    )?.[1] ??
    defaults[result.paperType ?? ""];
  if (gsm) result.paperGsm = gsm;
  const bare = [
    ...technical.matchAll(
      /(?<![\p{L}\d.,])(\d{1,3}(?:[.,]\d{3})+|[1-9]\d{3,7})(?![\p{L}\d.,])/gu,
    ),
  ];
  const qtyMatch = sheets ?? (bare.length === 1 ? bare[0] : undefined);
  if (qtyMatch) {
    const count = Number(qtyMatch[1].replace(/[.,]/g, ""));
    if (count > 0 && count <= 1_000_000_000) result.quantity = count;
  }

  // 7. Parse Plate (Kẽm mới, kẽm cũ, kẽm cũ 5/2026, kẽm cũ ngày 12/02...)
  if (/kẽm\s*mới|kem\s*moi/i.test(clean)) {
    result.plateType = "NEW";
  } else if (/kẽm\s*cũ|kem\s*cu/i.test(clean)) {
    result.plateType = "OLD";
    const plateNoteMatch = clean.match(/(?:kẽm\s*cũ|kem\s*cu)\s*([^,\n.@#]+)/i);
    if (plateNoteMatch && plateNoteMatch[1].trim().length > 0) {
      result.plateNote = "Kẽm cũ " + plateNoteMatch[1].trim();
    } else {
      result.plateNote = "Kẽm cũ";
    }
  }

  // 8. Parse Color (Xanh, Nâu, Đỏ, Cam, Đen, Xanh lá, Vàng, Xanh + Nâu, 2 màu...)
  const colors: string[] = [];
  if (/(?<!\p{L})(?:xanh\s*lá|green)(?!\p{L})/iu.test(lower))
    colors.push("Xanh lá");
  else if (
    /(?<!\p{L})(?:xanh\s*dương|xanh\s*biển|xanh|blue)(?!\p{L})/iu.test(lower)
  )
    colors.push("Xanh");
  if (/(?<!\p{L})(?:nâu\s*cà\s*phê|nâu|brown)(?!\p{L})/iu.test(lower))
    colors.push("Nâu");
  if (/(?<!\p{L})(?:đỏ\s*tươi|đỏ|red)(?!\p{L})/iu.test(lower))
    colors.push("Đỏ");
  if (/(?<!\p{L})(?:cam|orange)(?!\p{L})/iu.test(lower)) colors.push("Cam");
  if (/(?<!\p{L})(?:đen|black)(?!\p{L})/iu.test(lower)) colors.push("Đen");
  if (/(?<!\p{L})(?:vàng\s*chanh|vàng|yellow)(?!\p{L})/iu.test(lower))
    colors.push("Vàng");
  if (/(?<!\p{L})(?:tím|purple)(?!\p{L})/iu.test(lower)) colors.push("Tím");
  if (/(?<!\p{L})(?:hồng|pink)(?!\p{L})/iu.test(lower)) colors.push("Hồng");

  if (colors.length > 0) {
    result.color = colors.join(" + ");
  } else if (/3\s*màu|ba\s*màu/i.test(lower)) {
    result.color = "3 màu";
  } else if (/2\s*màu|hai\s*màu/i.test(lower)) {
    result.color = "2 màu";
  } else if (/1\s*màu|một\s*màu/i.test(lower)) {
    result.color = "1 màu";
  }

  const prefix = clean
    .slice(
      0,
      Math.min(
        qtyMatch?.index ?? clean.length,
        sizeMatch?.index ?? clean.length,
        result.paperType
          ? lower.indexOf(result.paperType.toLowerCase())
          : clean.length,
        ...[...clean.matchAll(/[@#]|\bmỗi\s*m[àẫ]u/giu)].map((m) => m.index),
      ),
    )
    .replace(/[\s:–-]+$/u, "");
  if (prefix) result.note = prefix;
  return result;
}
