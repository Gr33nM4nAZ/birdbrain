import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useBrowserNotifications } from './useBrowserNotifications';
import { toast as sonnerToast } from 'sonner';

// Module-level dedup set to prevent duplicate notifications across multiple hook instances
const recentlyShownNotificationIds = new Set<string>();
const DEDUP_TTL_MS = 10_000; // Clear after 10s

export interface Notification {
  id: string;
  user_id: string;
  farm_id: string | null;
  type: string;
  title: string;
  message: string | null;
  action_url: string | null;
  related_duty_instance_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  duty_reminders: boolean;
  duty_assigned: boolean;
  duty_overdue: boolean;
  email_duty_reminders: boolean;
  email_duty_assigned: boolean;
  email_digest_enabled: boolean;
}

export function useNotifications() {
  const { user } = useAuth();
  const { showNotification: showBrowserNotification } = useBrowserNotifications();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Error fetching notifications:', error);
    } else {
      setNotifications((data || []) as Notification[]);
      setUnreadCount((data || []).filter((n: any) => !n.is_read).length);
    }

    setLoading(false);
  }, [user]);

  const fetchPreferences = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setPreferences(data as NotificationPreferences);
    } else {
      // Create default preferences if none exist
      const { data: newPrefs } = await supabase
        .from('notification_preferences')
        .insert({ user_id: user.id })
        .select()
        .single();
      
      if (newPrefs) {
        setPreferences(newPrefs as NotificationPreferences);
      }
    }
  }, [user]);

  const markAsRead = useCallback(async (notificationId: string) => {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId);

    if (!error) {
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!user) return;

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('is_read', false);

    if (!error) {
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    }
  }, [user]);

  const updatePreferences = useCallback(async (updates: Partial<NotificationPreferences>) => {
    if (!user || !preferences) return;

    const { data, error } = await supabase
      .from('notification_preferences')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .select()
      .single();

    if (!error && data) {
      setPreferences(data as NotificationPreferences);
    }

    return { error };
  }, [user, preferences]);

  const deleteNotification = useCallback(async (notificationId: string) => {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);

    if (!error) {
      const wasUnread = notifications.find(n => n.id === notificationId)?.is_read === false;
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      if (wasUnread) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    }
  }, [notifications]);

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
    fetchPreferences();
  }, [fetchNotifications, fetchPreferences]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          setNotifications(prev => [newNotification, ...prev]);
          setUnreadCount(prev => prev + 1);

          // Deduplicate across multiple hook instances
          if (recentlyShownNotificationIds.has(newNotification.id)) return;
          recentlyShownNotificationIds.add(newNotification.id);
          setTimeout(() => recentlyShownNotificationIds.delete(newNotification.id), DEDUP_TTL_MS);

          const notifUrl = newNotification.action_url || (newNotification.related_duty_instance_id ? `/duties/${newNotification.related_duty_instance_id}` : '/notifications');

          // Always attempt browser push notification
          showBrowserNotification(newNotification.title, {
            body: newNotification.message || undefined,
            url: notifUrl,
          });

          // In-app toast fallback when tab is visible
          if (!document.hidden) {
            sonnerToast(newNotification.title, {
              description: newNotification.message || undefined,
              action: {
                label: 'View',
                onClick: () => window.location.href = notifUrl,
              },
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return {
    notifications,
    unreadCount,
    loading,
    preferences,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    updatePreferences,
    deleteNotification,
  };
}
