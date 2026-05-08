import { create } from 'zustand';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc, query, where } from 'firebase/firestore';
import { db, auth } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/firebase-error';

export type ResourceType = 
  | 'Email'           // Level 1: Parent - email account
  | 'Supabase' | 'Neon' | 'Vercel' | 'GitHub' | 'GitLab' | 'Bitbucket'
  | 'AIStudio' | 'OpenAI' | 'Anthropic' | 'Cohere'
  | 'AWS' | 'GCP' | 'Azure' | 'DigitalOcean' | 'Linode' | 'Hetzner'
  | 'Cloudflare' | 'Firebase' | 'MongoDB' | 'PlanetScale' | 'Upstash'
  | 'Stripe' | 'Twilio' | 'SendGrid' | 'Telegram' | 'Discord' | 'Slack'
  | 'Figma' | 'Notion' | 'Linear' | 'VercelTeams' | 'Railway' | 'Render'
  | 'DockerHub' | 'NPM' | 'PyPI' | 'Other';
export type ResourceStatus = 'Ok' | 'Warning' | 'Paused' | 'Error';

export interface Resource {
  id: string;
  userId: string;
  name: string;
  type: ResourceType;
  status: ResourceStatus;
  x: number;
  y: number;
  email?: string;           // The associated email (redundant but useful for filtering)
  parentId?: string;        // Parent resource ID for hierarchy
  dashboardUrl?: string;
  description?: string;     // Optional description for projects
  pausedAt?: string;        // ISO timestamp when status changed to Paused (auto-set)
  resumeBy?: string;        // ISO date when user plans to resume (manually set for alerts)
  resumedAt?: string;       // ISO timestamp when actually resumed
  nextReminderAt?: string;  // ISO date for 7-day reminder after resume
  reminderNotified?: boolean; // Whether the 7-day reminder notification was sent
  tags?: string[];          // Custom tags for grouping/filtering
  updatedAt?: string;       // ISO timestamp of last update
}

export interface Link {
  id: string;
  userId: string;
  sourceId: string;
  targetId: string;
}

// Activity log entry for audit trail
export interface ActivityLogEntry {
  id: string;
  timestamp: string;        // ISO timestamp
  action: 'create' | 'update' | 'delete' | 'status_change' | 'position_move' | 'resume' | 'link' | 'unlink' | 'bulk_delete' | 'bulk_status' | 'import' | 'export';
  resourceId?: string;
  resourceName?: string;
  details?: string;         // Human-readable description
  metadata?: Record<string, any>;
}

// Position history entry for undo/redo
interface PositionHistoryEntry {
  id: string;
  x: number;
  y: number;
  timestamp: number;
}

interface DevTrackerState {
  resources: Resource[];
  links: Link[];
  isDarkMode: boolean;
  isLoaded: boolean;
  authLoaded: boolean;
  unsubscribeResources: (() => void) | null;
  unsubscribeLinks: (() => void) | null;
  activityLog: ActivityLogEntry[];
  positionHistory: PositionHistoryEntry[];  // Undo stack
  positionRedoStack: PositionHistoryEntry[]; // Redo stack
  initRealtimeData: () => void;
  stopRealtimeData: () => void;
  addResource: (resource: Omit<Resource, 'id' | 'userId'>) => Promise<string | undefined>;
  updateResource: (id: string, data: Partial<Omit<Resource, 'id' | 'userId'>>) => Promise<void>;
  updateResourcePosition: (id: string, x: number, y: number, skipHistory?: boolean) => Promise<void>;
  cycleResourceStatus: (id: string) => Promise<void>;
  resumeResource: (id: string, resumeDate?: Date) => Promise<void>;
  deleteResource: (id: string) => Promise<void>;
  deleteResourceCascade: (id: string) => Promise<void>;
  bulkDeleteResources: (ids: string[]) => Promise<void>;
  bulkUpdateStatus: (ids: string[], status: ResourceStatus) => Promise<void>;
  bulkSetParent: (childIds: string[], parentId: string | null) => Promise<void>;
  getResourceChildren: (id: string) => Resource[];
  getPausedResourcesNeedingReminder: () => Resource[];
  getPausedResourcesDaysLeft: (resource: Resource) => number | null;
  getDaysUntilResume: (resource: Resource) => number | null;
  getResourcesNeedingReview: () => Resource[];
  getAllTags: () => string[];
  getResourcesByTag: (tag: string) => Resource[];
  addLink: (sourceId: string, targetId: string) => Promise<void>;
  removeLink: (id: string) => Promise<void>;
  exportResources: () => string;  // Returns JSON string
  importResources: (json: string) => Promise<{ imported: number; errors: string[] }>;
  undoPositionChange: () => Promise<void>;
  redoPositionChange: () => Promise<void>;
  canUndo: () => boolean;
  canRedo: () => boolean;
  addActivityLog: (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => void;
  getActivityLog: (resourceId?: string) => ActivityLogEntry[];
  toggleDarkMode: () => void;
  setDarkMode: (value: boolean) => void;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

export const useStore = create<DevTrackerState>((set, get) => ({
  resources: [],
  links: [],
  isDarkMode: true,
  isLoaded: false,
  authLoaded: false,
  unsubscribeResources: null,
  unsubscribeLinks: null,
  activityLog: JSON.parse(localStorage.getItem('tiertrack-activity') || '[]'),
  positionHistory: [],
  positionRedoStack: [],

  initRealtimeData: () => {
    if (!auth.currentUser) return;
    
    // Use query to satisfy Firestore security rules
    const qResources = query(collection(db, 'resources'), where('userId', '==', auth.currentUser.uid));
    const unsubsR = onSnapshot(qResources, (snapshot) => {
      const resources = snapshot.docs.map(d => d.data() as Resource);
      set({ resources });
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'resources');
    });

    const qLinks = query(collection(db, 'links'), where('userId', '==', auth.currentUser.uid));
    const unsubsL = onSnapshot(qLinks, (snapshot) => {
      const links = snapshot.docs.map(d => d.data() as Link);
      set({ links, isLoaded: true });
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'links');
    });

    set({ unsubscribeResources: unsubsR, unsubscribeLinks: unsubsL });
  },

  stopRealtimeData: () => {
    const { unsubscribeResources, unsubscribeLinks } = get();
    if (unsubscribeResources) unsubscribeResources();
    if (unsubscribeLinks) unsubscribeLinks();
    set({ resources: [], links: [], isLoaded: false, unsubscribeResources: null, unsubscribeLinks: null });
  },
  
  addResource: async (resource) => {
    if (!auth.currentUser) return undefined;
    const id = generateId();
    // Remove undefined values - Firestore doesn't accept them
    const cleanResource = Object.fromEntries(
      Object.entries(resource).filter(([_, v]) => v !== undefined)
    ) as Omit<Resource, 'id' | 'userId'>;
    const newRes: Resource = { ...cleanResource, id, userId: auth.currentUser.uid };
    try {
      await setDoc(doc(db, 'resources', id), newRes);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'resources');
      return undefined;
    }
  },
    
  updateResourcePosition: async (id, x, y, skipHistory = false) => {
    if (!skipHistory) {
      const current = get().resources.find(r => r.id === id);
      if (current) {
        set((state) => ({
          positionHistory: [...state.positionHistory.slice(-19), {
            id,
            x: current.x,
            y: current.y,
            timestamp: Date.now()
          }],
          positionRedoStack: [] // Clear redo on new action
        }));
      }
    }
    try {
      await updateDoc(doc(db, 'resources', id), { x, y });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'resources');
    }
  },
    
  cycleResourceStatus: async (id) => {
    const r = get().resources.find(res => res.id === id);
    if (!r) return;
    const statuses: ResourceStatus[] = ['Ok', 'Warning', 'Paused', 'Error'];
    const nextIdx = (statuses.indexOf(r.status) + 1) % statuses.length;
    const nextStatus = statuses[nextIdx];
    // Track when paused for 7-day reminder
    const updates: any = { status: nextStatus };
    if (nextStatus === 'Paused') {
      updates.pausedAt = new Date().toISOString();
    } else {
      updates.pausedAt = null; // Clear when no longer paused
    }
    try {
      await updateDoc(doc(db, 'resources', id), updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'resources');
    }
  },

  resumeResource: async (id, resumeDate) => {
    const r = get().resources.find(res => res.id === id);
    if (!r || r.status !== 'Paused') return;
    
    // Use provided date or default to now
    const actualResumeDate = resumeDate || new Date();
    
    // Calculate 7-day reminder from the resume date
    const nextReminder = new Date(actualResumeDate);
    nextReminder.setDate(nextReminder.getDate() + 7);
    
    const updates: any = {
      status: 'Ok',
      resumedAt: actualResumeDate.toISOString(),
      nextReminderAt: nextReminder.toISOString().split('T')[0], // Store as YYYY-MM-DD
      reminderNotified: false,
      pausedAt: null,
      resumeBy: null
    };
    
    try {
      await updateDoc(doc(db, 'resources', id), updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'resources');
    }
  },

  getPausedResourcesNeedingReminder: () => {
    const { resources } = get();
    const now = new Date();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    
    return resources.filter(r => {
      if (r.status !== 'Paused' || !r.pausedAt) return false;
      const pausedDate = new Date(r.pausedAt);
      const daysPaused = now.getTime() - pausedDate.getTime();
      return daysPaused >= SEVEN_DAYS_MS;
    });
  },

  getPausedResourcesDaysLeft: (resource) => {
    // If resumeBy is set, calculate days until that date
    if (resource.status === 'Paused' && resource.resumeBy) {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const resumeDate = new Date(resource.resumeBy);
      const daysLeft = Math.ceil((resumeDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
      return Math.max(0, daysLeft);
    }
    // Fallback to 7-day default from pausedAt
    if (resource.status !== 'Paused' || !resource.pausedAt) return null;
    const now = new Date();
    const pausedDate = new Date(resource.pausedAt);
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const daysPaused = now.getTime() - pausedDate.getTime();
    const daysLeft = Math.max(0, Math.ceil((SEVEN_DAYS_MS - daysPaused) / (24 * 60 * 60 * 1000)));
    return daysLeft;
  },

  getDaysUntilResume: (resource) => {
    if (!resource.resumeBy) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const resumeDate = new Date(resource.resumeBy);
    const daysLeft = Math.ceil((resumeDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    return daysLeft;
  },

  getResourcesNeedingReview: () => {
    const { resources } = get();
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    return resources.filter(r => {
      if (r.status !== 'Ok' || !r.nextReminderAt) return false;
      const reminderDate = new Date(r.nextReminderAt);
      return reminderDate <= now;
    });
  },
    
  updateResource: async (id, data) => {
    try {
      // Remove undefined values - Firestore doesn't accept them
      const cleanData = Object.fromEntries(
        Object.entries(data).filter(([_, v]) => v !== undefined)
      );
      await updateDoc(doc(db, 'resources', id), cleanData);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'resources');
    }
  },

  getResourceChildren: (id) => {
    const { resources } = get();
    return resources.filter(r => r.parentId === id);
  },

  deleteResource: async (id) => {
    try {
      await deleteDoc(doc(db, 'resources', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'resources');
    }
  },

  deleteResourceCascade: async (id) => {
    const { resources, links, getResourceChildren, deleteResource, removeLink } = get();
    const resource = resources.find(r => r.id === id);
    if (!resource) return;

    try {
      // Find all descendants recursively
      const toDelete: string[] = [id];
      const linksToDelete: string[] = [];
      
      const findChildren = (parentId: string) => {
        const children = resources.filter(r => r.parentId === parentId);
        for (const child of children) {
          toDelete.push(child.id);
          // Find links connected to this child
          links.filter(l => l.sourceId === child.id || l.targetId === child.id).forEach(l => {
            if (!linksToDelete.includes(l.id)) linksToDelete.push(l.id);
          });
          findChildren(child.id);
        }
      };

      // Find links connected to the root resource
      links.filter(l => l.sourceId === id || l.targetId === id).forEach(l => {
        if (!linksToDelete.includes(l.id)) linksToDelete.push(l.id);
      });

      findChildren(id);

      // Delete all links first
      for (const linkId of linksToDelete) {
        await removeLink(linkId);
      }

      // Delete all resources (children first, then parent)
      for (const resourceId of toDelete.reverse()) {
        await deleteResource(resourceId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'resources');
    }
  },
    
  addLink: async (sourceId, targetId) => {
    if (!auth.currentUser) return;
    const { links } = get();
    if (sourceId === targetId || links.some(l => l.sourceId === sourceId && l.targetId === targetId)) {
      return;
    }
    const id = generateId();
    const newLink: Link = { id, sourceId, targetId, userId: auth.currentUser.uid };
    try {
      await setDoc(doc(db, 'links', id), newLink);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'links');
    }
  },
    
  removeLink: async (id) => {
    try {
      await deleteDoc(doc(db, 'links', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'links');
    }
  },

  // --- BULK ACTIONS ---
  bulkDeleteResources: async (ids) => {
    const { deleteResource, addActivityLog } = get();
    for (const id of ids) {
      await deleteResource(id);
    }
    addActivityLog({ action: 'bulk_delete', details: `Deleted ${ids.length} resources` });
  },

  bulkUpdateStatus: async (ids, status) => {
    const { updateResource, addActivityLog } = get();
    const updates: any = { status };
    if (status === 'Paused') {
      updates.pausedAt = new Date().toISOString();
    } else {
      updates.pausedAt = null;
    }
    for (const id of ids) {
      await updateResource(id, updates);
    }
    addActivityLog({ action: 'bulk_status', details: `Set ${ids.length} resources to ${status}` });
  },

  bulkSetParent: async (childIds, parentId) => {
    const { updateResource } = get();
    for (const id of childIds) {
      await updateResource(id, { parentId });
    }
  },

  // --- TAGS ---
  getAllTags: () => {
    const { resources } = get();
    const tagSet = new Set<string>();
    resources.forEach(r => r.tags?.forEach(t => tagSet.add(t)));
    return Array.from(tagSet).sort();
  },

  getResourcesByTag: (tag) => {
    const { resources } = get();
    return resources.filter(r => r.tags?.includes(tag));
  },

  // --- EXPORT / IMPORT ---
  exportResources: () => {
    const { resources, links, addActivityLog } = get();
    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      resources: resources.map(({ userId, ...rest }) => rest), // Strip userId
      links: links.map(({ userId, ...rest }) => rest) // Strip userId
    };
    addActivityLog({ action: 'export', details: `Exported ${resources.length} resources` });
    return JSON.stringify(exportData, null, 2);
  },

  importResources: async (json) => {
    const { addResource, addActivityLog } = get();
    const errors: string[] = [];
    let imported = 0;
    try {
      const data = JSON.parse(json);
      const resources = data.resources || [];
      for (const res of resources) {
        try {
          const { id, ...rest } = res;
          await addResource(rest);
          imported++;
        } catch (err: any) {
          errors.push(`Failed to import ${res.name}: ${err.message}`);
        }
      }
      addActivityLog({ action: 'import', details: `Imported ${imported} resources` });
    } catch (err: any) {
      errors.push(`Invalid JSON: ${err.message}`);
    }
    return { imported, errors };
  },

  // --- UNDO / REDO ---
  undoPositionChange: async () => {
    const { positionHistory, positionRedoStack, updateResourcePosition } = get();
    if (positionHistory.length === 0) return;
    const lastEntry = positionHistory[positionHistory.length - 1];
    // Get current position to save for redo
    const currentRes = get().resources.find(r => r.id === lastEntry.id);
    if (currentRes) {
      set({
        positionRedoStack: [...positionRedoStack, { id: lastEntry.id, x: currentRes.x, y: currentRes.y, timestamp: Date.now() }],
        positionHistory: positionHistory.slice(0, -1)
      });
      await updateResourcePosition(lastEntry.id, lastEntry.x, lastEntry.y, true);
    }
  },

  redoPositionChange: async () => {
    const { positionHistory, positionRedoStack, updateResourcePosition } = get();
    if (positionRedoStack.length === 0) return;
    const nextEntry = positionRedoStack[positionRedoStack.length - 1];
    set({
      positionHistory: [...positionHistory, { ...nextEntry }],
      positionRedoStack: positionRedoStack.slice(0, -1)
    });
    await updateResourcePosition(nextEntry.id, nextEntry.x, nextEntry.y, true);
  },

  canUndo: () => get().positionHistory.length > 0,
  canRedo: () => get().positionRedoStack.length > 0,

  // --- ACTIVITY LOG ---
  addActivityLog: (entry) => {
    const newEntry: ActivityLogEntry = {
      ...entry,
      id: generateId(),
      timestamp: new Date().toISOString()
    };
    set((state) => {
      const log = [newEntry, ...state.activityLog].slice(0, 200); // Keep last 200
      localStorage.setItem('tiertrack-activity', JSON.stringify(log));
      return { activityLog: log };
    });
  },

  getActivityLog: (resourceId) => {
    const { activityLog } = get();
    if (!resourceId) return activityLog;
    return activityLog.filter(e => e.resourceId === resourceId);
  },

  // --- DARK MODE ---
  toggleDarkMode: () =>
    set((state) => {
      const nextMode = !state.isDarkMode;
      if (nextMode) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.documentElement.style.colorScheme = 'light';
      }
      return { isDarkMode: nextMode };
    }),

  setDarkMode: (value) =>
    set(() => {
      if (value) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.documentElement.style.colorScheme = 'light';
      }
      return { isDarkMode: value };
    }),
}));
