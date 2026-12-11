import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link,
  useNavigate,
  useSearch,
} from "@tanstack/react-router"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import { PageHeader } from "~/components/page-header"
import { Button } from "~/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import { Form } from "~/components/ui/form"
import { Input } from "~/components/ui/input"
import { auth } from "~/lib/auth"
import { authSearchSchema } from "~/lib/auth/schemas"

import type { z } from "zod"

export const Route = createFileRoute("/auth/")({
  component: RouteComponent,
  validateSearch: authSearchSchema,
})

function RouteComponent() {
  const navigate = useNavigate()
  const search = useSearch({ from: "/auth/" })

  const sendCodeMutation = useMutation({
    mutationFn: auth.sendCode.fn,
    onSuccess: async () => {
      navigate({
        to: "/auth/verify",
        search: { redirect: search.redirect },
      })
    },
    onError: (error) => {
      toast.error(error.message)
    },
  })

  const sendCodeForm = useForm<z.infer<typeof auth.sendCode.schema>>({
    defaultValues: {
      email: "",
    },
    resolver: zodResolver(auth.sendCode.schema),
  })

  return (
    <>
      <PageHeader maxWidth="max-w-3xl">
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb>auth</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>
      <div className="mx-auto w-full max-w-xl p-4">
        <Form
          rhf={sendCodeForm}
          className="bg-card space-y-4 rounded-xl border p-6"
          id="main-content"
          onSubmit={(event) => {
            event.preventDefault()
            sendCodeForm.handleSubmit((data) => {
              sendCodeMutation.mutate({ data })
            })(event)
          }}
        >
          <Controller
            name="email"
            control={sendCodeForm.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>auth</FieldLabel>
                <FieldDescription>
                  enter your email for a verification code
                </FieldDescription>
                <Input
                  {...field}
                  id={field.name}
                  type="email"
                  autoComplete="email"
                  autoFocus
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <div className="flex flex-row-reverse items-center justify-between">
            <Button disabled={sendCodeMutation.isPending} type="submit">
              <span>send</span>
            </Button>

            <p className="text-muted-foreground text-sm">
              have a code?{" "}
              <Link
                to="/auth/verify"
                className="hover:text-primary underline underline-offset-4"
              >
                verify
              </Link>
            </p>
          </div>
        </Form>
      </div>
    </>
  )
}
