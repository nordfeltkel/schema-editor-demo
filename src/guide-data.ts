// Questions for the "Ask about this" guide. Answers are Kelli's own text from the
// Schema Editor case study on kellinordfelt.com and this repo's README.
import type { GuideItem, GuideTopic } from "./guide/guide";

export const ITEMS: GuideItem[] = [
  {
    id: "problem",
    q: "What problem was this solving?",
    a: "Data modeling meant hand-editing JSON or rigid database tools. The real threat wasn't beginner error. Experienced architects made technically valid choices (the wrong class, an inherited field, a near-duplicate name) that quietly broke ingestion and segmentation later.",
    tags: ["why", "json"],
  },
  {
    id: "confident",
    q: "What's a “confident mistake”?",
    a: "A schema that looks valid when you save it and breaks data downstream. Kelli designed the editor to stop them: technically valid choices like the wrong class, an inherited field or a near-duplicate name that quietly break ingestion and segmentation later.",
    tags: ["mistake", "error", "errors", "valid"],
  },
  {
    id: "persona",
    q: "Who uses it?",
    a: "Senior data architects modeling customer data for the whole organization, with dense schemas and little room for error.",
    tags: ["architect", "architects"],
  },
  {
    id: "opportunity",
    q: "Why does it matter to the business?",
    a: "Every other Experience Platform service builds on these schemas. Getting them right at creation reduces failed ingestions, failed audiences and the engineering time spent repairing them.",
  },
  {
    id: "role",
    q: "What was Kelli's role?",
    a: "Product design lead for the schema editor of an enterprise data platform, taken from 0 to general availability. She worked with 2 PMs (including a subject-matter expert) and backend and frontend engineers.",
    tags: ["designer", "team", "ga"],
  },
  {
    id: "validation",
    q: "Why is validation staged?",
    a: "Checking a schema against identity, ingestion and profile services took 5–10 seconds. Blocking every edit on that would freeze the UI or return false errors.\n\nInstead, validation is staged: safe defaults and a clear first choice (record vs. time-series data), field-level checks as you work, and system-level checks before publish.",
    tags: ["validate", "check", "checks", "slow", "latency"],
  },
  {
    id: "disclosure",
    q: "How does it stay usable when it's this dense?",
    a: "Progressive disclosure. Adobe-standard fields are read-only and marked as such; custom fields are editable. Advanced properties stay folded until needed, so the common path stays short without hiding power-user controls.",
    tags: ["dense", "complex", "simple", "progressive", "disclosure"],
  },
  {
    id: "change",
    q: "What would Kelli change?",
    a: "“Mixin” was technically accurate but confused almost everyone. She'd push harder to rename it “field group” before launch, which happened later.\n\nAnd analytics showed experts ignored pre-built templates in favor of building their own, so the roadmap shifted toward making custom field groups faster to create.",
    tags: ["mixin", "learned", "lesson", "template"],
  },
  {
    id: "path",
    q: "Why is the path to the selected field blue?",
    a: "In deep, repetitive structures (several objects contain status or primary), the highlighted path answers “which one is this?”",
    tags: ["tree", "line", "highlight", "selection"],
  },
  {
    id: "preview",
    q: "Why does a preview row appear while adding?",
    a: "People see exactly where the field will land and what it will be called before committing.",
    tags: ["ghost", "placeholder", "add", "untitled"],
  },
  {
    id: "locked",
    q: "Why are some fields locked?",
    a: "Standard fields stay consistent across schemas, so everything on them is read-only except the display name. Display names can always change because they're labels and not part of the data, so teams can use their own words without changing the shared standard.",
    tags: ["lock", "read-only", "standard", "rename", "display"],
  },
  {
    id: "namespace",
    q: "Why does the path start with the company's name?",
    a: "Custom fields live under the organization's namespace (for example _customerProfile.loyaltyTier). It mirrors how XDM keeps custom fields from colliding with standard ones. The tree hides the namespace; the Path always shows it.",
    tags: ["namespace", "tenant", "seaside", "underscore", "xdm"],
  },
  {
    id: "groups",
    q: "Why do new fields start in a custom field group?",
    a: "Standard field groups are locked. New fields start in a custom group, or a new one typed in place, so shared fields stay consistent and nobody has to leave the editor to set up a group first.",
    tags: ["field group", "group", "groups"],
  },
  {
    id: "undo",
    q: "Why Undo instead of a confirmation dialog?",
    a: "It keeps the flow fast while making mistakes cheap to reverse.",
    tags: ["remove", "delete", "confirm"],
  },
  {
    id: "mobile",
    q: "Why is this a tour on my phone?",
    a: "Schema work happens at a desk on a big screen, so the full editor is designed for desktop. On a phone you get this tour; the full editor still works if you choose Try the full editor, with its panels as sheets that slide up.",
    tags: ["mobile", "phone", "small", "tour"],
  },
  {
    id: "real",
    q: "Is this the real Adobe product?",
    a: "No. It's an independent rebuild of Kelli's Figma Make prototype as React code, matched to her Figma component spec and the interactions from her design walkthrough. It isn't affiliated with or endorsed by Adobe, and all data is sample data.",
    tags: ["adobe", "fake", "data", "prototype"],
  },
  {
    id: "mocked",
    q: "What's working and what's mocked?",
    a: "Working: the tree, search, filtering, selection, adding, renaming, removing and undo, new field groups, validation, copy path and JSON, save and cancel (kept in memory until you reload), keyboard navigation and the mobile layout.\n\nMocked: saving to a server, Advanced search, the union schema view, adding standard field groups, identities, relationships and the required-fields list.",
    tags: ["works", "functional", "fake"],
  },
  {
    id: "a11y",
    q: "Is it accessible?",
    a: "The tree follows the WAI-ARIA tree pattern with one tab stop and arrow-key navigation. Search and the pickers are ARIA comboboxes. Every icon button has a name, form errors are linked to their inputs with focus on the first problem, and motion turns off for people who prefer reduced motion.",
    tags: ["accessible", "aria", "screen reader"],
  },
  {
    id: "code",
    q: "Can I see the code?",
    a: "Yes. It's built with React 19, TypeScript and Vite, with no UI framework: the tree, search, comboboxes and sheets are hand-built.",
    tags: ["github", "source", "react", "built", "stack"],
    link: { label: "Schema Editor on GitHub", href: "https://github.com/nordfeltkel/schema-editor-demo" },
  },
];

/** Steps of the phone tour, which share their ids with guide topics. */
export const TOPICS: GuideTopic[] = [
  { id: "app", title: "Schema Editor", lead: "Try it: select a field, or press + to add one.", ids: ["problem", "persona", "role", "mocked"] },
  { id: "field", title: "Selected field", ids: ["path", "locked", "namespace", "undo"] },
  { id: "add", title: "Step 1 · Add a field", lead: "A preview row shows where the field will land while you name it.", ids: ["preview", "confident", "validation"] },
  { id: "reuse", title: "Step 2 · Make it reusable", lead: "Loyalty is saved as its own data type.", ids: ["confident", "disclosure", "change"] },
  { id: "nest", title: "Step 3 · Add a field inside it", lead: "loyaltyId goes inside the Loyalty object.", ids: ["path", "namespace", "groups"] },
  { id: "identity", title: "Step 4 · Make it the primary identity", lead: "The field is marked as the guest's primary identity.", ids: ["namespace", "locked", "opportunity"] },
  { id: "tour", title: "Schema Editor tour", ids: ["problem", "mobile", "persona", "role"] },
];
