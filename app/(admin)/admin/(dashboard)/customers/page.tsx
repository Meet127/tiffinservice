"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { useApiData } from "@/lib/api/hooks";
import { apiPatch, getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/lib/store";
import { PageHeader, AdminStatusBadge, Table, Td } from "@/components/admin/shared";
import { Avatar } from "@/components/shared/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDayLabel, cn } from "@/lib/utils";

type AdminCustomerRow = {
  id: string;
  displayName?: string | null;
  createdAt?: string;
  _count?: { orders?: number; subscriptions?: number };
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    status?: string;
    createdAt?: string;
  } | null;
};

const PAGE_SIZE = 10;

export default function AdminCustomersPage() {
  const { data: res, refetch } = useApiData<{ data: AdminCustomerRow[] }>("/api/admin/customers?page=1&pageSize=100");
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const customers = useMemo(() => res?.data ?? [], [res]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const name = c.user?.name ?? c.displayName ?? "";
      const email = c.user?.email ?? "";
      const phone = c.user?.phone ?? "";
      const st = (c.user?.status ?? "ACTIVE").toLowerCase();
      const matchSearch = !q || name.toLowerCase().includes(q) || email.toLowerCase().includes(q) || phone.includes(q);
      const matchStatus = status === "all" || st === status;
      return matchSearch && matchStatus;
    });
  }, [customers, search, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleStatus = async (c: AdminCustomerRow) => {
    const current = (c.user?.status ?? "ACTIVE").toUpperCase();
    const next = current === "ACTIVE" ? "DEACTIVATED" : "ACTIVE";
    try {
      await apiPatch(`/api/admin/customers/${c.id}`, { status: next });
      refetch();
      toast(`Customer ${next === "ACTIVE" ? "activated" : "deactivated"}`, next === "ACTIVE" ? "success" : "info");
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Customers" subtitle={`${customers.length} registered customers`} />

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input className="pl-9" placeholder="Search name, email or phone..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-40">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="deactivated">Deactivated</option>
          <option value="suspended">Suspended</option>
        </Select>
      </Card>

      <Card>
        {paged.length === 0 ? (
          <EmptyState icon={<Users className="h-10 w-10" />} title="No customers found" description="Try adjusting your search or filters." />
        ) : (
          <Table head={["Customer", "Contact", "Orders", "Subscriptions", "Status", "Joined", ""]}>
            {paged.map((c) => {
              const name = c.user?.name ?? c.displayName ?? "Customer";
              const email = c.user?.email ?? "";
              const phone = c.user?.phone ?? "—";
              const st = (c.user?.status ?? "ACTIVE").toLowerCase();
              const joined = c.user?.createdAt ?? c.createdAt ?? "";
              return (
                <tr key={c.id} className="transition-colors hover:bg-muted/40">
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={name} size="sm" />
                      <div>
                        <Link href={`/admin/customers/${c.id}`} className="font-medium text-zinc-900 hover:text-brand-600">{name}</Link>
                        <p className="text-xs text-zinc-400">{email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-zinc-500">{phone}</Td>
                  <Td className="font-medium">{c._count?.orders ?? 0}</Td>
                  <Td className="font-medium">{c._count?.subscriptions ?? 0}</Td>
                  <Td><AdminStatusBadge status={st} /></Td>
                  <Td className="text-zinc-500">{joined ? formatDayLabel(joined.slice(0, 10)) : "—"}</Td>
                  <Td>
                    <Button
                      size="sm"
                      variant={st === "active" ? "outline" : "primary"}
                      className={cn(st !== "active" && "bg-emerald-600 hover:bg-emerald-700")}
                      onClick={() => toggleStatus(c)}
                    >
                      {st === "active" ? "Deactivate" : "Activate"}
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-zinc-500">Page {page} of {totalPages} · {filtered.length} results</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
