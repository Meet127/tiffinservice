"use client";

import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Megaphone,
  Package,
  Repeat,
  Tag,
} from "lucide-react";
import { useNotificationsApi } from "@/lib/api/hooks";
import { getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { formatDateTime } from "@/lib/utils";
import type { NotificationRecord } from "@/lib/api/types";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const typeConfig: Record<NotificationRecord["type"], { icon: typeof Bell; color: string }> = {
  ORDER: { icon: Package, color: "bg-blue-50 text-blue-600" },
  SUBSCRIPTION: { icon: Repeat, color: "bg-emerald-50 text-emerald-600" },
  PAYMENT: { icon: Tag, color: "bg-amber-50 text-amber-600" },
  REVIEW: { icon: Megaphone, color: "bg-violet-50 text-violet-600" },
  SYSTEM: { icon: Bell, color: "bg-zinc-100 text-zinc-600" },
  ANNOUNCEMENT: { icon: Megaphone, color: "bg-violet-50 text-violet-600" },
  PROMO: { icon: Tag, color: "bg-brand-50 text-brand-600" },
};

export default function NotificationsPage() {
  const { toast } = useToast();
  const { notifications, unreadCount, loading, error, markRead, markAllRead } =
    useNotificationsApi("customer");

  const handleMarkRead = async (id: string) => {
    try {
      await markRead(id);
    } catch (err) {
      toast(getErrorMessage(err, "Could not update notification"), "error");
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      toast("All notifications marked read");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update notifications"), "error");
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Notifications</h1>
          {unreadCount > 0 && (
            <p className="mt-1 text-sm text-zinc-500">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="mt-6 space-y-2">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-20 animate-pulse bg-muted/40 p-4" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          className="mt-8"
          icon={<Bell className="h-14 w-14" />}
          title="Could not load notifications"
          description={error.message}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Bell className="h-14 w-14" />}
          title="No notifications"
          description="Order updates and announcements will show up here."
        />
      ) : (
        <div className="mt-6 space-y-2">
          {notifications.map((n) => {
            const cfg = typeConfig[n.type] ?? typeConfig.SYSTEM;
            const isRead = Boolean(n.readAt);
            const inner = (
              <Card
                className={cn(
                  "flex gap-3 p-4 transition-colors",
                  !isRead ? "border-brand-200 bg-brand-50/40" : ""
                )}
              >
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", cfg.color)}>
                  <cfg.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{n.title}</p>
                    {!isRead && <span className="h-2 w-2 rounded-full bg-brand-500" />}
                  </div>
                  <p className="mt-0.5 text-sm text-zinc-600">{n.body}</p>
                  <p className="mt-1 text-xs text-zinc-400">{formatDateTime(n.createdAt)}</p>
                </div>
              </Card>
            );
            return n.link ? (
              <Link key={n.id} href={n.link} onClick={() => !isRead && handleMarkRead(n.id)} className="block">
                {inner}
              </Link>
            ) : (
              <button key={n.id} onClick={() => !isRead && handleMarkRead(n.id)} className="block w-full text-left">
                {inner}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
