import { useState, useEffect } from 'react';
import { useStore, Resource } from '../store';
import { AlertCircle, CheckCircle2, PauseCircle, XCircle, ArrowRight, Database, Layers, Server, Mail, ExternalLink, Clock, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { cn, getEmailColor, getEmailInitials } from '../lib/utils';
import { notificationService, initNotifications } from '../lib/notifications';

function StatusDot({ status }: { status: Resource['status'] }) {
  switch (status) {
    case 'Ok': return (
      <div className="relative flex h-2.5 w-2.5">
        <div className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></div>
        <div className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
      </div>
    )
    case 'Warning': return <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
    case 'Paused': return <div className="w-2.5 h-2.5 rounded-full bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.5)]" />
    case 'Error': return <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)] animate-pulse" />
  }
}

export function Dashboard() {
  const { resources, getResourceChildren, getPausedResourcesDaysLeft, getResourcesNeedingReview } = useStore();
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);

  // Initialize notifications on mount
  useEffect(() => {
    initNotifications().then(() => {
      // Check for any pending notifications after resources are loaded
      if (resources.length > 0) {
        notificationService.checkPendingNotifications(resources);
      }
    });
  }, [resources]);

  // Separate parent (no parentId) vs child (has parentId) counts
  const parentResources = resources.filter(r => !r.parentId);
  const childResources = resources.filter(r => r.parentId);
  
  // Count by type (parents only for cleaner metrics)
  const deployments = parentResources.filter(r => r.type === 'Vercel').length;
  const databases = parentResources.filter(r => r.type === 'Supabase' || r.type === 'Neon').length;
  const emails = parentResources.filter(r => r.type === 'Email').length;
  const services = parentResources.filter(r => !['Email', 'Vercel', 'Supabase', 'Neon'].includes(r.type)).length;
  
  // Total counts
  const totalParents = parentResources.length;
  const totalChildren = childResources.length;
  const total = resources.length;
  
  // Status breakdown
  const statusCounts = {
    ok: resources.filter(r => r.status === 'Ok').length,
    warning: resources.filter(r => r.status === 'Warning').length,
    paused: resources.filter(r => r.status === 'Paused').length,
    error: resources.filter(r => r.status === 'Error').length,
  };
  
  // Alerts - resources paused for 7+ days or in error
  const alerts = resources.filter(r => {
    if (r.status === 'Error') return true;
    if (r.status === 'Paused') {
      const daysLeft = getPausedResourcesDaysLeft(r);
      return daysLeft === 0;
    }
    return false;
  });

  return (
    <div className="p-4 sm:p-6 h-full overflow-y-auto w-full min-w-0">
      <header className="mb-4">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-xl sm:text-2xl font-bold font-sans uppercase tracking-tighter">Overview</h1>
        </div>
        <p className="font-mono text-zinc-500 dark:text-white/40 mt-2 text-[10px] uppercase tracking-wider">System infrastructure at a glance</p>
      </header>

      <AnimatePresence>
        {alerts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3"
          >
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex-none w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <p className="text-sm text-red-200 uppercase tracking-wide">
                  Alert: <span className="font-bold">{alerts.length} resources</span> need attention
                </p>
              </div>
              <Link 
                to="/resources" 
                className="text-xs font-bold underline text-red-400 whitespace-nowrap hover:text-red-300"
              >
                VIEW ALL
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-6">
        <StatusCard count={statusCounts.ok} label="Active" color="emerald" icon={CheckCircle2} />
        <StatusCard count={statusCounts.warning} label="Warning" color="amber" icon={AlertCircle} />
        <StatusCard count={statusCounts.paused} label="Paused" color="zinc" icon={PauseCircle} />
        <StatusCard count={statusCounts.error} label="Error" color="red" icon={XCircle} />
      </div>

      {/* Resource Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard title="Emails" value={emails} icon={Mail} color="rose" />
        <StatCard title="Databases" value={databases} icon={Database} color="emerald" />
        <StatCard title="Deployments" value={deployments} icon={Server} color="amber" />
        <StatCard title="Services" value={services} icon={Layers} color="blue" />
      </div>
      
      {/* Hierarchy Summary */}
      <div className="flex items-center gap-4 mb-6 px-1">
        <div className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 dark:text-white/40">
          Hierarchy: <span className="text-zinc-900 dark:text-white">{totalParents}</span> Parents · <span className="text-zinc-900 dark:text-white">{totalChildren}</span> Children · <span className="text-zinc-900 dark:text-white">{total}</span> Total
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4 px-1">
          <h2 className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 dark:text-white/60">Active Resources</h2>
          <Link to="/resources" className="text-[#fbbf24] hover:text-amber-500 dark:hover:text-amber-400 font-mono text-[10px] uppercase font-bold transition-colors flex items-center gap-1">
            View All <ArrowRight size={12} />
          </Link>
        </div>
        
        <div className="bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-xl flex flex-col shadow-sm dark:shadow-none">
          {resources.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 dark:text-white/30 font-mono text-sm uppercase">No resources created yet.</div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-white/5">
              {resources.map((res) => {
                const children = getResourceChildren(res.id);
                const daysLeft = res.status === 'Paused' ? getPausedResourcesDaysLeft(res) : null;
                return (
                  <div 
                    key={res.id}
                    onClick={() => setSelectedResource(res)}
                    className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/5 transition-colors group"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <StatusDot status={res.status} />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-zinc-900 dark:text-[#e2e2e7] truncate">{res.name}</span>
                          {res.dashboardUrl && (
                            <ExternalLink size={12} className="text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                          )}
                        </div>
                        {res.email && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <div className={cn("w-3 h-3 rounded-full flex items-center justify-center text-[6px] font-bold text-white", getEmailColor(res.email))}>
                              {getEmailInitials(res.email)}
                            </div>
                            <span className="text-[9px] text-zinc-500 dark:text-white/40 truncate">{res.email}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                      {children.length > 0 && (
                        <span className="hidden sm:block text-[9px] text-zinc-400 dark:text-white/30 bg-zinc-100 dark:bg-white/5 px-1.5 py-0.5 rounded">
                          {children.length} child{children.length > 1 ? 'ren' : ''}
                        </span>
                      )}
                      {daysLeft !== null && daysLeft <= 2 && (
                        <span className={cn(
                          "hidden sm:block text-[9px] font-bold",
                          daysLeft === 0 ? "text-red-500 animate-pulse" : "text-amber-500"
                        )}>
                          {daysLeft === 0 ? '⚠️ Resume!' : `${daysLeft}d left`}
                        </span>
                      )}
                      <span className="font-mono text-[10px] sm:text-[11px] uppercase text-zinc-500 dark:text-white/40 w-12 sm:w-16 text-right">
                        {res.type}
                      </span>
                      <span className={cn(
                        "inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider min-w-[36px] sm:w-14",
                        res.status === 'Ok' && "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400",
                        res.status === 'Warning' && "bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
                        res.status === 'Paused' && "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/20 dark:text-zinc-400",
                        res.status === 'Error' && "bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400"
                      )}>
                        {res.status === 'Ok' ? 'OK' : res.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      {/* Resource Detail Modal */}
      <AnimatePresence>
        {selectedResource && (
          <ResourceDetailModal 
            resource={selectedResource} 
            onClose={() => setSelectedResource(null)} 
          />
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) {
  const colorClasses: Record<string, string> = {
    rose: 'text-rose-500',
    emerald: 'text-emerald-500',
    amber: 'text-amber-500',
    blue: 'text-blue-500',
  };
  return (
    <div className="bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 p-4 rounded-lg shadow-sm dark:shadow-none">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className={cn("opacity-60", colorClasses[color])} />
        <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">{title}</span>
      </div>
      <motion.div 
        key={value}
        initial={{ scale: 1.2 }}
        animate={{ scale: 1 }}
        className="text-2xl font-sans font-bold text-zinc-900 dark:text-white"
      >
        {value < 10 ? `0${value}` : value}
      </motion.div>
    </div>
  );
}

function StatusCard({ count, label, color, icon: Icon }: { count: number; label: string; color: string; icon: any }) {
  const colorClasses: Record<string, { bg: string; text: string }> = {
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-500' },
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-500' },
    zinc: { bg: 'bg-zinc-500/10', text: 'text-zinc-500' },
    red: { bg: 'bg-red-500/10', text: 'text-red-500' },
  };
  const { bg, text } = colorClasses[color];
  return (
    <div className={cn("flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-2 p-2 sm:p-3 rounded-lg border border-zinc-200 dark:border-white/10", bg)}>
      <Icon size={16} className={cn("shrink-0", text)} />
      <div className="text-center sm:text-left">
        <div className={cn("text-base sm:text-lg font-sans font-bold leading-none", text)}>{count}</div>
        <div className="text-[8px] sm:text-[9px] uppercase text-zinc-500 dark:text-white/40 mt-0.5">{label}</div>
      </div>
    </div>
  );
}

function ResourceDetailModal({ resource, onClose }: { resource: Resource; onClose: () => void }) {
  const { getResourceChildren, getPausedResourcesDaysLeft, cycleResourceStatus, updateResource, resumeResource } = useStore();
  const children = getResourceChildren(resource.id);
  const daysLeft = resource.status === 'Paused' ? getPausedResourcesDaysLeft(resource) : null;
  const [showResumeDate, setShowResumeDate] = useState(false);
  const [resumeDate, setResumeDate] = useState(resource.resumeBy || '');
  
  // Resume date picker state
  const [showResumePicker, setShowResumePicker] = useState(false);
  const [selectedResumeDate, setSelectedResumeDate] = useState(new Date().toISOString().split('T')[0]);

  const handleSaveResumeDate = async () => {
    await updateResource(resource.id, { resumeBy: resumeDate || null });
    setShowResumeDate(false);
  };

  const handleResume = async () => {
    const date = new Date(selectedResumeDate);
    await resumeResource(resource.id, date);
    
    // Schedule notification
    await notificationService.scheduleResumeReminder(resource, date);
    
    setShowResumePicker(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="absolute inset-0 z-0" onClick={onClose}></div>
      <motion.div
        initial={{ y: 20, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, scale: 0.95 }}
        className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 w-full max-w-sm sm:max-w-md mx-4 p-4 sm:p-6 rounded-xl shadow-2xl relative z-10 max-h-[85vh] overflow-y-auto"
      >
        <button onClick={onClose} className="absolute top-3 right-3 sm:top-4 sm:right-4 text-zinc-400 hover:text-[#fbbf24]">
          <XCircle size={20} />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <StatusDot status={resource.status} />
          <div>
            <h2 className="font-sans text-xl font-bold uppercase tracking-tighter">{resource.name}</h2>
            <span className="text-[10px] text-zinc-500 dark:text-white/40 uppercase">{resource.type}</span>
          </div>
        </div>

        <div className="space-y-4">
          {/* Status */}
          <div className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-white/5 rounded-lg">
            <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">Status</span>
            <button
              onClick={() => cycleResourceStatus(resource.id)}
              className={cn(
                "px-2 py-1 rounded text-[10px] font-bold uppercase",
                resource.status === 'Ok' && "bg-emerald-500/10 text-emerald-500",
                resource.status === 'Warning' && "bg-amber-500/10 text-amber-500",
                resource.status === 'Paused' && "bg-zinc-500/10 text-zinc-500",
                resource.status === 'Error' && "bg-red-500/10 text-red-500"
              )}
            >
              {resource.status}
            </button>
          </div>

          {/* Resume Date for Paused */}
          {resource.status === 'Paused' && (
            <div className="p-3 bg-zinc-50 dark:bg-white/5 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40 flex items-center gap-1">
                  <Clock size={12} />
                  Resume By
                </span>
                {daysLeft !== null && (
                  <span className={cn(
                    "text-[10px] font-bold",
                    daysLeft === 0 ? "text-red-500" : daysLeft <= 2 ? "text-amber-500" : "text-emerald-500"
                  )}>
                    {daysLeft === 0 ? 'Due today!' : `${daysLeft} days left`}
                  </span>
                )}
              </div>
              {showResumeDate ? (
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={resumeDate}
                    onChange={e => setResumeDate(e.target.value)}
                    className="flex-1 bg-white dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-3 py-2 text-sm"
                  />
                  <button
                    onClick={handleSaveResumeDate}
                    className="px-3 py-2 bg-[#fbbf24] text-black rounded text-xs font-bold uppercase"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowResumeDate(true)}
                  className="w-full text-left px-3 py-2 bg-white dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded text-sm text-zinc-500 dark:text-white/40 hover:text-[#fbbf24] transition-colors"
                >
                  {resource.resumeBy || 'Set resume date...'}
                </button>
              )}
              
              {/* Resume Button - Opens Date Picker */}
              <button
                onClick={() => setShowResumePicker(true)}
                className="w-full mt-3 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-bold uppercase flex items-center justify-center gap-2 transition-colors"
              >
                <span>▶ Resume</span>
                <span className="text-[10px] opacity-80 font-normal">(Set date + 7-day reminder)</span>
              </button>
              <p className="text-[9px] text-zinc-400 mt-1.5 text-center">
                Click to set resume date and schedule 7-day review reminder
              </p>
            </div>
          )}
          
          {/* Show reminder info for recently resumed resources */}
          {resource.status === 'Ok' && resource.resumedAt && resource.nextReminderAt && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg border border-emerald-200 dark:border-emerald-500/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Clock size={12} />
                  Next Review
                </span>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {new Date(resource.nextReminderAt) > new Date() 
                    ? `${Math.ceil((new Date(resource.nextReminderAt).getTime() - new Date().getTime()) / (24 * 60 * 60 * 1000))} days left`
                    : 'Due today!'}
                </span>
              </div>
              <p className="text-[10px] text-emerald-600/70 dark:text-emerald-400/70 mt-1">
                Resumed on {new Date(resource.resumedAt).toLocaleDateString()}
              </p>
            </div>
          )}

          {/* Email */}
          {resource.email && (
            <div className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-white/5 rounded-lg">
              <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">Email</span>
              <div className="flex items-center gap-2">
                <div className={cn("w-5 h-5 rounded-full flex items-center justify-center text-[7px] font-bold text-white", getEmailColor(resource.email))}>
                  {getEmailInitials(resource.email)}
                </div>
                <span className="text-sm text-zinc-900 dark:text-white">{resource.email}</span>
              </div>
            </div>
          )}

          {/* Dashboard URL */}
          {resource.dashboardUrl && (
            <a
              href={resource.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-white/5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
            >
              <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">Dashboard</span>
              <ExternalLink size={14} className="text-[#fbbf24]" />
            </a>
          )}

          {/* Children Count */}
          {children.length > 0 && (
            <div className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-white/5 rounded-lg">
              <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">Children</span>
              <Link to="/resources" onClick={onClose} className="text-sm font-bold text-[#fbbf24] hover:underline">
                {children.length} resource{children.length > 1 ? 's' : ''} →
              </Link>
            </div>
          )}

          {/* Description */}
          {resource.description && (
            <div className="p-3 bg-zinc-50 dark:bg-white/5 rounded-lg">
              <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40 block mb-1">Description</span>
              <p className="text-sm text-zinc-900 dark:text-white">{resource.description}</p>
            </div>
          )}
        </div>

        {/* Resume Date Picker Modal */}
        {showResumePicker && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <div className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 rounded-xl p-6 w-full max-w-sm shadow-2xl">
              <div className="flex items-center gap-2 mb-4">
                <Bell className="w-5 h-5 text-emerald-500" />
                <h3 className="font-bold text-lg uppercase tracking-tight">Resume Resource</h3>
              </div>
              
              <p className="text-sm text-zinc-500 dark:text-white/60 mb-4">
                When did you resume <span className="font-semibold text-zinc-900 dark:text-white">{resource.name}</span>?
              </p>
              
              <div className="mb-4">
                <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold">
                  Resume Date
                </label>
                <input
                  type="date"
                  value={selectedResumeDate}
                  onChange={e => setSelectedResumeDate(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24]"
                />
              </div>
              
              <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-lg p-3 mb-6">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <Clock size={14} />
                  <span className="text-xs font-bold uppercase">Reminder Scheduled</span>
                </div>
                <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 mt-1">
                  You will be reminded on {new Date(new Date(selectedResumeDate).getTime() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString()} (7 days later)
                </p>
              </div>
              
              <div className="flex gap-2">
                <button
                  onClick={() => setShowResumePicker(false)}
                  className="flex-1 px-4 py-2 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-xs font-bold uppercase text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResume}
                  disabled={!selectedResumeDate}
                  className="flex-1 px-4 py-2 bg-emerald-500 text-white rounded text-xs font-bold uppercase hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Confirm Resume
                </button>
              </div>
            </div>
          </motion.div>
        )}

        <div className="mt-6 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
          >
            Close
          </button>
          <Link
            to="/resources"
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] uppercase font-bold text-center hover:bg-amber-400 transition-colors"
          >
            Edit in Resources
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
