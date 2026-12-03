'use client';

import { useState } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import {
  formatDate,
  Pager,
  Panel,
  SearchBox,
  Spinner,
  StatusPill,
  TableState,
  usePaginatedList,
} from './shared';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CREATOR';
  githubUsername: string;
  isActive: boolean;
  createdAt: string;
}

export function UsersPanel({ currentUserId }: { currentUserId: string }) {
  const list = usePaginatedList<AdminUser>('/admin/users');
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');

  async function update(user: AdminUser, patch: Partial<Pick<AdminUser, 'isActive' | 'role'>>) {
    if (patch.isActive === false && !window.confirm(`Deactivate ${user.email}? They will be signed out.`)) {
      return;
    }
    setBusyId(user.id);
    setActionError('');
    try {
      await apiFetch(`/admin/users/${user.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await list.reload();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Update failed.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <Panel
      title="Users"
      actions={<SearchBox value={list.search} onChange={list.setSearch} placeholder="Search name, email or GitHub" />}
    >
      {actionError && (
        <p role="alert" className="mb-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {actionError}
        </p>
      )}
      <TableState loading={list.loading} error={list.error} empty={!list.data?.items.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-ink/50">
              <tr>
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 pr-4 font-medium">GitHub</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">Joined</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.data?.items.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-white">
                        {u.name} {isSelf && <span className="text-xs text-primary">(you)</span>}
                      </p>
                      <p className="text-xs text-ink/45">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink/70">
                      {u.githubUsername ? `@${u.githubUsername}` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <label className="sr-only" htmlFor={`role-${u.id}`}>
                        Role for {u.email}
                      </label>
                      <select
                        id={`role-${u.id}`}
                        value={u.role}
                        disabled={isSelf || busyId === u.id}
                        onChange={(e) => update(u, { role: e.target.value as AdminUser['role'] })}
                        className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs text-white disabled:opacity-50"
                      >
                        <option value="CREATOR">Creator</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusPill status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="py-3 pr-4 text-xs text-ink/55">{formatDate(u.createdAt)}</td>
                    <td className="py-3 text-right">
                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => update(u, { isActive: !u.isActive })}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                            u.isActive
                              ? 'border-danger/40 text-danger hover:bg-danger/10'
                              : 'border-primary/40 text-primary hover:bg-primary/10'
                          }`}
                        >
                          {busyId === u.id && <Spinner />}
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {list.data && (
          <Pager page={list.page} totalPages={list.data.totalPages} total={list.data.total} onPage={list.setPage} />
        )}
      </TableState>
    </Panel>
  );
}
