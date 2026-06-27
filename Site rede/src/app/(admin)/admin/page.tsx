import React from 'react'
import { createClient } from '@/lib/supabase/server'
import { Users, FileText, Film, AlertTriangle, ShieldCheck, Clock } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminDashboardPage() {
  const supabase = await createClient()

  // Fetch metrics in parallel
  const [
    { count: totalUsers },
    { count: totalPosts },
    { count: totalStories },
    { count: totalReports },
    { count: onlineUsers },
    { count: newUsersToday }
  ] = await Promise.all([
    // Total users
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    // Total posts
    supabase.from('posts').select('*', { count: 'exact', head: true }).eq('is_deleted', false),
    // Total active stories
    supabase.from('stories').select('*', { count: 'exact', head: true }).gt('expires_at', new Date().toISOString()),
    // Total reports
    supabase.from('reports').select('*', { count: 'exact', head: true }),
    // Online users
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('is_online', true),
    // New users today (last 24 hours)
    supabase.from('profiles').select('*', { count: 'exact', head: true }).gt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
  ])

  // Fetch recent reports
  const { data: recentReports } = await supabase
    .from('reports')
    .select(`
      *,
      reporter:profiles!reports_reporter_id_fkey(username, display_name)
    `)
    .order('created_at', { ascending: false })
    .limit(5)

  const stats = [
    { label: 'Total Utilizadores', value: totalUsers || 0, icon: Users, color: 'bg-blue-500/10 text-blue-500' },
    { label: 'Utilizadores Online', value: onlineUsers || 0, icon: ShieldCheck, color: 'bg-green-500/10 text-green-500' },
    { label: 'Novos Hoje', value: newUsersToday || 0, icon: Clock, color: 'bg-yellow-500/10 text-yellow-500' },
    { label: 'Publicações Ativas', value: totalPosts || 0, icon: FileText, color: 'bg-purple-500/10 text-purple-500' },
    { label: 'Stories Ativos', value: totalStories || 0, icon: Film, color: 'bg-pink-500/10 text-pink-500' },
    { label: 'Total Denúncias', value: totalReports || 0, icon: AlertTriangle, color: 'bg-red-500/10 text-red-500' },
  ]

  return (
    <div className="space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Estatísticas gerais e integridade da plataforma.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((item, i) => {
          const Icon = item.icon
          return (
            <div key={i} className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.color}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground block">{item.label}</span>
                <span className="text-2xl font-bold text-foreground">{item.value}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Recent reports list */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-foreground mb-4">Denúncias Recentes</h2>
        {(!recentReports || recentReports.length === 0) ? (
          <p className="text-sm text-muted-foreground">Nenhuma denúncia pendente ou registada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-3 font-semibold text-muted-foreground">Autor</th>
                  <th className="pb-3 font-semibold text-muted-foreground">Motivo</th>
                  <th className="pb-3 font-semibold text-muted-foreground">Descrição</th>
                  <th className="pb-3 font-semibold text-muted-foreground">Estado</th>
                  <th className="pb-3 font-semibold text-muted-foreground">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {recentReports.map((report) => (
                  <tr key={report.id} className="hover:bg-accent/20">
                    <td className="py-3 font-medium">
                      {report.reporter?.display_name || 'Utilizador'}
                      <span className="text-xs text-muted-foreground block">@{report.reporter?.username}</span>
                    </td>
                    <td className="py-3 uppercase text-xs font-semibold text-red-500">{report.reason}</td>
                    <td className="py-3 text-muted-foreground max-w-xs truncate">{report.description || 'Sem detalhes'}</td>
                    <td className="py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                        report.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' :
                        report.status === 'resolved' ? 'bg-green-500/10 text-green-500' : 'bg-accent text-muted-foreground'
                      }`}>
                        {report.status}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground text-xs">
                      {new Date(report.created_at).toLocaleDateString('pt-PT')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
