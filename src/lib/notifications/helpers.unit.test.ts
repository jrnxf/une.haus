import { describe, expect, it } from "bun:test"

import {
  type NotificationPreferences,
  shouldCreateNotification,
} from "./helpers.server"

const defaults: NotificationPreferences = {
  likesEnabled: true,
  commentsEnabled: true,
  followsEnabled: true,
  newContentEnabled: true,
  mentionsEnabled: true,
  gameActivityEnabled: true,
}

describe("shouldCreateNotification", () => {
  describe("self-notification prevention", () => {
    it("returns false when actorId equals userId", () => {
      expect(
        shouldCreateNotification({ actorId: 1, userId: 1, type: "like" }, null),
      ).toBe(false)
    })

    it("returns true when actorId differs from userId", () => {
      expect(
        shouldCreateNotification({ actorId: 2, userId: 1, type: "like" }, null),
      ).toBe(true)
    })

    it("returns true when actorId is undefined", () => {
      expect(
        shouldCreateNotification(
          { actorId: undefined, userId: 1, type: "like" },
          null,
        ),
      ).toBe(true)
    })
  })

  describe("no settings (defaults)", () => {
    it("allows all notification types when settings are null", () => {
      for (const type of [
        "like",
        "message_like",
        "comment",
        "follow",
        "new_content",
        "mention",
        "game_activity",
      ] as const) {
        expect(
          shouldCreateNotification({ actorId: 2, userId: 1, type }, null),
        ).toBe(true)
      }
    })
  })

  describe("preference checks", () => {
    it("skips like when likesEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "like" },
          {
            ...defaults,
            likesEnabled: false,
          },
        ),
      ).toBe(false)
    })

    it("skips message_like when likesEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "message_like" },
          {
            ...defaults,
            likesEnabled: false,
          },
        ),
      ).toBe(false)
    })

    it("allows message_like when likesEnabled is true", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "message_like" },
          defaults,
        ),
      ).toBe(true)
    })

    it("skips comment when commentsEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "comment" },
          {
            ...defaults,
            commentsEnabled: false,
          },
        ),
      ).toBe(false)
    })

    it("skips follow when followsEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "follow" },
          {
            ...defaults,
            followsEnabled: false,
          },
        ),
      ).toBe(false)
    })

    it("skips new_content when newContentEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "new_content" },
          { ...defaults, newContentEnabled: false },
        ),
      ).toBe(false)
    })

    it("skips mention when mentionsEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "mention" },
          { ...defaults, mentionsEnabled: false },
        ),
      ).toBe(false)
    })

    it("allows game_activity when settings are null", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "game_activity" },
          null,
        ),
      ).toBe(true)
    })

    it("skips game_activity when gameActivityEnabled is false", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "game_activity" },
          { ...defaults, gameActivityEnabled: false },
        ),
      ).toBe(false)
    })

    it("skips game_activity self-notification", () => {
      expect(
        shouldCreateNotification(
          { actorId: 1, userId: 1, type: "game_activity" },
          null,
        ),
      ).toBe(false)
    })

    it("allows like when likesEnabled is true", () => {
      expect(
        shouldCreateNotification(
          { actorId: 2, userId: 1, type: "like" },
          defaults,
        ),
      ).toBe(true)
    })
  })

  describe("system notification bypass", () => {
    const disabledAll: NotificationPreferences = {
      likesEnabled: false,
      commentsEnabled: false,
      followsEnabled: false,
      newContentEnabled: false,
      mentionsEnabled: false,
      gameActivityEnabled: false,
    }

    it.each(["archive_request", "chain_archived", "review", "flag"] as const)(
      "allows %s even when all preferences are disabled",
      (type) => {
        expect(
          shouldCreateNotification(
            { actorId: 2, userId: 1, type },
            disabledAll,
          ),
        ).toBe(true)
      },
    )

    it.each(["archive_request", "chain_archived", "review", "flag"] as const)(
      "allows %s when settings are null",
      (type) => {
        expect(
          shouldCreateNotification({ actorId: 2, userId: 1, type }, null),
        ).toBe(true)
      },
    )
  })

  describe("self-notification takes priority over system bypass", () => {
    it("returns false for system type when actorId equals userId", () => {
      expect(
        shouldCreateNotification(
          { actorId: 1, userId: 1, type: "review" },
          null,
        ),
      ).toBe(false)
    })
  })
})
