import { describe, expect, it } from "vitest";
import { startsNewApplication } from "./request-intent";

describe("startsNewApplication", () => {
  it("starts a game request from a clean project", () => {
    expect(startsNewApplication("生成贪吃蛇游戏")).toBe(true);
    expect(startsNewApplication("生成一个贪吃蛇游戏，支持键盘控制")).toBe(true);
  });

  it("keeps existing source for edits", () => {
    expect(startsNewApplication("给贪吃蛇增加暂停按钮")).toBe(false);
    expect(startsNewApplication("修复任务列表的删除功能")).toBe(false);
  });
});
