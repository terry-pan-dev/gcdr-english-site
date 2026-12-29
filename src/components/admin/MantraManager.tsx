import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  mantraApi,
  memberApi,
  type AdminPersonRow,
  type HistoryRow,
  type MantraOverview,
  type MemberRow,
} from "../../lib/admin-api";
import { MAX_COUNT } from "../../lib/members/mantra";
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

const ACTIONS: Record<string, string> = {
  report: "Reported",
  auto: "Set the automatic number",
  "auto-stop": "Stopped the automatic number",
  corrected: "Total corrected",
  added: "Added by an admin",
  imported: "Imported from the old site",
  hidden: "Hidden from the list",
  shown: "Shown in the list again",
  connected: "Connected the counts of a person without an account",
};

const INPUT = "mt-1 border-slate-300 bg-white";
const format = (value: number) => value.toLocaleString("en-AU");

type Panel =
  | { type: "add" }
  | { type: "history"; person?: AdminPersonRow }
  | { type: "edit"; person: AdminPersonRow }
  | { type: "connect"; person: AdminPersonRow };

export function MantraManager() {
  const [data, setData] = useState<MantraOverview | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await mantraApi.list();
    setError(result.error ?? "");
    if (result.data) setData(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onSaved = (message: string) => {
    toast.success(message);
    setPanel(null);
    void load();
  };

  const setHidden = async (person: AdminPersonRow, hidden: boolean) => {
    setBusyId(person.id);
    const { error } = await mantraApi.change(person.id, { hidden });
    setBusyId(null);
    if (error) toast.error(error);
    else onSaved(`${person.name}: ${hidden ? "hidden" : "shown again"}`);
  };

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const people = (data?.people ?? []).filter((person) =>
    words.every((word) => person.name.toLowerCase().includes(word)),
  );

  return (
    <>
      <div className="border-b bg-background h-16 flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1" />
          <h1 className="text-2xl font-semibold">Guan Yin Mantra</h1>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setPanel({ type: "history" })}
          >
            History
          </Button>
          <Button onClick={() => setPanel({ type: "add" })}>Add person</Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-4">
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {!data && !error && (
          <p className="text-muted-foreground">Loading counts...</p>
        )}

        {data && (
          <Card className="p-4">
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Figure name="Total" value={format(data.total)} />
              <Figure name="Today" value={format(data.today)} />
              <Figure
                name={`Goal: ${format(data.goal)}`}
                value={`${((data.total / data.goal) * 100).toFixed(1)}%`}
              />
              <Figure
                name="People (with an automatic number)"
                value={`${data.people.length} (${data.people.filter((person) => person.auto).length})`}
              />
            </dl>
          </Card>
        )}

        {panel?.type === "add" && (
          <AddPerson onSaved={onSaved} onClose={() => setPanel(null)} />
        )}
        {panel?.type === "edit" && (
          <EditPerson
            key={`${panel.person.id} ${panel.person.total}`}
            person={panel.person}
            onSaved={onSaved}
            onClose={() => setPanel(null)}
          />
        )}
        {panel?.type === "connect" && (
          <ConnectPerson
            key={panel.person.id}
            person={panel.person}
            people={data?.people ?? []}
            onSaved={onSaved}
            onClose={() => setPanel(null)}
          />
        )}
        {panel?.type === "history" && (
          <History
            key={panel.person?.id ?? "all"}
            person={panel.person}
            people={data?.people ?? []}
            onClose={() => setPanel(null)}
          />
        )}

        {data && (
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name"
            aria-label="Search people"
            className="w-full sm:w-80 border-slate-300 bg-white"
          />
        )}
        {data && people.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">
            No people found.
          </p>
        )}
        {people.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Today</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Automatic number</TableHead>
                  <TableHead>First day</TableHead>
                  <TableHead>Last day</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {people.map((person) => (
                  <TableRow key={person.id}>
                    <TableCell className="font-medium">
                      {person.name}{" "}
                      {!person.isMember && (
                        <Badge variant="outline">No account</Badge>
                      )}{" "}
                      {person.hidden && <Badge variant="outline">Hidden</Badge>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {format(person.today)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {format(person.total)}
                    </TableCell>
                    <TableCell>
                      {person.auto
                        ? `${format(person.auto.daily)} each day${person.auto.until ? ` until ${person.auto.until}` : ""}`
                        : "None"}
                    </TableCell>
                    <TableCell>{person.since}</TableCell>
                    <TableCell>{person.last ?? "None"}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {!person.isMember && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPanel({ type: "connect", person })
                            }
                          >
                            Connect to a member
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={() => setPanel({ type: "edit", person })}
                        >
                          Change count
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPanel({ type: "history", person })}
                        >
                          History
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === person.id}
                          onClick={() => void setHidden(person, !person.hidden)}
                        >
                          {person.hidden ? "Show" : "Hide"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
        {data && (
          <p className="text-sm text-muted-foreground">
            A hidden person is not in the list on the website, but the counts
            stay in the total.
          </p>
        )}
      </div>
    </>
  );
}

const Figure = ({ name, value }: { name: string; value: string }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{name}</dt>
    <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
  </div>
);

interface FormProps {
  onSaved: (message: string) => void;
  onClose: () => void;
}

/** Sends one request at a time. */
function useSave(onSaved: FormProps["onSaved"]) {
  const [busy, setBusy] = useState(false);
  const save = async (request: Promise<{ error?: string }>, text: string) => {
    setBusy(true);
    const { error } = await request;
    setBusy(false);
    if (error) toast.error(error);
    else onSaved(text);
  };
  return { busy, save };
}

function AddPerson({ onSaved, onClose }: FormProps) {
  const { busy, save } = useSave(onSaved);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    void save(mantraApi.add(name), `${name} is in the list now`);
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
            className={INPUT}
          />
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? "Adding..." : "Add"}
        </Button>
        <Button variant="outline" type="button" onClick={onClose}>
          Close
        </Button>
        <p className="text-sm text-muted-foreground basis-full">
          For a person without an account. Members come into the list with their
          first report. Use "Change count" to give the person a number.
        </p>
      </form>
    </Card>
  );
}

const MATCHES = 10;

/** Gives the numbers of a person without an account to a member. */
function ConnectPerson({
  person,
  people,
  onSaved,
  onClose,
}: FormProps & { person: AdminPersonRow; people: AdminPersonRow[] }) {
  const { busy, save } = useSave(onSaved);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(person.name);
  const [memberId, setMemberId] = useState("");

  useEffect(() => {
    void memberApi.list().then((result) => {
      setError(result.error ?? "");
      setMembers(result.data?.members ?? []);
    });
  }, []);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (members ?? []).filter(({ name, email }) =>
    words.every((word) => `${name} ${email}`.toLowerCase().includes(word)),
  );
  const member = matches.slice(0, MATCHES).find(({ id }) => id === memberId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!member) return;
    void save(
      mantraApi.change(person.id, { memberId: member.id }),
      `${member.email} has the counts of ${person.name} now`,
    );
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="text-lg font-semibold">
          Connect {person.name} ({format(person.total)}) to a member
        </h2>
        <label className="block text-sm">
          Name or email of the member
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            disabled={busy}
            className={`${INPUT} sm:w-80`}
          />
        </label>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {!members && (
          <p className="text-muted-foreground">Loading members...</p>
        )}
        {members && !error && matches.length === 0 && (
          <p className="text-muted-foreground">No members found.</p>
        )}
        {matches.slice(0, MATCHES).map(({ id, name, email, status }) => {
          const own = people.find((row) => row.id === id);
          return (
            <label key={id} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="member"
                checked={memberId === id}
                onChange={() => setMemberId(id)}
                disabled={busy}
              />
              <span>
                {name}, {email} ({status}
                {own && `, has a total of ${format(own.total)}`})
              </span>
            </label>
          );
        })}
        {matches.length > MATCHES && (
          <p className="text-sm text-muted-foreground">
            {matches.length - MATCHES} more. Write more of the name or email.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          The counts are added to the counts of this member. You cannot undo
          this.
        </p>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || !member}>
            {busy ? "Connecting..." : "Connect"}
          </Button>
          <Button variant="outline" type="button" onClick={onClose}>
            Close
          </Button>
        </div>
      </form>
    </Card>
  );
}

function EditPerson({
  person,
  onSaved,
  onClose,
}: FormProps & { person: AdminPersonRow }) {
  const { busy, save } = useSave(onSaved);
  const { id, name, total, auto } = person;

  const correct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newTotal = Number(form.get("total"));
    void save(
      mantraApi.change(id, {
        total: newTotal,
        oldTotal: total,
        reason: String(form.get("reason")),
      }),
      `${name}: the total is ${format(newTotal)} now`,
    );
  };

  const changeAuto = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const daily = Number(form.get("daily"));
    const until = String(form.get("until")) || undefined;
    void save(
      mantraApi.change(id, {
        auto: daily > 0 ? { daily, until } : null,
        reason: String(form.get("reason")),
      }),
      `${name}: the automatic number is ${daily > 0 ? format(daily) : "off"}`,
    );
  };

  const reason = (
    <label className="text-sm grow">
      Reason (for the history)
      <Input
        name="reason"
        maxLength={200}
        required
        disabled={busy}
        className={INPUT}
      />
    </label>
  );

  return (
    <Card className="p-4 gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">{name}</h2>
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <form onSubmit={correct} className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Total
          <Input
            name="total"
            type="number"
            min={0}
            step={1}
            defaultValue={total}
            required
            disabled={busy}
            className={INPUT}
          />
        </label>
        {reason}
        <Button type="submit" disabled={busy}>
          Save total
        </Button>
      </form>
      <form
        onSubmit={changeAuto}
        className="flex flex-wrap items-end gap-3 border-t pt-4"
      >
        <label className="text-sm">
          Automatic number (0 = off)
          <Input
            name="daily"
            type="number"
            min={0}
            max={MAX_COUNT}
            step={1}
            defaultValue={auto?.daily ?? 0}
            required
            disabled={busy}
            className={INPUT}
          />
        </label>
        <label className="text-sm">
          Last day (optional)
          <Input
            name="until"
            type="date"
            defaultValue={auto?.until}
            disabled={busy}
            className={INPUT}
          />
        </label>
        {reason}
        <Button type="submit" disabled={busy}>
          Save automatic number
        </Button>
      </form>
    </Card>
  );
}

function History({
  person,
  people,
  onClose,
}: {
  person?: AdminPersonRow;
  people: AdminPersonRow[];
  onClose: () => void;
}) {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [error, setError] = useState("");
  const id = person?.id;

  useEffect(() => {
    void mantraApi.history(id).then((result) => {
      setError(result.error ?? "");
      setRows(result.data?.history ?? []);
    });
  }, [id]);

  return (
    <Card className="p-4 gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">
          {person ? `History of ${person.name}` : "The newest 200 changes"}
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
      {!rows && <p className="text-muted-foreground">Loading history...</p>}
      {rows?.length === 0 && !error && (
        <p className="text-muted-foreground">No changes yet.</p>
      )}
      {rows && rows.length > 0 && (
        <div className="max-h-96 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                {!person && <TableHead>Person</TableHead>}
                <TableHead>Change</TableHead>
                <TableHead className="text-right">Total before</TableHead>
                <TableHead className="text-right">Total after</TableHead>
                <TableHead>Day of the person</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {new Date(row.time).toLocaleString("en-AU", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </TableCell>
                  {!person && (
                    <TableCell>
                      {people.find(({ id }) => id === row.personId)?.name}
                    </TableCell>
                  )}
                  <TableCell>
                    {ACTIONS[row.action] ?? row.action}
                    {row.detail && `: ${row.detail}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {format(row.before)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {format(row.after)}
                  </TableCell>
                  <TableCell>
                    {row.date} ({row.zone})
                  </TableCell>
                  <TableCell>
                    {[row.reason, row.admin && `Admin ${row.admin}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
