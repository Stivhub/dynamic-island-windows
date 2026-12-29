import { BellRing } from "lucide-react";
import type { NotificationPayload } from "../types";

interface NotificationBannerProps {
  notification: NotificationPayload;
}

export function NotificationBanner({ notification }: NotificationBannerProps) {
  return (
    <div className="flex h-full w-full items-center gap-3 px-4 py-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 ring-1 ring-sky-400/25">
        <BellRing className="h-[17px] w-[17px] text-sky-300" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12px] font-semibold text-white">
            {notification.title || notification.appName}
          </span>
          <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-white/45">
            {notification.appName}
          </span>
        </div>
        {notification.body && (
          <p className="truncate text-[11.5px] text-white/65 leading-snug">
            {notification.body}
          </p>
        )}
      </div>
    </div>
  );
}
