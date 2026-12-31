import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { adminUserApi, type AdminRow } from "../../lib/admin-api";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { SidebarTrigger } from "../ui/sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";

const WAITING = "bg-amber-100 text-amber-800 border-amber-200";

const STATUS: Record<AdminRow["status"], { label: string; color: string }> = {
  invited: { label: "Invited", color: WAITING },
  expired: {
    label: "Invitation expired",
    color: "bg-red-100 text-red-800 border-red-200",
  },
  "no-2fa": { label: "No 2FA yet", color: WAITING },
  active: {
    label: "Active",
    color: "bg-green-100 text-green-800 border-green-200",
  },
  disabled: {
    label: "Disabled",
    color: "bg-slate-200 text-slate-700 border-slate-300",
  },
};

/** False while the invitation is open. */
const isSetUp = ({ status }: AdminRow) =>
  status === "active" || status === "disabled";

const formatTime = (time: string) =>
  new Date(time).toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function AdminManager() {
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [error, setError] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    void adminUserApi.list().then(({ data, error }) => {
      setError(error ?? "");
      if (data) setAdmins(data.admins);
    });
  }, []);

  const resend = async (admin: AdminRow) => {
    setBusyId(admin.id);
    const { data, error } = await adminUserApi.resend(admin.id);
    setBusyId(null);
    if (!data) {
      toast.error(error);
      return;
    }
    setAdmins(
      (rows) => rows?.map((row) => (row.id === data.id ? data : row)) ?? null,
    );
    toast.success(`New invitation sent to ${data.email}`);
  };

  const selectReviewer = async (admin: AdminRow) => {
    const isOn = !admin.isReviewer;
    setBusyId(admin.id);
    const { error } = await adminUserApi.selectReviewer(
      isOn ? admin.id : undefined,
    );
    setBusyId(null);
    if (error) {
      toast.error(error);
      return;
    }
    setAdmins(
      (rows) =>
        rows?.map((row) => ({
          ...row,
          isReviewer: isOn && row.id === admin.id,
        })) ?? null,
    );
    toast.success(
      isOn
        ? `${admin.email} gets the emails about waiting members`
        : "Nobody gets the emails about waiting members",
    );
  };

  const remove = async (admin: AdminRow) => {
    const question = isSetUp(admin)
      ? `Remove ${admin.email} from the admins? This person loses the access to the dashboard immediately. You cannot undo this, but you can send a new invitation.`
      : `Cancel the invitation of ${admin.email}?`;
    if (!confirm(question)) return;
    setBusyId(admin.id);
    const { error } = await adminUserApi.remove(admin.id);
    setBusyId(null);
    if (error) {
      toast.error(error);
      return;
    }
    setAdmins((rows) => rows?.filter((row) => row.id !== admin.id) ?? null);
    toast.success(isSetUp(admin) ? "Admin removed" : "Invitation cancelled");
  };

  const reviewer = admins?.find((admin) => admin.isReviewer);

  return (
    <>
      <div className="border-b bg-background h-16 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1" />
          <h1 className="text-2xl font-semibold">Admins</h1>
        </div>
        <Button onClick={() => setIsInviting(!isInviting)}>Invite admin</Button>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-4">
        {isInviting && (
          <InviteAdmin
            onInvited={(admin) => {
              setAdmins((rows) => [...(rows ?? []), admin]);
              setIsInviting(false);
            }}
          />
        )}

        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {!admins && !error && (
          <p className="text-muted-foreground">Loading admins...</p>
        )}

        {admins &&
          (reviewer ? (
            <p className="text-sm text-muted-foreground">
              Most new members can start immediately. When the site is not sure
              about a person, {reviewer.email} gets an email to approve or
              refuse that person in "Members".
            </p>
          ) : (
            <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Most new members can start immediately. When the site is not sure
              about a person, an admin must approve that person in "Members",
              but nobody gets an email about it now. Press "Email this admin
              about approvals" for the admin who must do this work.
            </p>
          ))}

        {admins && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Invited by</TableHead>
                  <TableHead>Last invitation</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {admins.map((admin) => (
                  <TableRow key={admin.id}>
                    <TableCell className="font-medium">
                      {admin.email}
                      {admin.isYou && " (you)"}
                    </TableCell>
                    <TableCell>
                      <Badge className={STATUS[admin.status].color}>
                        {STATUS[admin.status].label}
                      </Badge>
                      {admin.isReviewer && (
                        <span className="block text-xs text-slate-500">
                          Gets emails about approvals
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{admin.invitedBy ?? "Added in AWS"}</TableCell>
                    <TableCell>
                      {admin.sentAt && formatTime(admin.sentAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {(admin.status === "active" || admin.isReviewer) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === admin.id}
                            onClick={() => void selectReviewer(admin)}
                          >
                            {admin.isReviewer
                              ? "Stop approval emails"
                              : "Email this admin about approvals"}
                          </Button>
                        )}
                        {!isSetUp(admin) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === admin.id}
                            onClick={() => void resend(admin)}
                          >
                            Send again
                          </Button>
                        )}
                        {!admin.isYou && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === admin.id}
                            onClick={() => void remove(admin)}
                          >
                            {isSetUp(admin) ? "Remove" : "Cancel invitation"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}

function InviteAdmin({ onInvited }: { onInvited: (admin: AdminRow) => void }) {
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setBusy(true);
    const { data, error } = await adminUserApi.invite(email);
    setBusy(false);
    if (data) {
      toast.success(`Invitation sent to ${data.email}`);
      onInvited(data);
    } else {
      toast.error(error);
    }
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Email
          <Input
            name="email"
            type="email"
            required
            disabled={busy}
            className="mt-1 w-72 border-slate-300 bg-white"
          />
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? "Sending..." : "Send invitation"}
        </Button>
        <p className="text-sm text-muted-foreground basis-full">
          An admin can use all parts of this dashboard, and can invite other
          admins. The email has an initial password that works for 24 hours.
        </p>
      </form>
    </Card>
  );
}
