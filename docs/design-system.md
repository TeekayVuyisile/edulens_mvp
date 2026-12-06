# Edulens design system

The rules every screen follows. Tokens live in `frontend/src/styles/theme.scss`
(Bootstrap Sass variables plus `--el-*` CSS custom properties). Custom components
are styled in `frontend/src/styles/components.css`.

## Principles

- **Calm, readable, trustworthy.** The users are teachers and school leaders working
  through a busy day. Clarity beats decoration.
- **Warm, not childish.** It is a Foundation Phase product, but adults use it. The
  pencil-yellow accent, warm paper background and rounded shapes bring warmth; the type and layout stay professional.
- **Plain language.** "Sign in", "Learners", "Mark as repeating". No jargon or raw codes.
- **Accessible by default.** WCAG 2.1 AA contrast, visible focus, 44px touch targets,
  labelled inputs, and motion that## Brand

- **Logo:** an open book with a sun rising above it (`components/ui/BrandMark.jsx`,
  `public/favicon.svg`, `public/icon-192.png` / `icon-512.png`). Navy square, pencil-yellow
  sun, white pages. The wordmark "Edulens" is set in Fraunces.
- Chosen in the 2026 redesign (Navy palette, open-book logo); the Figma file
  "Edulens — UI/UX redesign proposal" has the reference screens.

## Colour

| Role | Token | Value | Use |
|---|---|---|---|
| Primary | `$primary` / `--el-primary` | `#2B4CB3` navy 600 | Main actions, active nav, links (7.5:1 on white) |
| Primary hover | `--el-primary-hover` | `#233F99` | Hover/pressed |
| Primary soft | `--el-primary-soft` | `#ECF0FB` | Selected rows, active nav background, info alerts |
| Primary soft strong | `--el-primary-soft-strong` | `#D6DFF5` | Chart tracks, stronger tints |
| Sidebar / dark surface | `--el-sidebar-bg` / `--el-primary-deep` | `#141C3B` navy 900 | Sidebar, sign-in brand panel, insight cards |
| Accent | `--el-accent` | `#F5B83D` pencil yellow | Logo sun, badges, highlights. **Decorative or with dark text only: never text on white.** |
| Accent soft / strong | `--el-accent-soft` / `--el-accent-strong` | `#FDF0D2` / `#B45309` | Tints; the strong step is safe as text |
| Success | `$success` | `#15803D` | Passed, saved, active. White text passes AA (5.0:1) |
| Danger | `$danger` | `#B42318` | Destructive actions, errors (6.6:1 on white) |
| Warning | `$warning` | `#F59E0B` | Needs attention. Always with dark text |
| Info | `$info` | `#0369A1` | Neutral notices |
| Text | `--el-text` | `#1B1E27` ink 900 | Body and headings (15:1 on paper) |
| Muted text | `--el-text-muted` | `#4A4F5C` ink 600 | Secondary text |
| Subtle text | `--el-text-subtle` | `#5E6472` ink 500 | Captions and labels (5.4:1 on paper) |
| Canvas | `--el-canvas` | `#F7F4EE` paper | Page background |
| Surface | `--el-surface` | `#FFFFFF` | Cards, modals |
| Surface muted | `--el-surface-muted` | `#F1EDE5` | Wells, table headers |
| Border | `--el-border` / `--el-border-strong` | `#E7E2D8` / `#D6D0C4` | Dividers and card borders / input borders |

Status is never shown by colour alone: pair it with an icon or a word ("Active", "Repeating").

**Data colours** (`--el-data-*`, `components/charts/chartKit.js` `INK`): navy `#2B4CB3` = at or
above the grade expectation, amber `#D97706` = below it (checked with the dataviz palette
validator: colour-blind ΔE 31, both ≥ 3:1 on white). Reading levels keep the status palette
(#166534 / #D97706 / #B91C1C + grey).

## Typography

- **Figtree Variable** for body text, labels, buttons and form fields; **Fraunces Variable**
  (`--el-font-display`) for page titles (`h1`, `.el-display`), big numbers and the wordmark.
  Both self-hosted via `@fontsource-variable/*`.
- The phonics games keep Plus Jakarta Sans and Andika (`styles/games.css`).
- Base 16px, line height 1.6. Panel headings stay in Figtree 700 so they read as labels.
- Scale: 12 / 14 / 16 / 18 / 20 / 24 / 30px (`$h1`–`$h6`).
- Numbers in tables and stat cards use tabular figures (`.tabular-nums`, automatic in `.table`).

, automatic in `.table`).

## Shape, depth and spacing

- Radius: 6px small controls, 8px inputs/buttons, 16px cards and modals, pill badges.
- Shadows are subtle (`--el-shadow-sm`, `--el-shadow`, `--el-shadow-lg`). Cards use a border, not a heavy shadow.
- Spacing follows Bootstrap's 4px-based scale. Page padding: 16px mobile, 32px from 768px.
- Content max width 1440px. Breakpoints checked: 375, 768, 1024, 1440.
- z-index: sidebar 20, top bar 30. Bootstrap owns 1000+ (dropdowns, modals, toasts).

## Layout

- **App shell** (`components/layout/AppShell.jsx`): a navy sidebar, 264px (76px collapsed;
  the preference is remembered per browser), a sticky paper top bar and an animated page area.
  - The sidebar has the logo and collapse button, then `SidebarContext` (the school and
    term; the platform for the super admin; nothing for parents), then the navigation and
    `SidebarAccount` (the person, with My profile and Sign out).
  - On navy, links are #C3C8D9, section labels #8E95AB, the active link is a primary fill,
    and unread counts are pencil yellow with dark text.
  - Below 992px the sidebar becomes a navy off-canvas drawer opened from the top bar, and the
    account menu moves to the top bar.
  - The demo strip (`DemoBanner`) is one slim pencil-yellow line under the top bar.
- **Body background:** Bootstrap's `$body-bg` stays white, so cards, menus, dialogs and
  tables are white; the paper canvas is painted on `<body>` in `global.css`.
- **Navigation** is defined per role in `config/navigation.js`.
- **Sign-in pages** use `components/auth/AuthLayout.jsx`: a brand panel (desktop) and a form column.
- **Parents on a phone** (below 992px) get an app-style layout instead of the drawer:
  - `components/layout/ParentTabBar.jsx`: a floating navy bottom tab bar (My children,
    Messages, Games, Privacy), with a yellow unread count and a sliding primary highlight.
    Games (`/parent/games`, `pages/parent/GamesHome.jsx`) opens the only child's play map, or
    asks who is playing. It slides away while the parent
    scrolls down or types (so the keyboard never pushes it over a text box) and returns on any
    scroll up. Once the first page settles, it preloads the other parent screens
    (`routes/parentPages.js`, `lib/lazyPage.js`), so they open with no loader.
  - `lib/parentNav.js` says which tab a page belongs to and how deep it is (a child, a game, a
    conversation).
  - Long pages get a sticky jump bar (`components/parent/SectionJump.jsx`) whose chips glide
    to a section and highlight the one being read.
  - Parent pages use larger type, 44px+ touch targets and one main action per screen.
    Explanations sit behind the round info buttons (`components/ui/InfoButton.jsx`).

## Building blocks

- **Summary strip:** `StatCard`s inside `.el-stat-grid` form one card divided by hairlines
  (label in small caps, value in Fraunces, a hint), not separate boxes. Two columns on phones.
- **Tabs:**
  - `PageTabs` (`components/ui/PageTabs.jsx`): underline tabs that are links, so every
    section of a split page has its own address (`[{ to, label, count?, end? }]`).
  - `FilterTabs variant="underline"` switches sections inside a panel.
  - Plain `FilterTabs` stays a segmented control for filters (status, grade).
- **Split pages:** a long page with several parts becomes a layout route (header, actions,
  `PageTabs`, `<Outlet context>`) with one child route per part, so each part is its own
  screen and address and nobody scrolls past one part to reach the next. The layout loads the
  data once and the tabs read it with `useOutletContext()`. Add the page's pattern to
  `lib/pageKey.js` so switching tabs doesn't replay the page transition or jump to the top.
  First example: a parent's child (`pages/parent/child/`: Progress, Subjects, Reading, Phonics,
  Term report, Comments under `/parent/children/:id[/subjects|reading|phonics|report|comments]`).
  Also a teacher's class (`pages/teacher/class/`: Learners, Marksheet, Assessments, Reading,
  Groups, Progress), with a summary strip above the tabs. Old `?tab=` links redirect.
  And a learner's record, the same for teachers and school admins (`pages/learner/`: Overview,
  Marks, Reading, Pathway, Term report, Details & family) under a facts strip; only the header
  and its actions differ per role.
  The school admin's class (Learners & teachers, Reading, Progress, Reading groups), Reports
  (Overview, Classes, Subjects, Needs support, Reading; the marks tabs keep their filters in the
  address), Year end (three steps: next year's classes, decisions one class at a time, review
  and close; the choices are held by the layout) and Privacy (Consent, Information Officer,
  Keeping records) follow the same pattern.
- **Sign-in pages**: navy brand panel (eyebrow, Fraunces headline, highlights, a tilted made-up
  progress card, the logo's sun as a faint ring) beside the form, which sits on a white card on
  the paper canvas. Long public text (the privacy notice) gets an "On this page" list.
- **Two panes** (Messages): the list (max 23rem) beside the open conversation or announcement,
  each pane scrolling inside on a desktop; one pane at a time under 992 px, with a back arrow in
  the pane header. The open row has a navy edge and a soft navy fill.
- **Needs-attention banner** (school admin overview): one amber banner above the summary strip,
  "N things need you", each item a card linking to where it gets fixed (four shown, then *Show
  all*); a green "All set" line when there is nothing. The year-end reminder comes first from
  November.
- **Activity feed** (`ActivityFeed`): grouped under Today / Yesterday / a date; a run of the same
  change by the same person is one sentence ("recorded marks 3 times", with the time span).
- **StatCard `text`**: for a name or word instead of a number (class teacher, Information
  Officer). On phones an odd last card spans the row.
- **Library cards** (worksheets, reading activities): an icon or stage chip on top, the title,
  one muted line, and a footer line above a hairline. Stage chips are words (Build, Practise,
  Stretch), never colour alone.
- **Teacher dashboard:** "Today" is a to-do list (circle = marking to finish, calendar = on
  today or tomorrow), classes are cards with a meter and the 50% tick, and "Worth a look"
  lists learners whose average fell 15+ points since the term before (red chip with the drop).
- **Parent screens:** the home card says in one sentence how the child is doing
  (`childSummary` in `lib/progress.js`, always warm: below the expectation it says "still
  working towards"), has Phonics games / Comments shortcuts and ends with "From school" (the
  two newest announcements). The child page opens with a navy header (who, the sentence,
  the pencil-yellow Phonics games button `.el-btn-accent`, Message teacher, Contact school, and
  initials chips to switch child on the same tab). Privacy opens with three promises on navy.
- **Panels and cards:** white, 16px radius, a warm 1px border and a faint shadow.
- **Status chips:** good #0E6B58 on #E3F3EE, below #92400E on #FDF0D2, urgent #9A1B12 on #FBE7E4.
  Each chip has a dot and a word.
- **Buttons:** 10px radius. `outline-secondary` is white with a warm border.
- **Dialogs:** white, with a navy backdrop, a 20px title and a paper footer for the actions.
- **Search (Ctrl K / ⌘K):** `components/search/SearchTrigger.jsx` (the box in the top bar,
  an icon on phones) opens `SearchCommand`, a dialog with a combobox and a listbox of grouped
  results: arrow keys move, Enter opens, Escape closes, and the count is announced.
  - Before you type, it lists the role's pages ("Go to"), and page names also match as you type.
  - From two letters it asks `GET /api/search?q=` (backend `services/search.js`), which only
    returns what the role may open:
    - teachers: learners currently in their classes, their classes and assessments;
    - school admins: learners, classes and teachers at the school;
    - parents: their children;
    - super admin: schools and staff, never learners.
  - Anonymised learners are never returned. Teacher and staff results open the Teachers and
    Users pages with `?q=` filled in.

## Motion (framer-motion)

Presets in `frontend/src/lib/motion.js`. `<MotionConfig reducedMotion="user">` wraps the
app, so people who ask their OS for reduced motion get instant transitions.

- **Durations:** 150ms micro-interactions and exits, 220ms page/enter, 300ms larger reveals.
- **Easing:** ease-out (`[0.22, 1, 0.36, 1]`) to enter, ease-in to exit. Never linear.
- **Properties:** `transform` and `opacity` only. No animating width/height on hot paths
  (the inline alert reveal is the one deliberate exception).
- **Restraint:** at most one or two animated elements per view. Infinite animation is for
  loading indicators only.
- **Patterns:** route change = 8px fade-up (`pageTransition`). For parents it is a
  direction-aware slide (`slideTransition`): a tab to the right or a page deeper in slides in
  from the right, going back slides the other way, and the new page starts at the top. Pages
  change with `AnimatePresence mode="popLayout"`: the new page mounts at once while the old one
  fades out on top. Don't switch back to `mode="wait"`: when framer-motion loses an exit's
  "complete" signal, navigation hangs behind an invisible page (seen intermittently in the smoke
  run). Sidebar active item =
  shared-layout spring (`layoutId`); inline alerts = reveal; lists = `staggerContainer` +
  `fadeUpItem`, kept to the first ~8 items.
- Hover feedback uses colour, border or shadow, never scale that shifts layout.

## Components and patterns

- **Icons:** Lucide via `react-icons/lu`, 16–20px, `aria-hidden` when next to a label.
  Icon-only buttons need `aria-label`. (Older pages still use Bootstrap Icons until they're redesigned.)
- **Forms:** every input has a visible `<label>`, the right `autoComplete`/`inputMode`, and
  errors shown inline under the field (`PasswordField` shows the pattern). Submit buttons
  disable and show a spinner while saving.
- **Feedback:** inline `FormAlert` for errors that belong to a form; toasts for confirmations
  of background actions.
- **Destructive actions** always ask for confirmation in a modal, never `window.confirm`.
- **Loading:** `FullPageLoader` for route/session loads; skeletons or spinners inside cards.
  Never a blank screen.
- **Empty states** explain what goes here and offer the next action.
- **Interactive cards** opt in with `.card-interactive`; plain cards don't react to hover.

## UI kit

Reusable pieces in `frontend/src/components/ui/` (styles in `ui-kit.css`):

| Component | Use |
|---|---|
| `PageHeader` | Title, description, optional back link and actions for every page |
| `StatCard` | One headline number with a tinted icon (`primary`, `success`, `warning`, `neutral`) |
| `FilterTabs` | Segmented status filter with counts; the selected pill slides (shared layout) |
| `SearchInput` | Search box with clear button; debounce with `useDebouncedValue` |
| `StatusBadge` | Word + dot: Active, Inactive, Invite pending, Archived, Needs attention |
| `EmptyState` | What goes here and the next step (`compact` inside panels) |
| `ConfirmDialog` | Asks before consequential actions; shows the server's reason if it fails |
| `RowActions` | ⋮ menu per table row; destructive items last, in red |
| `Pagination` | "Showing 21–40 of 57" with previous/next |
| `ShareLinkDialog` | Invitation / reset link with copy and WhatsApp share |
| `TableSkeleton` | Placeholder rows while a table loads |
| `ActivityFeed` | "Who did what, when" timeline for dashboards |
| `ProgressMeter` | "12 of 30 marked": count plus a thin progress bar (ARIA progressbar) |
| `CapacityMeter` | Learners / places in a class: number, thin bar, "Full" or "N places left" (ARIA meter) |

Layout helpers: `.el-panel` (+ `__header`, `__body`), `.el-toolbar`, `.el-table-wrap` + `.el-table`,
`.el-stat-grid`, `.el-split` (main + side), `.el-stack`, `.el-list`, `.el-details`, `.el-feed`.

### Charts

`components/charts/Charts.jsx`: `TrendChart` (change over time) and `BarsChart` (a few categories,
directly labelled). Single series in brand indigo, validated with the dataviz palette checks.
2px lines, 4px rounded bar ends, a recessive grid, a tooltip that leads with the value, and a
visually hidden table so the numbers never depend on hover. Never two y-axes.

Hand-drawn progress charts (Phase A, `components/charts/`, styles in `styles/charts.css`, data
helpers in `lib/progress.js`):

- `ProgressTrend`: average per term (0–100%), a monotone curve that never overshoots a point, a
  labelled *Grade expectation* rule at 50% (CAPS level 4), only the latest value printed. Hover or
  the arrow keys move a crosshair; the tooltip gives the average, the level and how many marks.
- `ProgressHero`: the year's number with its level pill, a sentence in plain words, the change
  since last term and the trend (a note instead until there is a second term).
- `SubjectMeters`: one meter per subject, strongest first, on a lighter track of the same hue,
  with a marker at the expectation on every track. `Change` says "Up 6% since Term 2" with an
  arrow, never colour alone.
- `ReachTrack`: a reading skill's earlier score (hollow dot), latest (solid) and the aim marker.
- `Sparkline`: grey history with the latest term as the coloured dot; decorative, the card says
  the numbers in words.
- `LevelDistribution`: learners per CAPS level 1–7 with the expectation divider, a legend and a
  summary sentence; each column is a button whose name lists its learners.

Phase B adds:

- `RankedMeters`: the generic ranked meter list (`SubjectMeters` wraps it). An optional
  `compare` value (a learner's class average) is a hollow ring on the track, also given in words
  in the row and the meter's name, with a legend. A row with no value shows "No marks yet" last.
  `className="el-meters--compact"` for tight lists such as the teacher's classes.
- `BandBars`: reading levels as 100% stacked rows (on track `#166534`, needs support `#D97706`,
  urgent `#B91C1C`, not assessed grey; validated: CVD ΔE 14.7, all ≥ 3:1). 2px gaps between
  segments, counts inside when there's room (dark text on amber), "12 of 20 on track" at the
  end, a sentence per row for screen readers and a table. With `onSelect` the segments are
  toggle buttons (the class Reading tab filters its list with them).
- `ClassOverview`: the marksheet's class trend, subject meters and learners per CAPS level.
- Meters and band rows stack (name and value above a full-width bar) on phones and whenever
  their own container is narrower than 560px (container queries).
- Hidden data tables sit inside a `.visually-hidden` wrapper: a table ignores the 1px width,
  so hiding the table itself made pages scroll sideways.
- Class names: these charts use `.el-rank*`; `.el-meter*` belongs to `ProgressMeter` /
  `CapacityMeter` and must not be reused.

Phase C reuses `BandBars` for other splits: pass `bands` (each key needs an `.el-band--<key>`
colour in `charts.css`), `unit` and `figure(counts, sum)`.

- Year-end outcomes (`yearEnd/OutcomeBars.jsx`, in step 3 and after closing): promoted `#4F46E5`,
  finished Grade 3 `#0D9488` (dark count text), repeating `#D97706`, left grey; validated
  (CVD ΔE ≥ 12.5). The row ends with "N of M stay on".
- Consent per purpose (`privacy/PrivacyConsent.jsx`): agreed indigo, declined amber, not answered grey.
- Super admin: the school page has "At a glance" (`BarsChart` of current learners per grade and
  marks + reading results per month; `hideZero` leaves empty months unlabelled), and the
  platform reading summary is `BandBars` per grade. Counts only, never learner names.

Colour has one meaning across them: indigo `#4F46E5` = at or above the grade expectation, amber
`#D97706` = below it (validated pair, CVD ΔE 34). Animations are skipped under reduced motion.

### Marks and CAPS levels

Averages are shown as a percentage plus the CAPS achievement level (`capsLevel()` in
`lib/format.js`): L7 80%+ … L1 below 30%. The `.el-level--N` pill always says "Level N", and
its colour (green 5–7, indigo 4, amber 3, red 1–2) is never the only signal. Reports always
plot all seven levels in order so the distribution isn't distorted by empty levels.

### Marks entry

Marks are typed into a column of inputs (numeric keyboard on phones). Enter moves to the next
learner; the result (percentage + CAPS level) updates as you type; a mark above the total is
flagged next to the field with `aria-invalid`. Changed rows are tinted, and a sticky save bar
says how many changes are unsaved; the browser warns before the tab closes with unsaved marks.

### Imports

Spreadsheet imports are two-step: check the file (every row, with what to fix in plain words),
then import only the rows that are ready. Nothing is saved on the check.

### Account links

Admins never set or see other people's passwords. Inviting someone (or sending a reset)
produces a single-use link that is emailed when email is configured and always shown in
`ShareLinkDialog`, because many schools coordinate over WhatsApp.

## Pre-delivery checklist

- [ ] Text contrast ≥ 4.5:1 (muted text no lighter than slate 600)
- [ ] Visible focus on every interactive element; tab order matches the visual order
- [ ] Touch targets ≥ 44×44px
- [ ] Inputs labelled; errors next to the field
- [ ] No emoji icons; icons from the Lucide set
- [ ] Works at 375 / 768 / 1024 / 1440px with no horizontal scroll
- [ ] Animations use the presets and respect reduced motion
