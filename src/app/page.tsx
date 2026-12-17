'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { loginApi, getMeApi, refreshSessionApi, logoutApi, setAccessToken, apiFetch, setSessionExpiredHandler, switchTenantApi } from '@/services/auth';
import { LayoutDashboard, Ticket, Kanban, Bot, BarChart3 } from 'lucide-react';
import { initializePushNotifications } from '@/services/push-notifications';
import { sendTestNotification } from '@/services/local-notifications';
import TicketsModule from '@/components/tickets/TicketsModule';
import KanbanModule from '@/components/kanban/KanbanModule';
import AssistantModule from '@/components/ai/AssistantModule';
import ReportsModule from '@/components/reports/ReportsModule';
interface SystemBarsPlugin {
  setAppearance(options: {
    topColor: string;
    bottomColor: string;
    darkIcons: boolean;
  }): Promise<void>;
}

const SystemBars = registerPlugin<SystemBarsPlugin>('SystemBars');

export default function MobileApp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userSession, setUserSession] = useState<any>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tickets' | 'tableros' | 'asistente' | 'reportes' | 'perfil'>('dashboard');
  const [initialTicketId, setInitialTicketId] = useState<string | null>(null);
  const [canUseAi, setCanUseAi] = useState(true);
  const [canUseReports, setCanUseReports] = useState(true);

  const handleAiForbidden = useCallback(() => {
    setCanUseAi(false);
    setActiveTab('dashboard');
  }, []);

  const handleReportsForbidden = useCallback(() => {
    setCanUseReports(false);
    setActiveTab('dashboard');
  }, []);

  const [metrics, setMetrics] = useState({ open: 0, inProgress: 0, waiting: 0, resolvedToday: 0, total: 0 });
  const [activity, setActivity] = useState<any[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showAllRead, setShowAllRead] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [localNotificationMessage, setLocalNotificationMessage] = useState<string | null>(null);
  const [sendingLocalNotification, setSendingLocalNotification] = useState(false);
  
  const handleTestLocalNotification = async () => {
    setSendingLocalNotification(true);
    setLocalNotificationMessage(null);
  
    try {
      await sendTestNotification();
      setLocalNotificationMessage('Notificación programada. Debería aparecer en unos segundos.');
    } catch (err) {
      setLocalNotificationMessage(
        err instanceof Error ? err.message : 'No se pudo enviar la notificación.'
      );
    } finally {
      setSendingLocalNotification(false);
    }
  };

  const [theme, setTheme] = useState<'classic' | 'liquid'>('classic');
  const [mode, setMode] = useState<'dark' | 'light' | 'system'>('dark');
  const [systemPrefersLight, setSystemPrefersLight] = useState(false);

useEffect(() => {
  const media = window.matchMedia('(prefers-color-scheme: light)');

  const updateSystemMode = () => setSystemPrefersLight(media.matches);

  updateSystemMode();
  media.addEventListener('change', updateSystemMode);

  return () => media.removeEventListener('change', updateSystemMode);
}, []);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUserSession(null);
      setNotifications([]);
      setUnreadCount(0);
      setActiveTab('dashboard');
      setUserMenuOpen(false);
      setError('Tu sesión expiró. Inicia sesión nuevamente.');
    });

    async function checkInitialSession() {
      try {
        const refreshData = await refreshSessionApi();
        if (refreshData && (refreshData as any).accessToken) {
          const meData = await getMeApi();
          setUserSession(meData);
          if (meData?.user?.name) setProfileName(meData.user.name);
          await loadDashboardData();
          await loadNotifications();
          registerServiceWorker();
          await initializePushNotifications(handlePushAction);
        }
      } catch (err) {
        console.log('Sin sesión previa activa.');
      } finally {
        setCheckingSession(false);
      }
    }
    checkInitialSession();

    const savedTheme = localStorage.getItem('prodev_theme') as 'classic' | 'liquid';
    const savedMode = localStorage.getItem('prodev_mode') as 'dark' | 'light' | 'system';
    if (savedTheme) setTheme(savedTheme);
    if (savedMode) setMode(savedMode);

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
      if (infoRef.current && !infoRef.current.contains(event.target as Node)) {
        setInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      setSessionExpiredHandler(null);
    };
  }, []);

  const registerServiceWorker = async () => {
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('/sw.js');
      } catch (err) {
        console.error('Error al registrar Service Worker:', err);
      }
    }
  };

  const loadDashboardData = async () => {
    setLoadingDashboard(true);
    try {
      const metricsRes: any = await apiFetch('/dashboard/metrics');
      const activityRes: any = await apiFetch('/dashboard/activity?limit=15');
      if (metricsRes) setMetrics(metricsRes);
      if (activityRes && activityRes.data) setActivity(activityRes.data);
    } catch (err) {
      console.error('Error al cargar datos del dashboard:', err);
    } finally {
      setLoadingDashboard(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const [notifRes, countRes]: [any, any] = await Promise.all([
        apiFetch('/notifications?limit=30'),
        apiFetch('/notifications/unread-count')
      ]);
      if (notifRes && notifRes.data) setNotifications(notifRes.data);
      if (countRes && typeof countRes.count === 'number') setUnreadCount(countRes.count);
    } catch (err) {
      console.error('Error al cargar notificaciones:', err);
    }
  };

  const handlePushAction = async (data: Record<string, unknown>) => {
    try {
      const entityType = String(data.entityType ?? data.type ?? '').toLowerCase();
      const ticketId = typeof data.entityId === 'string' ? data.entityId : '';
      const tenantId = typeof data.tenantId === 'string' ? data.tenantId : '';

      if (!ticketId || !entityType.includes('ticket')) {
        console.info('[Push] Notificación sin destino de ticket compatible.');
        return;
      }

      let session = await getMeApi();

      if (tenantId && session.tenant?.id !== tenantId) {
        session = await switchTenantApi(tenantId);
        setUserSession(session);

        await loadDashboardData();
        await loadNotifications();
      } else {
        setUserSession(session);
      }

      setInitialTicketId(ticketId);
      setNotificationsOpen(false);
      setActiveTab('tickets');

    } catch (error) {
      console.error('[Push] Error al abrir la notificación:', error);
      setError(error instanceof Error ? error.message : 'No se pudo abrir la notificación.');
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'POST' });
      setUnreadCount(0);
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Error al marcar leídas:', err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: profileName }),
      });
      setProfileMessage('Perfil actualizado correctamente.');
    } catch (err: any) {
      setProfileMessage(err.message || 'Error al actualizar perfil.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword !== confirmPassword) {
      setPasswordMessage('Las nuevas contraseñas no coinciden.');
      return;
    }
    try {
      await apiFetch('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordMessage('Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordMessage(err.message || 'Error al cambiar contraseña.');
    }
  };

  

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await loginApi(email, password);
      const meData = await getMeApi();
      setUserSession(meData);
      if (meData?.user?.name) setProfileName(meData.user.name);
      await loadDashboardData();
      await loadNotifications();
      registerServiceWorker();
          await initializePushNotifications(handlePushAction);
    } catch (err: any) {
      setError(err.message || 'Credenciales inválidas');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutApi();
    setUserSession(null);
    setUserMenuOpen(false);
  };

  const changeTheme = (newTheme: 'classic' | 'liquid') => {
    setTheme(newTheme);
    localStorage.setItem('prodev_theme', newTheme);
  };

  const changeMode = (newMode: 'dark' | 'light' | 'system') => {
    setMode(newMode);
    localStorage.setItem('prodev_mode', newMode);
  };

  const isLight = mode === 'light' || (mode === 'system' && systemPrefersLight);
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return;
    }
  
    let topColor: string;
    let bottomColor: string;
  
    if (theme === 'classic') {
      topColor = isLight ? '#f9fafb' : '#0b0f19';
      bottomColor = isLight ? '#f9fafb' : '#0b0f19';
    } else {
      topColor = isLight ? '#eef2ff' : '#090d16';
      bottomColor = isLight ? '#dbeafe' : '#060911';
    }
  
    SystemBars.setAppearance({
      topColor,
      bottomColor,
      darkIcons: isLight,
    }).catch(error => {
      console.error('No se pudieron actualizar las barras del sistema:', error);
    });
  }, [theme, isLight]);
  const outerBgClass = isLight
  ? (theme === 'liquid'
      ? 'bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-100'
      : 'bg-gray-50')
  : (theme === 'liquid'
      ? 'bg-gradient-to-br from-[#090d16] via-[#111c33] to-[#060911]'
      : 'bg-[#0b0f19]');

  const bgClass = isLight
    ? (theme === 'liquid' ? 'bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-100 text-gray-900' : 'bg-gray-50 text-gray-950')
    : (theme === 'liquid' ? 'bg-gradient-to-br from-[#090d16] via-[#111c33] to-[#060911] text-gray-100' : 'bg-[#0b0f19] text-gray-100');

  const cardClass = isLight
    ? (theme === 'liquid' ? 'bg-white/70 backdrop-blur-md border border-indigo-200/60 shadow-xl' : 'bg-white border border-gray-200 shadow-md')
    : (theme === 'liquid' ? 'bg-[#111827]/80 backdrop-blur-md border border-blue-500/30 shadow-2xl' : 'bg-[#111827] border border-gray-800 shadow-xl');

  const headerClass = isLight
    ? 'bg-white/90 backdrop-blur border-b border-gray-200 shadow-sm'
    : 'bg-[#111827]/90 backdrop-blur border-b border-gray-800 shadow-md';

  const profileInputClass = isLight
    ? 'w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-gray-900 text-xs focus:outline-none focus:border-sky-500'
    : 'w-full px-3 py-2 bg-[#0b0f19] border border-gray-800 rounded-xl text-white text-xs focus:outline-none focus:border-sky-500';

  const profileLabelClass = isLight ? 'text-gray-600' : 'text-gray-400';

  if (checkingSession) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${outerBgClass}`}>
        <div className={`w-full max-w-sm h-[85vh] max-h-[850px] ${bgClass} rounded-[40px] border-[8px] ${isLight ? 'border-gray-300' : 'border-gray-800'} shadow-2xl flex items-center justify-center text-sky-400`}>
          <p className="text-sm font-medium animate-pulse">Cargando ProDev Hub PWA...</p>
        </div>
      </div>
    );
  }

  if (!userSession) {
    return (
      <main className={`min-h-screen flex items-center justify-center p-0 sm:p-6 ${outerBgClass}`}>
        <div className={`w-full sm:max-w-[420px] sm:h-[88vh] sm:max-h-[900px] sm:rounded-[44px] sm:border-[10px] ${isLight ? 'sm:border-gray-300' : 'sm:border-gray-900'} ${bgClass} flex flex-col justify-center p-6 shadow-2xl overflow-y-auto relative`}>
          <div className="max-w-sm w-full mx-auto space-y-8">
            <div className="space-y-3 text-center">
              <div className="flex justify-center items-center">
                <div className="flex items-center space-x-1 px-2.5 py-1 rounded bg-[#171c28] border border-gray-800">
                  <span className="font-extrabold text-xs tracking-widest text-white">PRODEV</span>
                </div>
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight text-white flex items-center justify-center gap-1.5">
                  PRODEV <span className="text-sky-400 font-light">HUB</span>
                </h1>
                <p className="text-xs text-gray-400">Inicia sesión para continuar</p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-950/50 border border-red-800/50 text-red-300 text-xs rounded-xl">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-[#111827] border border-gray-800 rounded-xl focus:outline-none focus:border-sky-500 text-white placeholder-gray-600 text-xs transition"
                  placeholder="tu@email.com"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">Contraseña</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-[#111827] border border-gray-800 rounded-xl focus:outline-none focus:border-sky-500 text-white placeholder-gray-600 text-xs transition"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-sky-400 hover:bg-sky-300 text-gray-950 font-semibold text-xs rounded-xl shadow-lg transition disabled:opacity-50 mt-2"
              >
                {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  const userName = userSession.user?.name || 'Felipe Figueroa';
  const userInitials = userName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase();
  const filteredNotifications = showAllRead ? notifications : notifications.filter(n => !n.isRead);

  return (
    <div className={`h-dvh overflow-hidden overscroll-none flex items-center justify-center p-0 sm:p-6 ${outerBgClass}`} style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <style jsx global>{`
        ::-webkit-scrollbar {
          width: 5px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: ${isLight ? 'rgba(156, 163, 175, 0.5)' : 'rgba(55, 65, 81, 0.6)'};
          border-radius: 10px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${isLight ? 'rgba(107, 114, 128, 0.8)' : 'rgba(75, 85, 99, 0.9)'};
        }
      `}</style>

      <div className={`w-full h-full sm:max-w-[420px] sm:h-[88vh] sm:max-h-[900px] sm:rounded-[44px] sm:border-[10px] sm:border-gray-900 ${bgClass} flex flex-col justify-between font-sans shadow-2xl overflow-hidden relative transition-colors duration-300`}>

        {/* Header Superior con Logotipo Exacto PRODEV HUB */}
        <header className={`${headerClass} sticky top-0 z-30 shrink-0 px-4 py-3 flex justify-between items-center`}>
          <div className="flex items-center space-x-2.5">
            <div className={`flex items-center space-x-1.5 ${isLight ? "bg-gray-100 border-gray-300" : "bg-[#171c28] border-gray-800"} border px-2.5 py-1 rounded-md shadow-sm`}>
              <span className={`font-extrabold text-[11px] tracking-widest ${isLight ? "text-gray-900" : "text-white"}`}>PRODEV</span>
              <span className={`font-light text-[11px] tracking-wider ${isLight ? "text-gray-500" : "text-gray-400"}`}>HUB</span>
            </div>
            <div>
              <div className="flex items-center space-x-1">
                <span className="text-[9px] bg-blue-950/80 text-blue-300 px-1 rounded border border-blue-800/40 font-medium">Móvil</span>
              </div>
              <p className="text-[10px] opacity-70 capitalize">{activeTab}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 relative">

            {/* BOTÓN DE INFORMACIÓN */}
            <div className="relative" ref={infoRef}>
              <button
                onClick={() => { setInfoOpen(!infoOpen); setNotificationsOpen(false); setUserMenuOpen(false); }}
                className="relative opacity-80 hover:opacity-100 transition p-1 text-gray-300"
                title="Información"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
              </button>

              {infoOpen && (
                <div className="absolute right-0 top-9 w-64 bg-[#111827] border border-gray-800 text-gray-200 rounded-2xl shadow-2xl p-4 z-50 text-xs space-y-3 text-center">
                  <p className="font-bold text-white border-b border-gray-800 pb-2">Información</p>
                  <div className="py-2 flex flex-col items-center justify-center space-y-2">
                    <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-gray-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    </div>
                    <p className="text-[11px] text-gray-400">Sin información disponible</p>
                  </div>
                </div>
              )}
            </div>

            {/* BOTÓN DE NOTIFICACIONES */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setNotificationsOpen(!notificationsOpen); setInfoOpen(false); setUserMenuOpen(false); }}
                className="relative opacity-80 hover:opacity-100 transition p-1 text-gray-300"
                title="Notificaciones"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path>
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-9 w-80 bg-[#111827] border border-gray-800 text-gray-200 rounded-2xl shadow-2xl p-3 z-50 text-xs space-y-2">
                  <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                    <p className="font-bold text-white text-xs">Notificaciones</p>
                    <div className="flex items-center space-x-3 text-[10px]">
                      <button onClick={markAllRead} className="text-sky-400 hover:underline flex items-center gap-1">
                        ✓ Marcar leídas
                      </button>
                      <button onClick={() => setShowAllRead(!showAllRead)} className="text-gray-400 hover:text-white flex items-center gap-1">
                        👁 {showAllRead ? 'Ocultar leídos' : 'Mostrar leídos'}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 divide-y divide-gray-800/50">
                    {filteredNotifications.length === 0 ? (
                      <p className="text-[11px] text-gray-500 text-center py-6">No hay notificaciones nuevas</p>
                    ) : (
                      filteredNotifications.map((n, i) => (
                        <div key={n.id || i} className={`pt-2.5 space-y-1 ${n.isRead ? 'opacity-50' : ''}`}>
                          <div className="flex items-center space-x-1.5">
                            {!n.isRead && <span className="w-1.5 h-1.5 bg-sky-400 rounded-full"></span>}
                            <p className="font-semibold text-white text-[11px]">{n.title}</p>
                          </div>
                          <p className="text-[10px] text-gray-300 pl-3">{n.message}</p>
                          <span className="text-[9px] text-gray-500 pl-3 block">{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* AVATAR Y MENÚ */}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => { setUserMenuOpen(!userMenuOpen); setInfoOpen(false); setNotificationsOpen(false); }}
                className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[11px] shadow-md border border-blue-400/30 hover:opacity-90 transition"
              >
                {userInitials}
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-11 w-56 bg-[#111827] border border-gray-800 text-gray-200 rounded-2xl shadow-2xl p-2 z-50 text-xs space-y-2">
                  <div className="px-3 py-2 border-b border-gray-800">
                    <p className="font-bold text-white">{userName}</p>
                    <p className="text-[11px] text-gray-400 truncate">{userSession.user?.email || email}</p>
                  </div>

                  <button
                    onClick={() => { setActiveTab('perfil'); setUserMenuOpen(false); }}
                    className="w-full text-left px-3 py-1.5 text-gray-300 hover:bg-gray-800 rounded-xl transition flex items-center justify-between"
                  >
                    <span>Mi Perfil</span>
                    <svg className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                  </button>

                  <div className="border-t border-gray-800 my-1"></div>

                  <div className="px-2 py-1 space-y-1">
                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1">Tema</span>
                    <button onClick={() => changeTheme('classic')} className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl transition ${theme === 'classic' ? 'bg-blue-600 text-white font-semibold' : 'hover:bg-gray-800 text-gray-300'}`}>
                      <span>Classic</span>
                      {theme === 'classic' && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                    </button>
                    <button onClick={() => changeTheme('liquid')} className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl transition ${theme === 'liquid' ? 'bg-blue-600 text-white font-semibold' : 'hover:bg-gray-800 text-gray-300'}`}>
                      <span>Liquid Glass</span>
                      {theme === 'liquid' && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                    </button>
                  </div>

                  <div className="border-t border-gray-800 my-1"></div>

                  <div className="px-2 py-1 space-y-1">
                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1">Modo</span>
                    <button onClick={() => changeMode('light')} className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl transition ${mode === 'light' ? 'bg-blue-600 text-white font-semibold' : 'hover:bg-gray-800 text-gray-300'}`}>
                      <span>Claro</span>
                      {mode === 'light' && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                    </button>
                    <button onClick={() => changeMode('dark')} className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl transition ${mode === 'dark' ? 'bg-blue-600 text-white font-semibold' : 'hover:bg-gray-800 text-gray-300'}`}>
                      <span>Oscuro</span>
                      {mode === 'dark' && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                    </button>
                    <button onClick={() => changeMode('system')} className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl transition ${mode === 'system' ? 'bg-blue-600 text-white font-semibold' : 'hover:bg-gray-800 text-gray-300'}`}>
                      <span>Sistema</span>
                      {mode === 'system' && <span className="w-1.5 h-1.5 bg-white rounded-full"></span>}
                    </button>
                  </div>

                  <div className="border-t border-gray-800 my-1"></div>

                  <button onClick={handleLogout} className="w-full text-left px-3 py-2 text-red-400 hover:bg-red-950/40 rounded-xl transition font-medium flex items-center justify-between">
                    <span>Cerrar Sesión</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
                  </button>
                </div>
              )}
            </div>

          </div>
        </header>

        {/* Contenido Principal */}
        <main className="flex-1 min-h-0 p-4 overflow-y-auto overscroll-contain space-y-5 pb-[calc(6rem+env(safe-area-inset-bottom))]">
          {activeTab === 'dashboard' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Dashboard</h2>
                  <p className="text-[11px] opacity-70 mt-0.5">Resumen general de actividad</p>
                </div>
                <button
                  onClick={loadDashboardData}
                  className="text-[10px] bg-blue-600/25 hover:bg-blue-600/40 text-sky-400 border border-sky-500/30 px-2.5 py-1 rounded-lg transition"
                >
                  {loadingDashboard ? 'Sincronizando...' : 'Actualizar'}
                </button>
              </div>

              {/* Métricas Reales */}
              <div className="grid grid-cols-2 gap-3">
                <div className={`${cardClass} p-3.5 rounded-2xl space-y-1`}>
                  <span className="text-[11px] opacity-70 font-medium">Tickets Abiertos</span>
                  <p className="text-xl font-black">{metrics.open}</p>
                  <p className="text-[10px] opacity-50">Pendientes de atención</p>
                </div>
                <div className={`${cardClass} p-3.5 rounded-2xl space-y-1`}>
                  <span className="text-[11px] opacity-70 font-medium">En Progreso</span>
                  <p className="text-xl font-black">{metrics.inProgress}</p>
                  <p className="text-[10px] opacity-50">Tickets en curso</p>
                </div>
                <div className={`${cardClass} p-3.5 rounded-2xl space-y-1`}>
                  <span className="text-[11px] opacity-70 font-medium">Resueltos Hoy</span>
                  <p className="text-xl font-black">{metrics.resolvedToday}</p>
                  <p className="text-[10px] opacity-50">Tickets resueltos</p>
                </div>
                <div className={`${cardClass} p-3.5 rounded-2xl space-y-1`}>
                  <span className="text-[11px] opacity-70 font-medium">Total</span>
                  <p className="text-xl font-black">{metrics.total}</p>
                  <p className="text-[10px] opacity-50">Tickets totales</p>
                </div>
              </div>

              {/* Actividad Reciente Real */}
              <div className={`${cardClass} p-4 rounded-2xl space-y-3`}>
                <h3 className="text-[11px] font-bold opacity-80 tracking-wider uppercase">ACTIVIDAD RECIENTE</h3>
                <div className="divide-y divide-gray-800/50 text-xs space-y-3 pt-1">
                  {activity.length === 0 ? (
                    <p className="text-[11px] opacity-50 text-center py-4">
                      {loadingDashboard ? 'Cargando actividad...' : 'No hay actividad reciente registrada.'}
                    </p>
                  ) : (
                    activity.map((item, idx) => {
                      const initials = item.userName ? item.userName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() : 'EV';
                      return (
                        <div key={item.id || idx} className="flex items-start space-x-2.5 pt-3">
                          <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                            {initials}
                          </div>
                          <div>
                            <p className="opacity-90 text-[11px]">
                              <strong className="font-medium">{item.userName}</strong> {item.action} <span className="text-sky-400 font-medium">{item.entityTitle || item.entityNumber}</span>
                            </p>
                            <span className="text-[9px] opacity-50">
                              {new Date(item.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'perfil' && (
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <button onClick={() => setActiveTab('dashboard')} className="text-sky-400 hover:underline text-xs flex items-center gap-1">
                  ← Volver
                </button>
                <h2 className="text-lg font-extrabold tracking-tight">Mi Perfil</h2>
              </div>
              <p className="text-[11px] opacity-70">Actualiza tu información personal y contraseña</p>

              {/* Tarjeta 1: Información Personal */}
              <div className={`${cardClass} p-4 rounded-2xl space-y-3`}>
                <div>
                  <h3 className={`font-bold ${isLight ? "text-gray-900" : "text-white"} text-xs`}>Información Personal</h3>
                  <p className={`text-[10px] ${profileLabelClass}`}>Modifica tu nombre completo</p>
                </div>

                {profileMessage && (
                  <div className="p-2.5 bg-blue-950/50 border border-blue-800/50 text-blue-300 text-[11px] rounded-xl">
                    {profileMessage}
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Email</label>
                    <input
                      type="email"
                      disabled
                      value={userSession.user?.email || email}
                      className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-xl text-gray-500 text-xs cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Nombre completo</label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      required
                      className={profileInputClass}
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-sky-400 hover:bg-sky-300 text-gray-950 font-semibold text-xs rounded-xl shadow transition"
                  >
                    Guardar
                  </button>
                </form>
              </div>

              {/* Tarjeta 2: Cambiar Contraseña */}
              <div className={`${cardClass} p-4 rounded-2xl space-y-3`}>
                <div>
                  <h3 className={`font-bold ${isLight ? "text-gray-900" : "text-white"} text-xs`}>Cambiar Contraseña</h3>
                  <p className={`text-[10px] ${profileLabelClass}`}>Mínimo 8 caracteres, debe incluir mayúscula, minúscula y número</p>
                </div>

                {passwordMessage && (
                  <div className={`p-2.5 border text-[11px] rounded-xl ${passwordMessage.includes('correctamente') ? 'bg-green-950/50 border-green-800/50 text-green-300' : 'bg-red-950/50 border-red-800/50 text-red-300'}`}>
                    {passwordMessage}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Contraseña actual</label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className={profileInputClass}
                      placeholder="••••••••"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Nueva contraseña</label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      className={profileInputClass}
                      placeholder="••••••••"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Confirmar nueva contraseña</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className={profileInputClass}
                      placeholder="••••••••"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-sky-400 hover:bg-sky-300 text-gray-950 font-semibold text-xs rounded-xl shadow transition"
                  >
                    Cambiar Contraseña
                  </button>
                </form>
              </div>
                            {/* Tarjeta 3: Prueba de notificaciones */}
                            <div className={`${cardClass} p-4 rounded-2xl space-y-3`}>
                <div>
                  <h3 className={`font-bold ${isLight ? "text-gray-900" : "text-white"} text-xs`}>Notificaciones</h3>
                  <p className={`text-[10px] ${profileLabelClass}`}>
                    Comprueba que tu dispositivo puede mostrar notificaciones.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleTestLocalNotification}
                  disabled={sendingLocalNotification}
                  className="px-4 py-2 bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-gray-950 font-semibold text-xs rounded-xl shadow transition"
                >
                  {sendingLocalNotification ? 'Programando...' : 'Enviar notificación de prueba'}
                </button>

                {localNotificationMessage && (
                  <p className="text-[11px] text-gray-300">
                    {localNotificationMessage}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'tickets' && (
            <TicketsModule
		cardClass={cardClass}
  		isLight={isLight}
  		initialTicketId={initialTicketId}
		/>
          )}

{activeTab === 'tableros' && (
            <KanbanModule cardClass={cardClass} isLight={isLight} />
          )}

          {/* Módulo Asistente IA */}
          {activeTab === 'asistente' && canUseAi && (
            <AssistantModule
              cardClass={cardClass}
              isLight={isLight}
              onForbidden={handleAiForbidden}
            />
          )}

          {/* Módulo Reportes */}
          {activeTab === 'reportes' && canUseReports && (
            <ReportsModule
              cardClass={cardClass}
              isLight={isLight}
              onForbidden={handleReportsForbidden}
            />
          )}

          {/* Navegación Inferior */}
          <nav className={`absolute bottom-0 left-0 right-0 backdrop-blur-md border-t pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] px-2 flex items-center justify-around z-40 w-full transition-colors duration-300 ${
            isLight
              ? 'bg-white/90 border-gray-200'
              : 'bg-[#0d111a]/95 border-slate-800/90'
          }`}>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium transition-colors ${activeTab === 'dashboard' ? 'text-blue-500' : isLight ? 'text-gray-500 hover:text-gray-900' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('tickets')}
              className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium transition-colors ${activeTab === 'tickets' ? 'text-blue-500' : isLight ? 'text-gray-500 hover:text-gray-900' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Ticket className="w-4 h-4" />
              <span>Tickets</span>
            </button>

            <button
              onClick={() => setActiveTab('tableros')}
              className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium transition-colors ${activeTab === 'tableros' ? 'text-blue-500' : isLight ? 'text-gray-500 hover:text-gray-900' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Kanban className="w-4 h-4" />
              <span>Tableros</span>
            </button>

            {canUseAi && (
              <button
                onClick={() => setActiveTab('asistente')}
                className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium transition-colors ${activeTab === 'asistente' ? 'text-blue-500' : isLight ? 'text-gray-500 hover:text-gray-900' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Bot className="w-4 h-4" />
                <span>Asistente IA</span>
              </button>
            )}

            {canUseReports && (
              <button
                onClick={() => setActiveTab('reportes')}
                className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium transition-colors ${activeTab === 'reportes' ? 'text-blue-500' : isLight ? 'text-gray-500 hover:text-gray-900' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Reportes</span>
              </button>
            )}
          </nav>

          </main>
        </div>
      </div>
    );
  }

