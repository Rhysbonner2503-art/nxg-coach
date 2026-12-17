import { APP_NAME } from "./brand.js";

export type NavItem = { href: string; label: string; group: string };

export const coachNav: NavItem[] = [
  { href: "/clients", label: "Clients", group: "Workspace" },
  { href: "/phone/", label: "Phone", group: "Workspace" },
  { href: "/check-ins", label: "Check-ins", group: "Workspace" },
  { href: "/messages", label: "Messages", group: "Workspace" },
  { href: "/calendar", label: "Calendar", group: "Workspace" },
  { href: "/prospects", label: "Prospects", group: "Workspace" },
  { href: "/resources", label: "Resources", group: "Workspace" },
  { href: "/library/foods", label: "Foods", group: "Library" },
  { href: "/library/exercises", label: "Exercises", group: "Library" },
  { href: "/library/supplements", label: "Supplements", group: "Library" },
  { href: "/library/faqs", label: "FAQs", group: "Library" },
  { href: "/library/knowledge", label: "Knowledge", group: "Library" },
  { href: "/templates", label: "Templates", group: "Library" },
  { href: "/import", label: "Import", group: "Manage" },
  { href: "/billing", label: "Billing", group: "Manage" },
  { href: "/export", label: "Export", group: "Manage" },
  { href: "/settings", label: "Settings", group: "Manage" },
];

export function clientSections(clientId: string): { href: string; label: string }[] {
  return clientNavGroups(clientId).flatMap((group) => group.links);
}

export function clientNavGroups(clientId: string): { label: string; href: string; links: { href: string; label: string }[] }[] {
  const base = `/clients/${clientId}`;
  return [
    { label: "Overview", href: base, links: [{ href: base, label: "Overview" }] },
    { label: "Check-ins", href: `${base}/check-ins`, links: [{ href: `${base}/check-ins`, label: "Check-ins" }] },
    {
      label: "Nutrition",
      href: `${base}/nutrition`,
      links: [
        { href: `${base}/nutrition`, label: "Meal plan" },
        { href: `${base}/supplements`, label: "Supplements" },
      ],
    },
    {
      label: "Training",
      href: `${base}/training`,
      links: [
        { href: `${base}/training`, label: "Programme" },
        { href: `${base}/protocol`, label: "Protocol" },
      ],
    },
    {
      label: "Progress",
      href: `${base}/physique`,
      links: [
        { href: `${base}/physique`, label: "Weight" },
        { href: `${base}/gallery`, label: "Photos" },
        { href: `${base}/activity`, label: "Activity" },
        { href: `${base}/sleep`, label: "Sleep" },
        { href: `${base}/state`, label: "State" },
        { href: `${base}/calendar`, label: "Calendar" },
        { href: `${base}/phases`, label: "Phases" },
        { href: `${base}/cycle`, label: "Cycle" },
      ],
    },
    {
      label: "More",
      href: `${base}/settings`,
      links: [
        { href: `${base}/settings`, label: "Settings" },
        { href: `${base}/preview`, label: "View as client" },
      ],
    },
  ];
}

export const CONSENT_VERSION = "2026-12-16";

export const CONSENT_STATEMENT =
  `I explicitly consent to ${APP_NAME} storing my health data — weight, measurements, progress photos, nutrition, training and wellbeing answers — so my coach can coach me. This is special category data under UK GDPR. I can export it or delete my account at any time.`;
