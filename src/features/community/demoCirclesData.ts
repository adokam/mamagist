export type DemoCircle = {
  id: string;
  name: string;
  detail: string;
  memberCount: number;
  joined: boolean;
  pinned: boolean;
  notifications: boolean;
  newPosts: number;
  admin: boolean;
  seeded: boolean;
};

export const INITIAL_DEMO_CIRCLES: DemoCircle[] = [
  {
    id: "daily-help",
    name: "Daily Help",
    detail: "Questions and practical daily help",
    memberCount: 96,
    joined: true,
    pinned: false,
    notifications: true,
    newPosts: 2,
    admin: false,
    seeded: true,
  },
  {
    id: "mother-support",
    name: "Mother Support",
    detail: "Help and encouragement from mothers",
    memberCount: 128,
    joined: false,
    pinned: false,
    notifications: true,
    newPosts: 0,
    admin: false,
    seeded: true,
  },
  {
    id: "ask-mothers",
    name: "Ask Mothers",
    detail: "Ask mothers and share what worked for you",
    memberCount: 74,
    joined: false,
    pinned: false,
    notifications: true,
    newPosts: 0,
    admin: false,
    seeded: true,
  },
];
