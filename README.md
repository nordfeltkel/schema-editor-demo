# Schema Editor: interactive demo

A working schema editor for a customer data platform: browse a nested schema, see where every field comes from, and add new fields with a guided, validated flow.

**[Try the live demo](https://nordfeltkel.github.io/schema-editor-demo/)** · Built for desktop, with a guided tour on phones

![Animation: a Loyalty field is added to a hotel guest schema, saved as a reusable data type, and given a loyaltyId field marked as the primary identity](docs/schema-editor-loop.gif)

![Schema editor with a selected field, its path highlighted from the root, and its properties on the right](docs/screenshot-desktop.png)

I designed this pattern as the product design lead for an enterprise data platform's schema editor, taken from 0 to general availability. This repo rebuilds my Figma Make prototype as production-style React code, matched to my Figma component spec and the interactions from my design walkthrough, so the experience can be tried and the implementation read.

> This is an independent portfolio project. It isn't affiliated with or endorsed by Adobe. Field names follow XDM (Experience Data Model), an open-source data standard. All data is sample data.

## Things to try

- **Select a field** (for example `person` → `name` → `firstName`). The path from the root turns blue, quick actions appear beside the row, its field group highlights on the left, and its properties open on the right.
- **Rename a standard field.** Display names can always change, even on locked fields, because they're labels and not part of the data.
- **Add a field** with the **+** beside the schema name or any object. An `untitledField | Type` row appears where the field will land and updates as you type. The field name fills in from the display name, the data type picker finds "DateTime" from "dtm", and the field group starts on your custom group.
- **Make a new field group** by typing a new name in **Assign field group**. It shows up in the composition panel when you add the field.
- **Break the rules on purpose.** **Add field** stays gray until the form is complete. Press it anyway and each problem is explained, with focus on the first one.
- **Search** for `primary`. The tree filters as you type, and a list shows every match with its full path, type and field group. Pick one to jump to it.
- **Filter by field group.** Check **Personal Contact Details** to see only its fields, then **Clear all filter selections**.
- **Remove a field**, then press **Undo**.
- **Copy JSON** for the whole schema or one field. Custom fields sit under the organization's namespace.
- **Use the keyboard.** Arrow keys move through the tree, **Enter** opens a field, **N** adds a field inside an object, **Delete** removes one and **Esc** cancels.
- **Open it on a phone.** Schema work is a desk job, so phones get a 15-second guided tour of the key flow, with a way to send the link to a computer. **Try the full editor here** opens the app, with its panels as sheets that slide up from the bottom. Add `?tour` or `?app` to the URL to force either one.
- **Ask about this.** The button at the bottom of the tree answers common questions about the design with text from the case study. There's no live AI behind it: typed questions are matched to the closest written answer.

## Design decisions

| Decision | Why |
| --- | --- |
| The tree is drawn from the spec's treeline components: 56px rows, a 56px indent per level, and a 3px blue path to the selection | In deep, repetitive structures (several objects contain `status` or `primary`), the highlighted path answers "which one is this?" |
| Quick actions (add, copy JSON, remove) sit beside the selected row | Actions show up where the person is looking, only when they apply. |
| Display names can be edited on every field; everything else on a standard field is read-only | Teams can use their own words without changing the shared data standard. |
| Standard field groups are locked; new fields start in a custom group, or a new one typed in place | Shared, standard fields stay consistent across schemas, and nobody has to leave the editor to set up a group first. |
| Custom fields live under the organization's namespace (`_customerProfile.loyaltyTier`) | It mirrors how XDM keeps custom fields from colliding with standard ones. The tree hides the namespace; the Path always shows it. |
| A preview row in the tree while adding | People see exactly where the field will land and what it will be called before committing. |
| Search lists matches with their full path and field group | A name like `primary` appears in many places, so the path is what tells the results apart. |
| Field-group checkboxes narrow the tree; "Clear all filter selections" resets it | Large schemas are easier to review one source at a time. Parents stay visible when they hold fields from a checked group. |
| Removing a field offers Undo instead of a confirmation dialog | It keeps the flow fast while making mistakes cheap to reverse. |

## What's real and what's mocked

Real: the tree, search, filtering, selection, adding, renaming, removing and undo, new field groups, validation, copy path and JSON, save and cancel (kept in memory until you reload), keyboard navigation and the mobile layout.

Mocked: saving to a server, Advanced search, the union schema view, adding standard field groups, identities, relationships and the required-fields list.

## Accessibility

- The tree follows the WAI-ARIA tree pattern: one tab stop, arrow-key navigation, and `aria-level`, `aria-setsize`, `aria-posinset`, `aria-expanded` and `aria-selected` on each row.
- Search and the pickers are ARIA comboboxes with keyboard support.
- Every icon button has a name. Form errors are linked to their inputs, and focus moves to the first problem. The gray **Add field** button stays reachable and explains what's missing.
- Sheets use the native `<dialog>` element, so focus stays inside and **Esc** closes them.
- Motion is turned off for people who prefer reduced motion.

## Card animation

`scene/` renders the looping animation used on my portfolio (`docs/schema-editor-loop.gif`) and the phone tour, which plays the same scene live with a camera that follows the action. Every frame is a function of time, so a script can step the clock, capture each frame, and encode the loop with ffmpeg. Build it with `npx vite build --config scene/vite.config.ts`.

## Run it locally

```bash
npm install
npm run dev            # local dev server
npm run build          # static site in dist/ (deployed to GitHub Pages)
npm run build:single   # one self-contained HTML file in dist-single/
```

Built with React 19, TypeScript and Vite. No UI framework: the tree, search, comboboxes and sheets are hand-built.

## Credits

- Type: [Source Sans 3](https://github.com/adobe-fonts/source-sans) (SIL Open Font License)
- Icons: exported from my Figma spec, several of them [Spectrum workflow icons](https://spectrum.adobe.com/page/icons/) (Apache License 2.0), plus [Lucide](https://lucide.dev) (ISC License)
- Design and code: Kelli Nordfelt · [kellinordfelt.com](https://kellinordfelt.com)

## License

MIT. See [LICENSE](LICENSE).
