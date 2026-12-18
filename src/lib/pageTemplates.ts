import type { MantraPage, PageSection } from "./resourcesStore";

const id = () => `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export interface PageTemplate {
  id: string;
  name: string;
  description: string;
  build: () => Pick<MantraPage, "sections"> & { title: string; description: string };
}

/** Starting points for new Mantra Pages so the first view is never empty. */
export const PAGE_TEMPLATES: PageTemplate[] = [
  { id: "blank", name: "Blank page", description: "Start with a single intro section.", build: () => ({ title: "", description: "", sections: [{ id: id(), type: "intro", title: "What this covers", heading: "", text: "" }] }) },
  {
    id: "welcome",
    name: "Welcome and what to expect",
    description: "Intro, what to bring, how it works, FAQ.",
    build: () => ({
      title: "Welcome: what to expect",
      description: "A short guide for new contacts.",
      sections: [
        { id: id(), type: "intro", title: "What this covers", heading: "Welcome", text: "Tell people what this page covers and who it is for." },
        { id: id(), type: "features", title: "What to bring", items: [{ title: "Item one", description: "Why it matters" }, { title: "Item two" }] },
        { id: id(), type: "steps", title: "What happens next", items: [{ title: "Step one" }, { title: "Step two" }] },
        { id: id(), type: "faq", title: "Frequently asked", items: [{ q: "A common question?", a: "A clear answer." }] },
      ] as PageSection[],
    }),
  },
  {
    id: "howto",
    name: "How-to guide with steps",
    description: "Numbered steps with a video and a tip.",
    build: () => ({
      title: "How to ...",
      description: "Step by step guide.",
      sections: [
        { id: id(), type: "intro", title: "Overview", heading: "What you will do", text: "Summarise the goal in one or two sentences." },
        { id: id(), type: "video", title: "Walkthrough", url: "", caption: "" },
        { id: id(), type: "steps", title: "Steps", items: [{ title: "First step", description: "Details" }, { title: "Second step", description: "Details" }, { title: "Third step", description: "Details" }] },
        { id: id(), type: "callout", title: "Tip", tone: "success", heading: "Good to know", text: "Add a helpful tip here." },
      ] as PageSection[],
    }),
  },
  {
    id: "faq",
    name: "FAQ",
    description: "Questions and answers, with a contact button.",
    build: () => ({
      title: "Frequently asked questions",
      description: "Quick answers to common questions.",
      sections: [
        { id: id(), type: "faq", title: "Questions", items: [{ q: "Question one?", a: "Answer one." }, { q: "Question two?", a: "Answer two." }] },
        { id: id(), type: "buttons", title: "Still need help?", items: [{ label: "Message us", url: "/patient/messages" }] },
      ] as PageSection[],
    }),
  },
  {
    id: "policy",
    name: "Policy or announcement",
    description: "Callout, rich text and a document to download.",
    build: () => ({
      title: "Policy update",
      description: "What is changing and when.",
      sections: [
        { id: id(), type: "callout", title: "Important", tone: "warning", heading: "What is changing", text: "Describe the change in one sentence." },
        { id: id(), type: "richtext", title: "Details", text: "Write the full details here. Use **bold** and lists with -." },
        { id: id(), type: "file", title: "Document", name: "", url: "" },
      ] as PageSection[],
    }),
  },
];
