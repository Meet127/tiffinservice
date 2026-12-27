"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useNotificationsApi } from "@/lib/api/hooks";
import { getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, Table, Td } from "@/components/admin/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

export default function AdminNotificationsPage() {
  const { toast } = useToast();
  const { notifications, unreadCount, loading, error, markRead, markAllRead } =
    useNotificationsApi("admin", { pageSize: 50 });

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : `${notifications.length} notifications`}
        actions={
          unreadCount > 0 ? (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await markAllRead();
                  toast("All notifications marked read");
                } catch (err) {
                  toast(getErrorMessage(err, "Failed to update notifications"), "error");
                }
              }}
            >
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          ) : undefined
        }
      />

      <Card>
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-400">Loading notifications...</div>
        ) : error ? (
          <EmptyState icon={<Bell className="h-10 w-10" />} title="Could not load notifications" description={error.message} />
        ) : notifications.length === 0 ? (
          <EmptyState icon={<Bell className="h-10 w-10" />} title="No notifications" />
        ) : (
          <Table head={["Notification", "Type", "Created", "Status", ""]}>
            {notifications.map((n) => {
              const isRead = Boolean(n.readAt);
              return (
                <tr key={n.id} className={cn("transition-colors hover:bg-muted/40", !isRead && "bg-brand-50/30")}>
                  <Td className="max-w-72">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                        <Bell className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        {n.link ? (
                          <Link href={n.link} onClick={() => !isRead && markRead(n.id)} className="truncate font-medium text-zinc-800 hover:underline">
                            {n.title}
                          </Link>
                        ) : (
                          <p className="truncate font-medium text-zinc-800">{n.title}</p>
                        )}
                        <p className="truncate text-xs text-zinc-400">{n.body}</p>
                      </div>
                    </div>
                  </Td>
                  <Td><Badge className="bg-muted text-zinc-600">{n.type}</Badge></Td>
                  <Td className="whitespace-nowrap text-xs text-zinc-500">{formatDayLabel(n.createdAt.slice(0, 10))}</Td>
                  <Td><Badge className={isRead ? "bg-muted text-zinc-500" : "bg-brand-50 text-brand-700"}>{isRead ? "Read" : "Unread"}</Badge></Td>
                  <Td>
                    {!isRead && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => markRead(n.id)}>
                        Mark read
                      </Button>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
