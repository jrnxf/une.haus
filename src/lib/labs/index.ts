import { setLabServerFn } from "~/lib/labs/fns"
import { setLabSchema } from "~/lib/labs/schemas"

export const labs = {
  set: {
    fn: setLabServerFn,
    schema: setLabSchema,
  },
}
