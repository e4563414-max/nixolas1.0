'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { AlertTriangle, Trash2, CheckCircle, ShieldAlert, Loader2 } from 'lucide-react'

interface ReportsClientProps {
  currentUserId: string
}

export default function ReportsClient({ currentUserId }: ReportsClientProps) {
  const supabase = createClient()

  const [reports, setReports] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Fetch reports
  const fetchReports = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('reports')
        .select(`
          *,
          reporter:profiles!reports_reporter_id_fkey(id, username, display_name),
          reported_user:profiles!reports_reported_user_id_fkey(id, username, display_name)
        `)
        .order('created_at', { ascending: false })

      if (error) throw error
      setReports(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [])

  // Action: Dismiss/Ignore Report
  const handleDismissReport = async (reportId: string) => {
    setActionLoading(reportId)
    try {
      const { error } = await supabase
        .from('reports')
        .update({
          status: 'dismissed',
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', reportId)

      if (error) throw error

      setReports(prev => prev.map(r => r.id === reportId ? { ...r, status: 'dismissed' } : r))
      alert('Denúncia ignorada.')
    } catch (err) {
      alert('Erro ao ignorar denúncia.')
    } finally {
      setActionLoading(null)
    }
  }

  // Action: Remove Content
  const handleRemoveContent = async (report: any) => {
    if (!confirm('Desejas remover permanentemente este conteúdo da plataforma?')) return

    setActionLoading(report.id)
    try {
      if (report.post_id) {
        // Soft delete post
        const { error } = await supabase
          .from('posts')
          .update({ is_deleted: true })
          .eq('id', report.post_id)
        if (error) throw error
      } else if (report.comment_id) {
        // Soft delete comment
        const { error } = await supabase
          .from('comments')
          .update({ is_deleted: true })
          .eq('id', report.comment_id)
        if (error) throw error
      }

      // Update report status
      const { error: reportError } = await supabase
        .from('reports')
        .update({
          status: 'resolved',
          admin_notes: 'Conteúdo removido pelo moderador.',
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', report.id)

      if (reportError) throw reportError

      setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'resolved', admin_notes: 'Conteúdo removido pelo moderador.' } : r))
      alert('Conteúdo removido com sucesso!')
    } catch (err) {
      alert('Erro ao remover conteúdo.')
    } finally {
      setActionLoading(null)
    }
  }

  // Action: Ban Reported User
  const handleBanReportedUser = async (report: any) => {
    const reportedUserId = report.reported_user_id || (report.post_id ? report.post?.user_id : null)
    if (!reportedUserId) {
      alert('Não foi possível identificar o autor do conteúdo denunciado.')
      return
    }

    const reason = prompt('Indica o motivo do banimento:')
    if (reason === null) return
    if (!reason.trim()) {
      alert('Indicar o motivo é obrigatório.')
      return
    }

    setActionLoading(report.id)
    try {
      // 1. Create ban
      const { error: banError } = await supabase
        .from('bans')
        .insert({
          user_id: reportedUserId,
          admin_id: currentUserId,
          reason: reason.trim(),
          type: 'permanent'
        })
      if (banError) throw banError

      // 2. Update profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ is_banned: true })
        .eq('id', reportedUserId)
      if (profileError) throw profileError

      // 3. Resolve report
      const { error: reportError } = await supabase
        .from('reports')
        .update({
          status: 'resolved',
          admin_notes: `Utilizador banido. Motivo: ${reason.trim()}`,
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', report.id)
      if (reportError) throw reportError

      // Trigger notify reported user (using notify)
      await supabase
        .from('notifications')
        .insert({
          user_id: report.reporter_id,
          actor_id: currentUserId,
          type: 'report_accepted'
        })

      setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'resolved', admin_notes: `Utilizador banido.` } : r))
      alert('Utilizador banido e denúncia resolvida!')
    } catch (err) {
      alert('Erro ao banir utilizador.')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Gestão de Denúncias</h1>
        <p className="text-sm text-muted-foreground">Revisar denúncias de posts, comentários e perfis.</p>
      </div>

      {/* List */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : reports.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-12">Nenhuma denúncia registada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border bg-accent/20">
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Denunciante</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Alvo</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Motivo</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Detalhes</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground">Estado</th>
                  <th className="px-6 py-4 font-semibold text-muted-foreground text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {reports.map((r) => {
                  const isPendingAction = actionLoading === r.id
                  const isPendingStatus = r.status === 'pending'

                  return (
                    <tr key={r.id} className="hover:bg-accent/10">
                      <td className="px-6 py-4 font-medium">
                        {r.reporter?.display_name}
                        <span className="text-xs text-muted-foreground block">@{r.reporter?.username}</span>
                      </td>
                      <td className="px-6 py-4 font-medium">
                        {r.reported_user ? (
                          <>
                            {r.reported_user?.display_name}
                            <span className="text-xs text-muted-foreground block">@{r.reported_user?.username}</span>
                          </>
                        ) : r.post_id ? (
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Publicação (ID: {r.post_id.slice(0,8)})</span>
                        ) : r.comment_id ? (
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Comentário (ID: {r.comment_id.slice(0,8)})</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Desconhecido</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase bg-red-500/10 text-red-500 border border-red-500/20">
                          {r.reason}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-muted-foreground max-w-xs break-words">
                        {r.description || 'Sem descrição adicional'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          r.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' :
                          r.status === 'resolved' ? 'bg-green-500/10 text-green-500' : 'bg-accent text-muted-foreground'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isPendingStatus && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isPendingAction}
                                onClick={() => handleDismissReport(r.id)}
                                className="py-1 px-2.5 rounded-lg border-border text-foreground hover:bg-accent text-xs font-bold"
                                icon={<CheckCircle className="w-3.5 h-3.5" />}
                              >
                                Ignorar
                              </Button>

                              {(r.post_id || r.comment_id) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isPendingAction}
                                  onClick={() => handleRemoveContent(r)}
                                  className="py-1 px-2.5 rounded-lg border-red-500/30 text-red-500 hover:bg-red-500/10 hover:border-red-500 text-xs font-bold"
                                  icon={<Trash2 className="w-3.5 h-3.5" />}
                                >
                                  Remover
                                </Button>
                              )}

                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isPendingAction}
                                onClick={() => handleBanReportedUser(r)}
                                className="py-1 px-2.5 rounded-lg border-red-500/30 text-red-500 hover:bg-red-500/10 hover:border-red-500 text-xs font-bold"
                                icon={<ShieldAlert className="w-3.5 h-3.5" />}
                              >
                                Banir Autor
                              </Button>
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
