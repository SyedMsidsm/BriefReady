// Reads the text out of a file, in the browser. The file is never uploaded (SPEC F21).
export const MAX_FILE_CHARS = 15_000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const WRONG_FILE = "BriefReady reads PDF, Word (.docx) and text files up to 5 MB.";
const NO_TEXT = "This file has no selectable text. Copy the text in, or type the key parts.";

type Found = { text: string; kind: "PDF" | "Word" | "Text"; pages?: number };
export type Upload = Found | { problem: string };

// The readers are large, so they load only when someone picks a file.
async function readPdf(data: ArrayBuffer): Promise<Found> {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;
  }
  const task = pdf.getDocument({ data: new Uint8Array(data) });
  try {
    const document = await task.promise;
    let text = "";
    for (let number = 1; number <= document.numPages; number++) {
      const { items } = await (await document.getPage(number)).getTextContent();
      text += items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("") + "\n";
    }
    return { kind: "PDF", text, pages: document.numPages };
  } finally {
    await task.destroy();
  }
}

async function readWord(data: ArrayBuffer): Promise<Found> {
  const { default: mammoth } = await import("mammoth");
  // The browser build reads `arrayBuffer`; the Node build, used by the tests, reads `buffer`.
  const { value } = await mammoth.extractRawText({ arrayBuffer: data, buffer: data as unknown as Buffer });
  return { kind: "Word", text: value };
}

export async function readUpload(file: File): Promise<Upload> {
  if (file.size > MAX_FILE_BYTES) return { problem: WRONG_FILE };
  const name = file.name.toLowerCase();
  try {
    const data = await file.arrayBuffer();
    // The type comes from the first bytes, so a renamed program is turned away.
    const start = String.fromCharCode(...new Uint8Array(data.slice(0, 5)));
    const bytes = new Uint8Array(data);
    // Windows "Unicode" text is UTF-16: it announces itself in two bytes, and is full of zeros.
    const utf16 =
      bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "";
    let found: Found;
    if (start === "%PDF-") found = await readPdf(data);
    else if (start.startsWith("PK\u0003\u0004") && name.endsWith(".docx")) found = await readWord(data);
    else if (/\.(txt|md)$/.test(name) && (utf16 || !bytes.includes(0))) {
      found = { kind: "Text", text: new TextDecoder(utf16 || "utf-8").decode(bytes) };
    } else return { problem: WRONG_FILE };

    const text = found.text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (!text) return { problem: NO_TEXT };
    // Never cut off silently: the user chooses which part matters.
    if (text.length > MAX_FILE_CHARS) {
      return {
        problem: `This file has ${text.length.toLocaleString("en")} characters; the limit is 15,000. Paste the section that describes the project.`,
      };
    }
    return { ...found, text };
  } catch {
    return { problem: "This file couldn't be read. Copy the text in instead." };
  }
}
