import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchNotifications } from '../services/notificationService.js';

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => fetchNotifications().then((data) => { if (active) setUnreadCount(data.unreadCount); }).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return <Link className="notification-bell-link" to="/notifications" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}>
    <Bell size={18} aria-hidden="true" /> <span>Notifications</span>{unreadCount > 0 && <b className="notification-count" aria-label={`${unreadCount} unread`}>{unreadCount > 99 ? '99+' : unreadCount}</b>}
  </Link>;
}
