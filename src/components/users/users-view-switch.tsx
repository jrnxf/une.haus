import { Link } from "@tanstack/react-router"

import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs"

// Two views of the same riders: the filtered list and the globe.
export function UsersViewSwitch({ view }: { view: "list" | "globe" }) {
  return (
    <Tabs value={view} className="shrink-0">
      <TabsList>
        <TabsTrigger
          value="list"
          nativeButton={false}
          render={<Link to="/users" />}
        >
          list
        </TabsTrigger>
        <TabsTrigger
          value="globe"
          nativeButton={false}
          render={<Link to="/users/globe" />}
        >
          globe
        </TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
