// Pages split into tabs give every tab its own address (PageTabs), but they are still one
// page: the tabs share a key, so switching tabs doesn't replay the page transition, jump
// to the top or reload the page's data. Only the tab's content changes.

const SECTIONED = [
  // A parent's child: /parent/children/:id (Progress) and its other tabs.
  /^(\/parent\/children\/[^/]+)\/(subjects|reading|phonics|report|comments)\/?$/,
  // A teacher's class: /teacher/classes/:id (Learners) and its other tabs.
  /^(\/teacher\/classes\/[^/]+)\/(marks|assessments|reading|groups|progress)\/?$/,
  // A learner's record (teachers and school admins).
  /^(\/(?:teacher|school-admin)\/learners\/[^/]+)\/(marks|reading|pathway|report|details)\/?$/,
  // A school for the super admin: Overview, Administrators and Curricula.
  /^(\/super-admin\/schools\/[^/]+)\/(admins|curricula)\/?$/,
  // My profile: Details and Password.
  /^(\/profile)\/(password)\/?$/,
  // A school admin's class.
  /^(\/school-admin\/classes\/[^/]+)\/(reading|progress|groups)\/?$/,
  // A school admin's reports, year-end steps and privacy tools.
  /^(\/school-admin\/reports)\/(classes|subjects|support|reading)\/?$/,
  /^(\/school-admin\/year-end)\/(decisions|review)\/?$/,
  /^(\/school-admin\/privacy)\/(officer|records)\/?$/,
];

// Messages is one two-pane page: opening a conversation or announcement only changes the right pane.
const MESSAGES = /^\/(parent|teacher|school-admin)\/(?:messages|announcements)(?:\/[^/]+)?\/?$/;

/** The page a path belongs to (the path itself unless it is a tab of a split page). */
export const pageKey = (pathname) => {
  const messages = pathname.match(MESSAGES);
  if (messages) return `/${messages[1]}/messages`;
  for (const pattern of SECTIONED) {
    const match = pathname.match(pattern);
    if (match) return match[1];
  }
  return pathname;
};
