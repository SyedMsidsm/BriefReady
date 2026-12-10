import { expect, test } from "vitest";
import { EXAMPLES } from "../../src/lib/examples";
import { isLikelyEnglish } from "../../src/lib/language";

test.each([
  ...EXAMPLES.map((e) => e.text),
  "Booking page, payment, gallery, contact form, login, admin dashboard.",
  "We are Café del Mar and need a menu for our restaurant.",
])("accepts English: %s", (text) => {
  expect(isLikelyEnglish(text)).toBe(true);
});

test.each([
  "Necesito una página web para mi panadería con un formulario de contacto y los precios que tenemos.",
  "Nous avons besoin d'un site pour notre boulangerie avec une page de contact et des photos.",
  "Ich brauche eine Webseite für mein Geschäft mit einem Kontaktformular und der Preisliste.",
  "मुझे अपनी बेकरी के लिए एक वेबसाइट चाहिए जिसमें संपर्क फ़ॉर्म हो।",
])("turns away other languages: %s", (text) => {
  expect(isLikelyEnglish(text)).toBe(false);
});
