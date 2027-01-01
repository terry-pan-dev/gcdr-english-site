import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  memberApi,
  type ActivityRow,
  type MemberRow,
} from "../../lib/admin-api";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { SidebarTrigger } from "../ui/sidebar";
import { OldSiteImport } from "./OldSiteImport";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";

type Status = MemberRow["status"];

const PAGE_SIZE = 25;

const STATUS: Record<Status, { label: string; color: string }> = {
  pending: {
    label: "Waiting for approval",
    color: "bg-amber-100 text-amber-800 border-amber-200",
  },
  active: {
    label: "Active",
    color: "bg-green-100 text-green-800 border-green-200",
  },
  disabled: {
    label: "Disabled",
    color: "bg-slate-200 text-slate-700 border-slate-300",
  },
};

const REASONS: Record<NonNullable<MemberRow["review"]>[number], string> = {
  name: "The name looks like an advertisement",
  ip: "Many new members from the same network address",
  domain: "Many new members with the same unusual email domain",
  rush: "Many new members at the same time",
};

const SITES = { en: "On the English site", zh: "On the Chinese site" };

const ACTIONS: Record<string, string> = {
  register: "Registered",
  login: "Logged in",
  "login-refused": "Login refused: disabled",
  "password-wrong": "Wrong password",
  "password-set": "Set a password",
  added: "Added by an admin",
  imported: "Imported from the old site",
  renamed: "Name changed",
  "status-active": "Approved or enabled",
  "status-disabled": "Disabled",
  "status-pending": "Set to waiting",
  deleted: "Account deleted",
};

const COUNTRIES = new Intl.DisplayNames("en", { type: "region" });

const formatTime = (time?: string) =>
  time
    ? new Date(time).toLocaleString("en-AU", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Never";

// The last list, so that the section opens without a wait. Each opening also
// reads the list again.
let lastMembers: MemberRow[] | null = null;

export async function preloadMembers() {
  const { data } = await memberApi.list();
  lastMembers ??= data?.members ?? null;
}

export function MemberManager() {
  const [members, setMembers] = useState(lastMembers);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // The member whose activity is open, or "all"
  const [activityOf, setActivityOf] = useState<MemberRow | "all" | null>(null);

  const load = useCallback(async () => {
    const result = await memberApi.list();
    setError(result.error ?? "");
    if (result.data) setMembers(result.data.members);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (members) lastMembers = members;
  }, [members]);

  const change = async (
    member: MemberRow,
    changes: Partial<Pick<MemberRow, "status" | "name">>,
  ) => {
    setBusyId(member.id);
    const { data, error } = await memberApi.change(member.id, changes);
    setBusyId(null);
    if (!data) {
      toast.error(error);
      return;
    }
    setMembers(
      (rows) => rows?.map((row) => (row.id === data.id ? data : row)) ?? null,
    );
    toast.success(
      `${data.name}: ${STATUS[data.status].label}${data.isTold ? ". The member got an email." : ""}`,
    );
    if (data.isTold === false) {
      toast.warning("The email about the approval was not sent.");
    }
  };

  const rename = (member: MemberRow) => {
    const name = prompt(`New name for ${member.email}`, member.name);
    if (name && name !== member.name) void change(member, { name });
  };

  const remove = async (member: MemberRow) => {
    const question = `Delete the account of ${member.name} (${member.email})? You cannot undo this. To block a person, use "Disable", because a deleted person can register again, usually without an approval.`;
    if (!confirm(question)) return;
    setBusyId(member.id);
    const { error } = await memberApi.delete(member.id);
    setBusyId(null);
    if (error) {
      toast.error(error);
      return;
    }
    setMembers((rows) => rows?.filter((row) => row.id !== member.id) ?? null);
    toast.success("Account deleted");
  };

  const count = (value: Status) =>
    members?.filter((member) => member.status === value).length ?? 0;

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = (members ?? []).filter(
    (member) =>
      (!status || member.status === status) &&
      words.every((word) =>
        `${member.name} ${member.email}`.toLowerCase().includes(word),
      ),
  );
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = found.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const show = (value: Status | null) => {
    setStatus(value);
    setPage(1);
  };

  return (
    <>
      <div className="border-b bg-background h-16 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1" />
          <h1 className="text-2xl font-semibold">Members</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setActivityOf("all")}>
            Activity
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsImporting(!isImporting)}
          >
            Import
          </Button>
          <Button onClick={() => setIsAdding(!isAdding)}>Add member</Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-4">
        {isAdding && (
          <AddMember
            onAdded={(member) => {
              setMembers((rows) => [member, ...(rows ?? [])]);
              setIsAdding(false);
            }}
          />
        )}

        {isImporting && <OldSiteImport onDone={() => void load()} />}

        {activityOf && (
          <Activity
            key={activityOf === "all" ? "all" : activityOf.id}
            member={activityOf}
            members={members ?? []}
            onClose={() => setActivityOf(null)}
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={status === null ? "default" : "outline"}
            aria-pressed={status === null}
            onClick={() => show(null)}
          >
            All ({members?.length ?? 0})
          </Button>
          {(Object.keys(STATUS) as Status[]).map((value) => (
            <Button
              key={value}
              variant={status === value ? "default" : "outline"}
              aria-pressed={status === value}
              onClick={() => show(value)}
            >
              {STATUS[value].label} ({count(value)})
            </Button>
          ))}
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search name or email"
            aria-label="Search members"
            className="ml-auto w-full sm:w-80 border-slate-300 bg-white"
          />
        </div>

        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {!members && !error && (
          <p className="text-muted-foreground">Loading members...</p>
        )}
        {members && visible.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">
            No members found.
          </p>
        )}

        {visible.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead>Last login</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.name}</TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>
                      <Badge className={STATUS[member.status].color}>
                        {STATUS[member.status].label}
                      </Badge>
                      {member.review?.map((reason) => (
                        <span
                          key={reason}
                          className="block text-xs text-slate-500"
                        >
                          {REASONS[reason]}
                        </span>
                      ))}
                    </TableCell>
                    <TableCell>
                      {formatTime(member.createdAt)}
                      {member.language && (
                        <span className="block text-xs text-slate-500">
                          {SITES[member.language]}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{formatTime(member.lastLoginAt)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {member.status !== "active" && (
                          <Button
                            size="sm"
                            disabled={busyId === member.id}
                            onClick={() =>
                              void change(member, { status: "active" })
                            }
                          >
                            {member.status === "pending" ? "Approve" : "Enable"}
                          </Button>
                        )}
                        {member.status !== "disabled" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === member.id}
                            onClick={() =>
                              void change(member, { status: "disabled" })
                            }
                          >
                            Disable
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setActivityOf(member)}
                        >
                          Activity
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === member.id}
                          onClick={() => rename(member)}
                        >
                          Rename
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busyId === member.id}
                          onClick={() => void remove(member)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-end gap-3">
            <span className="text-sm text-muted-foreground">
              Page {currentPage} of {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === pages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

function AddMember({ onAdded }: { onAdded: (member: MemberRow) => void }) {
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { data, error } = await memberApi.add({
      name: String(form.get("name")),
      email: String(form.get("email")),
    });
    setBusy(false);
    if (data) {
      toast.success(`${data.name} is a member now`);
      onAdded(data);
    } else {
      toast.error(error);
    }
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Name
          <Input
            name="name"
            maxLength={40}
            required
            disabled={busy}
            className="mt-1 border-slate-300 bg-white"
          />
        </label>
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
          {busy ? "Adding..." : "Add"}
        </Button>
        <p className="text-sm text-muted-foreground basis-full">
          The member needs no approval, and logs in with an email from the login
          page. This form sends no email.
        </p>
      </form>
    </Card>
  );
}

function Activity({
  member,
  members,
  onClose,
}: {
  member: MemberRow | "all";
  members: MemberRow[];
  onClose: () => void;
}) {
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [error, setError] = useState("");
  const id = member === "all" ? undefined : member.id;

  useEffect(() => {
    void memberApi.activity(id).then((result) => {
      setError(result.error ?? "");
      setRows(result.data?.activity ?? []);
    });
  }, [id]);

  const nameOf = (memberId: string) =>
    members.find((row) => row.id === memberId)?.name ?? "Deleted member";

  return (
    <Card className="p-4 gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">
          {member === "all" ? "Activity of all members" : member.name}
        </h2>
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {!rows && <p className="text-muted-foreground">Loading activity...</p>}
      {rows?.length === 0 && !error && (
        <p className="text-muted-foreground">
          No activity in the last 90 days.
        </p>
      )}
      {rows && rows.length > 0 && (
        <div className="max-h-80 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                {member === "all" && <TableHead>Member</TableHead>}
                <TableHead>Action</TableHead>
                <TableHead>Detail</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Network address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatTime(row.time)}</TableCell>
                  {member === "all" && (
                    <TableCell>{nameOf(row.memberId)}</TableCell>
                  )}
                  <TableCell>{ACTIONS[row.action] ?? row.action}</TableCell>
                  <TableCell>
                    {[row.detail, row.admin && `Admin ${row.admin}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </TableCell>
                  <TableCell>
                    {row.country && (COUNTRIES.of(row.country) ?? row.country)}
                  </TableCell>
                  <TableCell>{row.ip}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
