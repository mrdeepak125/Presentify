import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import EditUserModal from './EditUserModal';
import { StatusPill } from '../ui/MotionPrimitives';

const UserList = ({ onUpdate, onError }) => {
  const [users, setUsers] = useState([]);
  const [filterRole, setFilterRole] = useState('');
  const [filterActive, setFilterActive] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterRole) params.role = filterRole;
      if (filterActive !== '') params.isActive = filterActive;

      const response = await api.get('/admin/users', { params });
      setUsers(response.data || []);
    } catch {
      onError('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [filterRole, filterActive, onError]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleResetPassword = async (userId) => {
    if (!window.confirm("Reset this user's password?")) return;
    try {
      const response = await api.post(`/admin/reset-password/${userId}`, {});
      window.alert(`New temporary password: ${response.data.newPassword}`);
      onUpdate();
    } catch {
      onError('Failed to reset password');
    }
  };

  const handleStatusChange = async (userId, isActive) => {
    try {
      await api.put(`/admin/user/${userId}`, { isActive });
      onUpdate();
      fetchUsers();
    } catch {
      onError('Failed to update user status');
    }
  };

  return (
    <div className="space-y-4">
      <ThemeCard className="!p-4">
        <div className="flex flex-wrap items-end gap-3">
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
                {users.map((user) => (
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
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={user.isActive ? 'success' : 'danger'}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <div className="flex flex-wrap gap-2">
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
                          onClick={() => handleResetPassword(user._id)}
                          className="text-amber-600 hover:underline cursor-pointer"
                        >
                          Reset PW
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(user._id, !user.isActive)}
                          className={`hover:underline cursor-pointer ${
                            user.isActive ? 'text-rose-500' : 'text-emerald-600'
                          }`}
                        >
                          {user.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
            onUpdate();
            fetchUsers();
          }}
          onError={onError}
        />
      )}
    </div>
  );
};

export default UserList;
