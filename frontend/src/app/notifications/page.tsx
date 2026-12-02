"use client";

import { StudentShell } from "@/components/layout/StudentShell";
import { NotificationInbox } from "@/components/notifications/NotificationInbox";
import { StrikeAppealPanel } from "@/components/notifications/StrikeAppealPanel";
import { StudentPageSkeleton } from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";

export default function NotificationsPage() {
  const { user, pass, walletBalance, loading } = useStudentSession();

  if (loading || !user) {
    return <StudentPageSkeleton title="Đang tải Thông báo & Strike..." />;
  }

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb="Thông báo & Strike"
      title="Trung tâm Thông báo & Khiếu nại Strike"
    >
      <div className="mx-auto grid max-w-6xl items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <NotificationInbox />
        </div>
        <div className="lg:col-span-5">
          <StrikeAppealPanel user={user} />
        </div>
      </div>
    </StudentShell>
  );
}
