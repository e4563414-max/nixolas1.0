'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Notification } from '@/types/database'
import { formatDate } from '@/lib/utils'
import { 
  Heart, 
  MessageSquare, 
  UserPlus, 
  UserCheck, 
  Repeat, 
  Flame, 
  ShieldCheck, 
  Loader2 
} from 'lucide-react'
import Link from 'next/link'

interface NotificationListProps {
  currentUserId: string
}

export function NotificationList({ currentUserId }: NotificationListProps) {
  const supabase = createClient()
  
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all')

  // Fetch notifications list
  const fetchNotifications = async () => {
    try {
      let query = supabase
        .from('notifications')
        .select(`
          *,
          actor:profiles!notifications_actor_id_fkey(*)
        `)
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false })

      if (activeTab === 'unread') {
        query = query.eq('is_read', false)
      }

      const { data, error } = await query
      if (error) throw error

      setNotifications((data || []) as Notification[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()

    // Realtime notifications sync
    const channel = supabase
      .channel('notifications_list')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${currentUserId}`,
        },
        () => {
          fetchNotifications()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentUserId, activeTab])

  // Handle mark all as read
  const handleMarkAllRead = async () => {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', currentUserId)
        .eq('is_read', false)

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch (err) {
      console.error(err)
    }
  }

  // Handle follow requests approval/rejection
  const handleFollowRequest = async (notification: Notification, approve: boolean) => {
    try {
      const status = approve ? 'accepted' : 'rejected'
      
      // Update request table
      await supabase
        .from('follow_requests')
        .update({ status })
        .eq('requester_id', notification.actor_id)
        .eq('target_id', currentUserId)

      // If rejected, delete request row to allow resubmission
      if (!approve) {
        await supabase
          .from('follow_requests')
          .delete()
          .eq('requester_id', notification.actor_id)
          .eq('target_id', currentUserId)
      }

      // Mark notification as read
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notification.id)

      fetchNotifications()
    } catch (err) {
      console.error(err)
    }
  }

  // Helper render for notification icon & details
  const getNotificationDetails = (notification: Notification) => {
    switch (notification.type) {
      case 'follow':
        return {
          icon: <UserPlus className="w-4 h-4 text-blue-500" />,
          text: 'começou a seguir-te.',
          link: `/profile/${notification.actor.username}`,
        }
      case 'follow_request':
        return {
          icon: <UserPlus className="w-4 h-4 text-yellow-500" />,
          text: 'solicitou seguir-te.',
          link: `/profile/${notification.actor.username}`,
          isRequest: true,
        }
      case 'follow_accepted':
        return {
          icon: <UserCheck className="w-4 h-4 text-green-500" />,
          text: 'aceitou o teu pedido de seguimento.',
          link: `/profile/${notification.actor.username}`,
        }
      case 'like':
        return {
          icon: <Heart className="w-4 h-4 text-red-500 fill-current" />,
          text: 'gostou da tua publicação.',
          link: `/post/${notification.post_id}`,
        }
      case 'comment':
        return {
          icon: <MessageSquare className="w-4 h-4 text-purple-500" />,
          text: 'comentou a tua publicação.',
          link: `/post/${notification.post_id}`,
        }
      case 'reply':
        return {
          icon: <MessageSquare className="w-4 h-4 text-purple-500" />,
          text: 'respondeu ao teu comentário.',
          link: `/post/${notification.post_id}`,
        }
      case 'mention':
        return {
          icon: <MessageSquare className="w-4 h-4 text-purple-500" />,
          text: 'mencionou-te numa publicação.',
          link: `/post/${notification.post_id}`,
        }
      case 'repost':
        return {
          icon: <Repeat className="w-4 h-4 text-green-500" />,
          text: 'republicou a tua publicação.',
          link: `/post/${notification.post_id}`,
        }
      case 'story_reaction':
        return {
          icon: <Flame className="w-4 h-4 text-orange-500" />,
          text: 'reagiu ao teu story.',
          link: '#',
        }
      case 'report_accepted':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-green-500" />,
          text: 'A tua denúncia foi analisada e aceite pela nossa moderação.',
          link: '#',
        }
      default:
        return {
          icon: <MessageSquare className="w-4 h-4 text-muted-foreground" />,
          text: 'interagiu contigo.',
          link: '#',
        }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('all')}
            className={`text-sm font-semibold transition-colors ${
              activeTab === 'all' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Todas
          </button>
          <button
            onClick={() => setActiveTab('unread')}
            className={`text-sm font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'unread' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>Não lidas</span>
            {notifications.filter(n => !n.is_read).length > 0 && (
              <span className="w-2 h-2 bg-primary rounded-full" />
            )}
          </button>
        </div>

        {notifications.filter(n => !n.is_read).length > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="text-xs text-primary font-semibold hover:underline"
          >
            Marcar todas como lidas
          </button>
        )}
      </div>

      {/* Notifications List */}
      <div>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-2xl p-6 text-muted-foreground">
            <p className="font-semibold text-sm">Nenhuma notificação</p>
            <p className="text-xs">As interações com a tua conta aparecerão aqui.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => {
              const details = getNotificationDetails(notification)
              
              return (
                <div
                  key={notification.id}
                  className={`flex items-start justify-between p-4 rounded-xl border border-border bg-card transition-all ${
                    !notification.is_read ? 'bg-primary/[0.02] border-primary/20' : ''
                  }`}
                >
                  <div className="flex gap-3 min-w-0">
                    {/* Actor avatar */}
                    <div className="relative">
                      <Link href={`/profile/${notification.actor.username}`}>
                        <Avatar
                          src={notification.actor.avatar_url}
                          alt={notification.actor.display_name}
                          size="md"
                        />
                      </Link>
                      <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 bg-card border border-border rounded-full flex items-center justify-center shadow-sm">
                        {details.icon}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="min-w-0">
                      <p className="text-sm text-foreground">
                        <Link href={`/profile/${notification.actor.username}`} className="font-bold hover:underline">
                          {notification.actor.display_name}
                        </Link>{' '}
                        <span className="text-muted-foreground">@{notification.actor.username}</span>{' '}
                        {details.text}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDate(new Date(notification.created_at))}
                      </p>
                    </div>
                  </div>

                  {/* Actions for follow requests */}
                  {details.isRequest && (
                    <div className="flex gap-2 shrink-0 ml-4">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleFollowRequest(notification, true)}
                        className="py-1 px-3 rounded-lg text-xs"
                      >
                        Aceitar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleFollowRequest(notification, false)}
                        className="py-1 px-3 rounded-lg text-xs text-red-500 hover:text-white hover:bg-red-500/90"
                      >
                        Recusar
                      </Button>
                    </div>
                  )}

                  {/* Link action if no buttons */}
                  {!details.isRequest && details.link !== '#' && (
                    <Link
                      href={details.link}
                      className="text-xs text-primary font-semibold hover:underline shrink-0 ml-4"
                    >
                      Ver
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
