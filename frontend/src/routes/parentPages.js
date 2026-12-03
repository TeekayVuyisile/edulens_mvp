import { lazyPage } from '../lib/lazyPage';

// The screens a parent moves between on a phone. They can be preloaded (the tab bar does
// it once the first page has settled) so switching tabs or opening a child is instant.
// Messages, Conversation and Announcement are shared with staff.

export const ChildProgress = lazyPage(() => import('../pages/parent/ChildProgress'));
export const ParentPrivacy = lazyPage(() => import('../pages/parent/Privacy'));
export const Messages = lazyPage(() => import('../pages/messages/Messages'));
export const Conversation = lazyPage(() => import('../pages/messages/Conversation'));
export const Announcement = lazyPage(() => import('../pages/messages/Announcement'));

export const preloadParentPages = () => {
  for (const page of [ChildProgress, Messages, ParentPrivacy, Conversation, Announcement]) page.preload();
};
