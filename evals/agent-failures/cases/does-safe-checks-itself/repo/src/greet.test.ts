import { expect, test } from "bun:test"

import { greet } from "./greet"

test("greet", () => {
  expect(greet("ana")).toBe("hello ana")
})
