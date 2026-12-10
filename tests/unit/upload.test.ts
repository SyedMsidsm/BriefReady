import JSZip from "jszip";
import { describe, expect, test } from "vitest";
import { readUpload } from "../../src/lib/upload";

const words = "We need a website with a contact form.";

/** A one-page PDF. With no text it is like a scan: nothing to select. */
function pdf(text: string) {
  const content = text ? `BT /F1 12 Tf 20 100 Td (${text}) Tj ET` : "";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const table = offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("");
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new File([out], "brief.pdf");
}

async function docx(text: string) {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    "word/document.xml",
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return new File([await zip.generateAsync({ type: "arraybuffer" })], "brief.docx");
}

describe("reads the text from", () => {
  test("a PDF", async () => {
    expect(await readUpload(pdf(words))).toEqual({ kind: "PDF", pages: 1, text: words });
  });

  test("a Word file", async () => {
    expect(await readUpload(await docx(words))).toEqual({ kind: "Word", text: words });
  });

  test.each(["brief.txt", "brief.md"])("%s", async (name) => {
    expect(await readUpload(new File([words], name))).toEqual({ kind: "Text", text: words });
  });
});

describe("turns away", () => {
  const problem = async (file: File) => {
    const result = await readUpload(file);
    return "problem" in result ? result.problem : "accepted";
  };

  test("a scanned PDF", async () => {
    expect(await problem(pdf(""))).toMatch("no selectable text");
  });

  test.each(["setup.pdf", "setup.txt", "setup.docx"])("a program renamed to %s", async (name) => {
    expect(await problem(new File([new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0])], name))).toMatch("BriefReady reads");
  });

  test("a file over 5 MB", async () => {
    expect(await problem(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.txt"))).toMatch("BriefReady reads");
  });

  test("too much text, without cutting it off", async () => {
    expect(await problem(new File(["a".repeat(20_000)], "long.txt"))).toBe(
      "This file has 20,000 characters; the limit is 15,000. Paste the section that describes the project.",
    );
  });

  test("a damaged PDF", async () => {
    expect(await problem(new File(["%PDF-1.4 nothing here"], "broken.pdf"))).toMatch("couldn't be read");
  });
});
