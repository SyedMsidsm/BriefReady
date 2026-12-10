// Hides contact details in the browser, before any text is sent (SPEC F3).
// Names and company names are not detected.

export type MaskKind = "email" | "link" | "phone";
export interface Masked {
  kind: MaskKind;
  value: string;
}

const email = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;

// Anything starting http(s):// or www., or a bare domain with a common ending.
// Endings are lower case only, so "ASP.NET" and "Node.js" are left alone.
// shortcut: "socket.io" counts as a link; add an allow-list if real requests need it.
const link =
  /\b(?:(?:[Hh][Tt][Tt][Pp][Ss]?:\/\/|[Ww]{3}\.)[^\s<>()"']*[^\s<>()"'.,;:!?]|(?:[A-Za-z0-9-]+\.)+(?:com|net|org|in|io|co|ai|app|dev|me|info|biz|shop|store|online|site|tech|xyz|uk|us|ca|au|de|fr|nl|ie|ch|se|dk|pl|br|jp|sg|ae|nz|za|pk|bd|lk|np|eu|edu|gov)\b(?:\/(?:[^\s<>()"']*[^\s<>()"'.,;:!?])?)?)/g;

const phone = new RegExp(
  [
    // not glued to other text or numbers, and not money
    String.raw`(?<![\w+]|\d[.,-])(?<!(?:[$₹€£]|\b(?:Rs\.?|INR|USD))\s?)`,
    "(?:",
    [
      String.raw`\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d(?:[\s.-]?\d){6,11}`, // +91 98765 43210
      String.raw`\(\d{2,5}\)\s?\d{3,4}[\s.-]?\d{3,4}`, // (555) 123-4567, (022) 2345 6789
      String.raw`\d{3}[\s.-]?\d{3}[\s.-]?\d{4}`, // 555-123-4567
      String.raw`[6-9]\d{4}[\s-]?\d{5}`, // 98765 43210
      String.raw`0\d{2,4}[\s-](?:\d{6,8}|\d{3,4}[\s-]\d{3,4})`, // 080-12345678, 020 7946 0958
    ].join("|"),
    ")",
    String.raw`(?![\w-]|[.,]\d)`,
  ].join(""),
  "gi",
);

// "60000-80000" has the shape of a mobile number but is a budget range.
const roundRange = /^\d{3}00\s?-?\s?\d{3}00$/;

/** Invisible characters, such as a PDF can leave behind. Tabs and line breaks are kept. */
export const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function mask(input: string): { text: string; masked: Masked[] } {
  const masked: Masked[] = [];
  const hide = (kind: MaskKind) => (value: string) => {
    if (kind === "phone" && roundRange.test(value)) return value;
    masked.push({ kind, value });
    return `[${kind}]`;
  };
  // Emails first: they contain a domain. Links before phones: they can contain digits.
  // Control characters go first, so positions in the sent text match what the screen shows.
  const text = input
    .replace(CONTROL_CHARS, "")
    .replace(email, hide("email"))
    .replace(link, hide("link"))
    .replace(phone, hide("phone"));
  return { text, masked };
}
