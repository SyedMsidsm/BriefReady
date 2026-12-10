import { describe, expect, test } from "vitest";
import { mask } from "../../src/lib/mask";

describe("hides contact details", () => {
  test.each([
    ["priya.k+work@studio.co.in", "[email]"],
    ["JOHN@EXAMPLE.COM", "[email]"],
    ["https://example.com/brief?id=12", "[link]"],
    ["HTTP://EXAMPLE.COM", "[link]"],
    ["www.mybakery.in", "[link]"],
    ["mybakery.com/menu", "[link]"],
    ["wa.me/919876543210", "[link]"],
    ["+91 98765 43210", "[phone]"],
    ["+91-9876543210", "[phone]"],
    ["9876543210", "[phone]"],
    ["98765-43210", "[phone]"],
    ["(555) 123-4567", "[phone]"],
    ["555.123.4567", "[phone]"],
    ["+44 20 7946 0958", "[phone]"],
    ["080-23456789", "[phone]"],
  ])("%s", (value, tag) => {
    expect(mask(`Contact: ${value}.`).text).toBe(`Contact: ${tag}.`);
  });

  test("a number stuck to punctuation is still hidden", () => {
    expect(mask("Ph.9876543210 or mob-9876543210").text).toBe("Ph.[phone] or mob-[phone]");
  });

  test("reports what was hidden, and keeps the rest of the sentence", () => {
    expect(mask("Mail me at a@b.com or call 9876543210, see https://b.com.")).toEqual({
      text: "Mail me at [email] or call [phone], see [link].",
      masked: [
        { kind: "email", value: "a@b.com" },
        { kind: "link", value: "https://b.com" },
        { kind: "phone", value: "9876543210" },
      ],
    });
  });
});

describe("leaves project details alone", () => {
  test.each([
    "Budget is $1,500 to $2,000.",
    "Budget: Rs 60000-80000",
    "Budget 70000 - 90000 total",
    "We can pay ₹9876543210",
    "INR 9000000000 valuation",
    "Launch on 2026-12-10 or 10/12/2026.",
    "We need 3-4 pages, maybe 5.",
    "Build it with Node.js, Next.js and ASP.NET.",
    "Add filters, e.g. price, i.e. low to high.",
    "Banner size 1920x1080, order #123456.",
    "Open 9.00-18.00.Closed Sunday.",
  ])("%s", (text) => {
    expect(mask(text)).toEqual({ text, masked: [] });
  });
});
