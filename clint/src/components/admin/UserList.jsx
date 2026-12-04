import React, { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { Copy, RefreshCw, Search, Trash2, X } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import EditUserModal from './EditUserModal';
import { StatusPill } from '../ui/MotionPrimitives';

const UserList = ({ onUpdate, onError }) => {
  const [users, setUsers] = useState([]);
  const [filterRole, setFilterRole] = useState('');
  const [filterActive, setFilterActive] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [resetBanner, setResetBanner] = useState(null);

  const callbacksRef = useRef({ onUpdate, onError });
  callbacksRef.current = { onUpdate, onError };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterRole) params.role = filterRole;
      if (filterActive !== '') params.isActive = filterActive;

      const response = await api.get('/admin/users', { params });
      setUsers(response.data || []);
    } catch {
      callbacksRef.current.onError?.('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [filterRole, filterActive]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleResetPassword = async (user) => {
    if (!window.confirm(`Reset password for ${user.name}?`)) return;
    try {
      const response = await api.post(`/admin/reset-password/${user._id}`, {});
      setResetBanner({
        name: user.name,
        email: user.email,
        password: response.data.newPassword,
      });
      toast.success('Temporary password generated');
      callbacksRef.current.onUpdate?.();
    } catch {
      callbacksRef.current.onError?.('Failed to reset password');
    }
  };

  const handleStatusChange = async (userId, isActive) => {
    try {
      await api.put(`/admin/user/${userId}`, { isActive });
      callbacksRef.current.onUpdate?.();
      fetchUsers();
    } catch {
      callbacksRef.current.onError?.('Failed to update user status');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Permanently delete ${user.name} (${user.role})? This cannot be undone.`)) return;
    try {
      const res = await api.delete(`/admin/user/${user._id}`);
      toast.success(res.data?.message || 'User deleted');
      callbacksRef.current.onUpdate?.();
      fetchUsers();
    } catch (err) {
      callbacksRef.current.onError?.(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.class || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q) ||
      (u.profile?.uniqueId || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <ThemeCard className="!p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold text-slate-500 mb-1">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, ID, class..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Role</label>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
            >
              <option value="">All Roles</option>
              <option value="student">Students</option>
              <option value="teacher">Faculty</option>
              <option value="admin">Admins</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Status</label>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <button
            type="button"
            onClick={fetchUsers}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </ThemeCard>

      {resetBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs">
          <div>
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              Password reset for {resetBanner.name} ({resetBanner.email}):
            </span>{' '}
            <strong className="font-mono-num text-sm">{resetBanner.password}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`Email: ${resetBanner.email}\nPassword: ${resetBanner.password}`);
                toast.success('Copied!');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#17b88b] px-2.5 py-1 font-semibold text-white cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
            <button
              type="button"
              onClick={() => setResetBanner(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading directory...</div>
      ) : (
        <ThemeCard className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-white/5">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Class / Dept</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user._id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-sm">{user.name}</div>
                        <div className="text-xs text-slate-500">{user.email}</div>
                        {user.profile?.uniqueId && (
                          <div className="font-mono-num text-[11px] text-slate-400">
                            ID: {user.profile.uniqueId}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill
                          status={
                            user.role === 'admin' ? 'info' : user.role === 'teacher' ? 'warning' : 'success'
                          }
                        >
                          {user.role}
                        </StatusPill>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {user.class || user.department || 'N/A'}
                        {user.role === 'teacher' && user.profile?.subjects?.length > 0 && (
                          <div className="text-[11px] text-slate-400">
                            {user.profile.subjects.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={user.isActive ? 'success' : 'danger'}>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </StatusPill>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(user);
                              setShowEditModal(true);
                            }}
                            className="text-[#17b88b] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(user)}
                            className="text-amber-600 hover:underline cursor-pointer"
                          >
                            Reset PW
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(user._id, !user.isActive)}
                            className={`hover:underline cursor-pointer ${
                              user.isActive ? 'text-orange-500' : 'text-emerald-600'
                            }`}
                          >
                            {user.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            title="Delete user"
                            className="text-rose-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ThemeCard>
      )}

      {showEditModal && editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => {
            setShowEditModal(false);
            setEditingUser(null);
          }}
          onSuccess={() => {
            setShowEditModal(false);
            setEditingUser(null);
            callbacksRef.current.onUpdate?.();
            fetchUsers();
          }}
          onError={(msg) => callbacksRef.current.onError?.(msg)}
        />
      )}
    </div>
  );
};

export default UserList;
