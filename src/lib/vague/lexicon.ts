// Vague terms from SPEC section 7 (based on ISO/IEC/IEEE 29148, NASA ARM and QuARS).
// Each term is a regex fragment covering its inflections. A space matches any whitespace.

export const LEXICON = [
  {
    category: "Style",
    reason: "A matter of taste, so it means something different to everyone.",
    question: "Can you share 2–3 examples whose look you like?",
    terms: [
      "modern(?:i[sz]ed?)?", "clean(?:er|est|ly)?", "sleek(?:er|est)?", "polished",
      "minimalis(?:tic|t|m)", "attractive(?:ly)?", "beautiful(?:ly)?",
      "professional(?:ly)?", "trend(?:y|ier|iest)", "elegant(?:ly)?",
    ],
  },
  {
    category: "Simplicity",
    reason: "Doesn't say what a user must be able to do.",
    question: "Which tasks must a first-time user complete without help?",
    terms: [
      "simpl(?:er|est|e|y)", "basic(?:ally|s)?", "eas(?:y|ier|iest|ily)", "intuitive(?:ly)?",
      "user[ -]?friendly", "straight[ -]?forward", "uncluttered",
    ],
  },
  {
    category: "Speed or time",
    reason: "Gives no date.",
    question: "What exact date do you need it live, and is that date fixed?",
    terms: [
      "as soon as possible", "asap", "quick turn[ -]?around", "quick(?:ly|er|est)?",
      "fast(?:er|est)?", "urgent(?:ly)?", "soon(?:er|est)?",
    ],
  },
  {
    category: "Performance",
    reason: "Has no target that can be measured.",
    question: "Is there a target, e.g. page load under 2 seconds on mobile?",
    terms: [
      "light[ -]?weight", "fast[ -]loading", "snapp(?:y|ier|iest)", "scalab(?:le|ility)",
    ],
  },
  {
    category: "Performance",
    reason: "Could mean fitting every screen size, or reacting quickly.",
    question: "By responsive, do you mean it must work on phones and tablets, load fast, or both?",
    terms: ["responsive(?:ness)?"],
  },
  {
    category: "Quantity",
    reason: "Doesn't say how many, or which ones.",
    question: "Can you list every item you need?",
    terms: ["some", "a few", "several", "etc\\.?", "and more(?! than)", "various"],
  },
  {
    category: "Hedges",
    reason: "Unclear whether this is required.",
    question: "Is this required for launch, or optional?",
    terms: [
      "maybe", "possibly", "probably", "if possible", "nice[ -]to[ -]have", "should be able to",
      "flexib(?:le|ility)",
    ],
  },
];
