import { describe, expect, it } from "vitest";
import { hasLargeTitle, isActivePath, navSections, parentPath, tabItems, titleFor } from "../nav";

const item = (id: string, path: string, visible = true) => ({ id, label: id, iconName: "Users", path, visible });
const config = (items: ReturnType<typeof item>[]) => ({ sections: [{ id: "workspace", title: "WORKSPACE", items }] }) as any;

describe("mobile nav", () => {
  it("fills four tabs in priority order", () => {
    const s = navSections(config([item("chats", "/chats"), item("appointments", "/appointments"), item("call-logs", "/call-logs"), item("clients", "/clients"), item("overview", "/")]));
    expect(tabItems(s).map((i) => i.id)).toEqual(["overview", "clients", "call-logs", "appointments"]);
  });

  it("replaces a hidden tab with the next most important item", () => {
    const s = navSections(config([item("overview", "/"), item("clients", "/clients", false), item("call-logs", "/call-logs"), item("appointments", "/appointments"), item("tasks", "/tasks")]));
    expect(tabItems(s).map((i) => i.id)).toEqual(["overview", "call-logs", "appointments", "tasks"]);
  });

  it("matches active paths without treating / as a prefix", () => {
    expect(isActivePath("/", "/clients")).toBe(false);
    expect(isActivePath("/clients", "/clients/CL-1")).toBe(true);
    expect(isActivePath("/call-logs", "/call-logs-x")).toBe(false);
  });

  it("derives parents for detail screens only", () => {
    expect(parentPath("/clients")).toBeNull();
    expect(parentPath("/settings/team")).toBeNull();
    expect(parentPath("/clients/CL-1")).toBe("/clients");
    expect(parentPath("/calls/9")).toBe("/call-logs");
    expect(parentPath("/settings/team/7")).toBe("/settings/team");
  });

  it("titles screens from the nav config with a fallback", () => {
    const s = navSections(config([item("clients", "/clients")]));
    expect(titleFor("/clients/CL-1", s)).toBe("clients");
    expect(titleFor("/refer-and-earn", s)).toBe("Refer And Earn");
    expect(hasLargeTitle("/clients")).toBe(true);
    expect(hasLargeTitle("/chats")).toBe(false);
  });
});
