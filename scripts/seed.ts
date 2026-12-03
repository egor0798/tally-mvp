import "./env";

/**
 * Creates a demo account with two example forms and some responses.
 * Idempotent: does nothing if the demo user already exists.
 *
 * Demo credentials (override with DEMO_EMAIL / DEMO_PASSWORD env vars):
 *   email:    demo@example.com
 *   password: demo-forms-2026
 */
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@example.com";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo-forms-2026";

async function main() {
  const { getDbHolder, users, forms, submissions } = await import("../src/db");
  const { eq } = await import("drizzle-orm");
  const bcrypt = (await import("bcryptjs")).default;
  const { DEFAULT_SETTINGS } = await import("../src/lib/fields");
  const { newSlug } = await import("../src/lib/slug");

  const holder = getDbHolder();
  const db = holder.db;

  const existing = await db.query.users.findFirst({ where: eq(users.email, DEMO_EMAIL) });
  if (existing) {
    console.log("✓ demo user already exists, skipping seed");
    await holder.close();
    return;
  }

  const [user] = await db
    .insert(users)
    .values({ email: DEMO_EMAIL, name: "Demo User", passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10) })
    .returning();

  const [feedback] = await db
    .insert(forms)
    .values({
      userId: user.id,
      slug: newSlug(),
      title: "Customer feedback",
      description: "Help us improve — this takes about a minute.",
      published: true,
      settings: { ...DEFAULT_SETTINGS, thankYouTitle: "Thank you! 🙌", thankYouMessage: "We read every response." },
      fields: [
        { id: "name", type: "short_text", label: "What's your name?", required: false },
        { id: "email", type: "email", label: "Email", required: true, description: "We'll only use it to follow up." },
        {
          id: "plan",
          type: "multiple_choice",
          label: "How do you use the product?",
          required: true,
          options: ["Personal projects", "At work", "Just exploring"],
        },
        {
          id: "features",
          type: "checkboxes",
          label: "Which features do you use?",
          required: false,
          options: ["Form editor", "Public links", "Responses table", "CSV export"],
        },
        { id: "rating", type: "rating", label: "How would you rate your experience?", required: true },
        { id: "nps", type: "linear_scale", label: "How likely are you to recommend us to a friend?", required: false },
        { id: "comment", type: "long_text", label: "Anything else you'd like to tell us?", required: false },
      ],
    })
    .returning();

  await db.insert(forms).values({
    userId: user.id,
    slug: newSlug(),
    title: "Workshop registration",
    description: "Draft form — not published yet.",
    published: false,
    settings: DEFAULT_SETTINGS,
    fields: [
      { id: "full_name", type: "short_text", label: "Full name", required: true },
      { id: "work_email", type: "email", label: "Work email", required: true },
      { id: "session", type: "dropdown", label: "Preferred session", required: true, options: ["Morning", "Afternoon"] },
      { id: "date", type: "date", label: "Date you can attend", required: false },
    ],
  });

  const sample = [
    { name: "Alice", email: "alice@example.com", plan: "At work", features: ["Form editor", "CSV export"], rating: 5, nps: 9, comment: "Love how fast it is to build a form." },
    { name: "Bob", email: "bob@example.com", plan: "Personal projects", features: ["Public links"], rating: 4, nps: 8, comment: null },
    { name: null, email: "carol@example.com", plan: "Just exploring", features: null, rating: 3, nps: 6, comment: "Would like conditional logic." },
    { name: "Dan", email: "dan@example.com", plan: "At work", features: ["Form editor", "Responses table", "CSV export"], rating: 5, nps: 10, comment: null },
  ];
  await db.insert(submissions).values(
    sample.map((answers, i) => ({
      formId: feedback.id,
      answers,
      createdAt: new Date(Date.now() - (sample.length - i) * 3600_000 * 7),
    })),
  );

  console.log(`✓ seeded demo user ${DEMO_EMAIL}`);
  await holder.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
