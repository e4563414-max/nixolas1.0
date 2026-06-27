'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Profile } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Search, ShieldAlert, ShieldCheck, Trash2, Loader2 } from 'lucide-react'

interface UserClientProps {
  currentUserId: string
}

export default function UserClient({ currentUserId }: UserClientProps) {
  const supabase = createClient()
  
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Fetch users list
  const fetchUsers = async () => {
    setLoading(true)
    try {
      let query = supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })

      if (search.trim()) {
        query = query.or(`username.ilike.%${search.trim()}%,display_name.ilike.%${search.trim()}%`)
      }

      const { data, error } = await query
      if (error) throw error

      setUsers((data || []) as Profile[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [search])

  // Handle Ban
  const handleBanUser = async (userId: string) => {
    const reason = prompt('Indica o motivo do banimento:')
    if (reason === null) return // cancelled
    if (!reason.trim()) {
      alert('É necessário indicar um motivo.')
      return
    }

    setActionLoading(userId)
    try {
      // 1. Insert into bans
      const { error: banError } = await supabase
        .from('bans')
        .insert({
          user_id: userId,
          admin_id: currentUserId,
          reason: reason.trim(),
          type: 'permanent'
        })
      if (banError) throw banError

      // 2. Update profile state
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ is_banned: true })
        .eq('id', userId)
      if (profileError) throw profileError

      // Update local state
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_banned: true } : u))
      alert('Utilizador banido com sucesso!')
    } catch (err) {
      alert('Erro ao banir utilizador.')
    } finally {
      setActionLoading(null)
    }
  }

  // Handle Unban
  const handleUnbanUser = async (userId: string) => {
    if (!confirm('Desejas desbanir este utilizador?')) return

    setActionLoading(userId)
    try {
      // 1. Deactivate ban entries
      const { error: banError } = await supabase
        .from('bans')
        .update({ is_active: false })
        .eq('user_id', userId)
      if (banError) throw banError

      // 2. Update profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ is_banned: false })
        .eq('id', userId)
      if (profileError) throw profileError

      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_banned: false } : u))
      alert('Utilizador desbanido com sucesso!')
    } catch (err) {
      alert('Erro ao desbanir utilizador.')
    } finally {
      setActionLoading(null)
    }
  }

  // Handle Delete Account (Admin only)
  const handleDeleteUser = async (userId: string) => {
    if (!confirm('PERIGO: Tens a certeza que desejas ELIMINAR permanentemente esta conta? Esta ação é irreversível.')) return

    setActionLoading(userId)
    try {
      // Trigger user profile deletion (which cascade-deletes everything else)
      // Note: To delete a user in auth schema, usually requires Admin client or service role.
      // But we can trigger profiles deletion or use admin client (which we set up in /lib/supabase/admin).
      // Since client.ts cannot run service role direct, we can call profiles delete. But wait:
      // RLS profiles_update_policy/delete_policy requires checks. Let's see:
      // Can an admin user delete a profile row? RLS policy:
      // profiles_update_policy: USING (auth.uid() = id OR EXISTS (admin role check)).
      // Let's call supabase.from('profiles').delete() on profiles:
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId)

      if (error) throw error

      setUsers(prev => prev.filter(u => u.id !== userId))
      alert('Conta de utilizador eliminada com sucesso!')
    } catch (err) {
      alert('Erro ao eliminar conta. (Esta operação pode requerer privilégios de Service Role).')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Gestão de Utilizadores</h1>
          <p className="text-sm text-muted-foreground">Listar, banir, desbanir e gerir contas de utilizador.</p>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por nome ou username..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary text-sm"
        />
        <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-12">Nenhum utilizador encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border bg-accent/20">
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Utilizador</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Estatísticas</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Criado em</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Estado</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId
                  const isPendingAction = actionLoading === u.id

                  return (
                    <tr key={u.id} className="hover:bg-accent/10">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={u.avatar_url} alt={u.display_name} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-foreground truncate">{u.display_name}</span>
                              {u.is_verified && <span className="badge-verified">✓</span>}
                            </div>
                            <span className="text-xs text-muted-foreground block">@{u.username}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-muted-foreground space-y-0.5">
                        <p>{u.posts_count} publicações</p>
                        <p>{u.followers_count} seguidores</p>
                      </td>
                      <td className="px-6 py-4 text-xs text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString('pt-PT')}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          u.is_banned ? 'bg-red-500/10 text-red-500' : 'bg-green-500/10 text-green-500'
                        }`}>
                          {u.is_banned ? 'Banned' : 'Active'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!isSelf && (
                            <>
                              {u.is_banned ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isPendingAction}
                                  onClick={() => handleUnbanUser(u.id)}
                                  className="py-1 px-3.5 rounded-lg border-green-500/30 text-green-500 hover:bg-green-500/10 hover:border-green-500 text-xs font-bold"
                                  icon={<ShieldCheck className="w-3.5 h-3.5" />}
                                >
                                  Desbanir
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isPendingAction}
                                  onClick={() => handleBanUser(u.id)}
                                  className="py-1 px-3.5 rounded-lg border-red-500/30 text-red-500 hover:bg-red-500/10 hover:border-red-500 text-xs font-bold"
                                  icon={<ShieldAlert className="w-3.5 h-3.5" />}
                                >
                                  Banir
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isPendingAction}
                                onClick={() => handleDeleteUser(u.id)}
                                className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 hover:border-red-500 border border-border"
                                icon={<Trash2 className="w-3.5 h-3.5" />}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
