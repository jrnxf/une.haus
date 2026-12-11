import { createFileRoute } from "@tanstack/react-router"
import { FlaskConicalIcon, ListFilterIcon } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "~/components/page-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"
import { useLab, useSetLab } from "~/lib/labs/hooks"
import { seo } from "~/lib/seo"

export const Route = createFileRoute("/settings")({
  component: RouteComponent,
  head: () =>
    seo({
      title: "settings",
      description: "settings for une.haus",
      path: "/settings",
    }),
})

function RouteComponent() {
  const linearFilters = useLab("linear-filters")
  const setLab = useSetLab()

  return (
    <>
      <PageHeader>
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb>settings</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <FlaskConicalIcon className="size-4" />
                labs
              </CardTitle>
              <CardDescription>
                try new features before everyone else. they can change or go
                away.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="bg-muted mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md">
                    <ListFilterIcon className="text-muted-foreground size-4" />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="linear-filters"
                      className="cursor-pointer font-medium"
                    >
                      linear-style filters
                    </Label>
                    <p className="text-muted-foreground text-sm">
                      saved views, filter tokens and grouped lists on tricks,
                      posts, vault, users, notifications and games.
                    </p>
                  </div>
                </div>
                <Switch
                  id="linear-filters"
                  checked={linearFilters}
                  disabled={setLab.isPending}
                  onCheckedChange={(checked) =>
                    setLab.mutate(
                      { lab: "linear-filters", on: checked },
                      {
                        onError: (error) => toast.error(error.message),
                      },
                    )
                  }
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
