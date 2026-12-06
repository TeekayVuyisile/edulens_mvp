import { lazyPage } from '../lib/lazyPage';

// The screens a parent moves between on a phone. They can be preloaded (the tab bar does
// it once the first page has settled) so switching tabs or opening a child is instant.
// Messages, Conversation and Announcement are shared with staff.

export const ChildLayout = lazyPage(() => import('../pages/parent/child/ChildLayout'));
export const ChildOverview = lazyPage(() => import('../pages/parent/child/ChildOverview'));
export const ChildSubjects = lazyPage(() => import('../pages/parent/child/ChildSubjects'));
export const ChildReading = lazyPage(() => import('../pages/parent/child/ChildReading'));
export const ChildPhonics = lazyPage(() => import('../pages/parent/child/ChildPhonics'));
export const ChildReport = lazyPage(() => import('../pages/parent/child/ChildReport'));
export const ChildComments = lazyPage(() => import('../pages/parent/child/ChildComments'));
export const ParentGamesHome = lazyPage(() => import('../pages/parent/GamesHome'));
export const ParentPrivacy = lazyPage(() => import('../pages/parent/Privacy'));
export const MessagesLayout = lazyPage(() => import('../pages/messages/MessagesLayout'));
export const Messages = lazyPage(() => import('../pages/messages/Messages'));
export const Conversation = lazyPage(() => import('../pages/messages/Conversation'));
export const Announcement = lazyPage(() => import('../pages/messages/Announcement'));

export const preloadParentPages = () => {
  for (const page of [ChildLayout, ChildOverview, ChildSubjects, ChildReading, ChildPhonics, ChildReport, ChildComments, MessagesLayout, Messages, ParentGamesHome, ParentPrivacy, Conversation, Announcement]) page.preload();
};
