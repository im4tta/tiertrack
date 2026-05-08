import React, { useState, useMemo } from 'react';
import { useStore, ResourceType, Resource, ResourceStatus } from '../store';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, X, Trash2, RefreshCw, ExternalLink, Copy, Network, Edit2, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { cn, getEmailColor, getEmailInitials } from '../lib/utils';


// Email is always at top level (Level 1), others can be Level 2 (Service) or Level 3 (Project)
const EMAIL_TYPES: ResourceType[] = ['Email'];
const SERVICE_TYPES: ResourceType[] = [
  'Supabase', 'Neon', 'Vercel', 'GitHub', 'GitLab', 'Bitbucket',
  'AIStudio', 'OpenAI', 'Anthropic', 'Cohere',
  'AWS', 'GCP', 'Azure', 'DigitalOcean', 'Linode', 'Hetzner',
  'Cloudflare', 'Firebase', 'MongoDB', 'PlanetScale', 'Upstash',
  'Stripe', 'Twilio', 'SendGrid', 'Telegram', 'Discord', 'Slack',
  'Figma', 'Notion', 'Linear', 'VercelTeams', 'Railway', 'Render',
  'DockerHub', 'NPM', 'PyPI'
];
const PROJECT_TYPES: ResourceType[] = ['Other', ...SERVICE_TYPES];
const RESOURCE_TYPES: ResourceType[] = [...EMAIL_TYPES, ...SERVICE_TYPES];

function StatusDot({ status }: { status: Resource['status'] }) {
  switch (status) {
    case 'Ok': return (
      <div className="relative flex h-2 w-2">
        <div className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></div>
        <div className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
      </div>
    )
    case 'Warning': return <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
    case 'Paused': return <div className="w-2 h-2 rounded-full bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.5)]" />
    case 'Error': return <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)] animate-pulse" />
  }
}

// Helper function to build tree structure
interface TreeNode {
  resource: Resource;
  children: TreeNode[];
  level: number;
  isExpanded: boolean;
}

export function Resources() {
  const { resources, deleteResourceCascade, updateResource, cycleResourceStatus, addResource, getResourceChildren, getPausedResourcesDaysLeft } = useStore();
  const [filter, setFilter] = useState<ResourceType | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<ResourceStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'status'>('name');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [duplicateSource, setDuplicateSource] = useState<Resource | null>(null);
  const [parentSource, setParentSource] = useState<Resource | null>(null);
  const [editResource, setEditResource] = useState<Resource | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Resource | null>(null);
  const [viewMode, setViewMode] = useState<'all' | 'parents' | 'children'>('all');
  const [displayMode, setDisplayMode] = useState<'table' | 'hierarchy'>('table');
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  // Build tree structure for hierarchy view
  const buildTree = useMemo(() => {
    const filtered = resources.filter(resource => {
      // Type filter
      if (filter !== 'All' && resource.type !== filter) return false;
      // Status filter
      if (statusFilter !== 'All' && resource.status !== statusFilter) return false;
      // View mode filter
      if (viewMode === 'parents' && resource.parentId) return false;
      if (viewMode === 'children' && !resource.parentId) return false;
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return (
          resource.name.toLowerCase().includes(query) ||
          resource.type.toLowerCase().includes(query) ||
          resource.email?.toLowerCase().includes(query) ||
          resource.description?.toLowerCase().includes(query)
        );
      }
      return true;
    });

    // Get root nodes (no parentId)
    const rootNodes = filtered.filter(r => !r.parentId);
    
    const buildNode = (resource: Resource, level: number = 0): TreeNode => {
      const children = filtered
        .filter(r => r.parentId === resource.id)
        .sort((a, b) => {
          if (sortBy === 'name') return a.name.localeCompare(b.name);
          if (sortBy === 'status') return a.status.localeCompare(b.status);
          return 0;
        })
        .map(child => buildNode(child, level + 1));

      return {
        resource,
        children,
        level,
        isExpanded: expandedNodes.has(resource.id)
      };
    };

    return rootNodes
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'status') return a.status.localeCompare(b.status);
        return 0;
      })
      .map(resource => buildNode(resource, 0));
  }, [resources, filter, statusFilter, searchQuery, sortBy, viewMode, expandedNodes]);

  const toggleExpand = (nodeId: string) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId);
      } else {
        newSet.add(nodeId);
      }
      return newSet;
    });
  };

  const expandAll = () => {
    const allIds = new Set(resources.map(r => r.id));
    setExpandedNodes(allIds);
  };

  const collapseAll = () => {
    setExpandedNodes(new Set());
  };

  const countNodes = (node: TreeNode): number => {
    return 1 + node.children.reduce((sum, child) => sum + countNodes(child), 0);
  };

  // Get filtered resources for table view
  const getFilteredResources = useMemo(() => {
    let filtered = resources;
    
    // Type filter
    if (filter !== 'All') {
      filtered = filtered.filter(r => r.type === filter);
    }
    
    // Status filter
    if (statusFilter !== 'All') {
      filtered = filtered.filter(r => r.status === statusFilter);
    }
    
    // View mode filter (parent/children)
    if (viewMode === 'parents') {
      filtered = filtered.filter(r => !r.parentId);
    } else if (viewMode === 'children') {
      filtered = filtered.filter(r => r.parentId);
    }
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(r => 
        r.name.toLowerCase().includes(query) ||
        r.type.toLowerCase().includes(query) ||
        r.email?.toLowerCase().includes(query) ||
        r.description?.toLowerCase().includes(query)
      );
    }
    
    // Sort
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      if (sortBy === 'date') {
        // Sort by pausedAt or resumeBy for paused resources
        if (a.status === 'Paused' && b.status === 'Paused') {
          const aDate = a.resumeBy || a.pausedAt || '';
          const bDate = b.resumeBy || b.pausedAt || '';
          return aDate.localeCompare(bDate);
        }
      }
      return 0;
    });
  }, [resources, filter, statusFilter, viewMode, searchQuery, sortBy]);

  const handleAdd = async (data: { name: string, type: ResourceType, email?: string, dashboardUrl?: string, description?: string }) => {
    const names = data.name.split(',').map(n => n.trim()).filter(Boolean);
    const { addLink } = useStore.getState();
    
    for (const [index, n] of names.entries()) {
      // Auto-derive email from parent chain if not provided
      let derivedEmail = data.email;
      if (!derivedEmail && parentSource) {
        // Walk up the parent chain to find the email
        let current: Resource | undefined = parentSource;
        while (current && current.type !== 'Email') {
          current = resources.find(r => r.id === current?.parentId);
        }
        derivedEmail = current?.name; // Email resource's name IS the email address
      }
      
      const newId = await addResource({
        ...data,
        name: n,
        email: derivedEmail,
        description: data.description,
        status: 'Ok',
        parentId: parentSource?.id,
        x: parentSource ? parentSource.x + 120 : (duplicateSource ? duplicateSource.x + 50 + (index * 20) : Math.random() * 400 + (index * 20)),
        y: parentSource ? parentSource.y + 80 + (index * 60) : (duplicateSource ? duplicateSource.y + 50 + (index * 20) : Math.random() * 400 + (index * 20))
      });
      
      // Auto-create visual link for hierarchy
      if (newId && parentSource) {
        await addLink(parentSource.id, newId);
      }
    }
    
    setIsAddModalOpen(false);
    setDuplicateSource(null);
    setParentSource(null);
  }

  return (
    <div className="p-4 sm:p-6 h-full overflow-y-auto w-full min-w-0 relative">
      <header className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-sans uppercase tracking-tighter">Resources</h1>
          <p className="font-mono text-zinc-500 dark:text-white/40 mt-1 text-[10px] uppercase tracking-wider">Manage infrastructure and states</p>
        </div>
        
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="px-3 py-2 sm:py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-xs uppercase font-bold w-full sm:w-auto"
        >
          + Add Resource
        </button>
      </header>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 mb-4">
        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search resources..."
            className="w-full bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-lg px-4 py-2 pl-10 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
          />
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#fbbf24]"
            >
              <X size={14} />
            </button>
          )}
        </div>
        
        {/* Filter Row */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="flex flex-wrap gap-2 items-center">
            <FilterDropdown 
              value={filter} 
              onChange={setFilter} 
              options={['All', ...RESOURCE_TYPES]} 
              label="Type"
            />
            <FilterDropdown 
              value={statusFilter} 
              onChange={(v) => setStatusFilter(v as ResourceStatus | 'All')} 
              options={['All', 'Ok', 'Warning', 'Paused', 'Error']} 
              label="Status"
            />
            <FilterDropdown 
              value={sortBy} 
              onChange={(v) => setSortBy(v as typeof sortBy)} 
              options={['name', 'status', 'date']} 
              label="Sort"
            />
          </div>
          
          <div className="flex items-center gap-2 sm:ml-auto">
            {/* View Mode Toggles */}
            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-lg p-1">
              <button
                onClick={() => setViewMode('all')}
                className={cn(
                  "px-2 py-1 rounded text-[10px] uppercase font-bold transition-colors",
                  viewMode === 'all' ? "bg-[#fbbf24] text-black" : "text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                All
              </button>
              <button
                onClick={() => setViewMode('parents')}
                className={cn(
                  "px-2 py-1 rounded text-[10px] uppercase font-bold transition-colors",
                  viewMode === 'parents' ? "bg-[#fbbf24] text-black" : "text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                Parents
              </button>
              <button
                onClick={() => setViewMode('children')}
                className={cn(
                  "px-2 py-1 rounded text-[10px] uppercase font-bold transition-colors",
                  viewMode === 'children' ? "bg-[#fbbf24] text-black" : "text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                Children
              </button>
            </div>
            
            {/* Results count */}
            <span className="text-[10px] text-zinc-400 dark:text-white/40 ml-auto">
              {getFilteredResources.length} of {resources.length}
            </span>
          </div>
        </div>
      </div>

      {/* Display Mode Toggle */}
      <div className="flex items-center gap-2 mb-4">
        <div className="flex items-center gap-1 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-lg p-1">
          <button
            onClick={() => setDisplayMode('table')}
            className={cn(
              "px-3 py-1.5 rounded text-[10px] uppercase font-bold transition-colors",
              displayMode === 'table' ? "bg-[#fbbf24] text-black" : "text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white"
            )}
          >
            Table View
          </button>
          <button
            onClick={() => setDisplayMode('hierarchy')}
            className={cn(
              "px-3 py-1.5 rounded text-[10px] uppercase font-bold transition-colors",
              displayMode === 'hierarchy' ? "bg-[#fbbf24] text-black" : "text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white"
            )}
          >
            Hierarchy View
          </button>
        </div>
        
        {displayMode === 'hierarchy' && (
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={expandAll}
              className="px-2 py-1 text-[10px] uppercase font-bold text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Expand All
            </button>
            <button
              onClick={collapseAll}
              className="px-2 py-1 text-[10px] uppercase font-bold text-zinc-500 dark:text-white/40 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Collapse All
            </button>
          </div>
        )}
      </div>

      {/* Table View */}
      {displayMode === 'table' && (
        <div className="bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-xl flex flex-col shadow-sm dark:shadow-none">
        <div className="p-4 border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 flex justify-between items-center">
          <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 dark:text-[#e2e2e7]">Resources List</span>
        </div>
        <div className="overflow-x-auto -mx-4 px-4 sm:-mx-0 sm:px-0">
          <table className="w-full text-left text-[11px] min-w-[360px] sm:min-w-[500px]">
            <thead className="bg-zinc-50 dark:bg-white/5 uppercase text-zinc-500 dark:text-white/30 border-b border-zinc-200 dark:border-white/5">
              <tr>
                <th className="px-2 sm:px-4 py-2 font-medium">Name</th>
                <th className="px-2 sm:px-4 py-2 font-medium w-[60px] sm:w-[100px]">Type</th>
                <th className="px-2 sm:px-4 py-2 font-medium w-[70px] sm:w-[100px]">Status</th>
                <th className="px-2 sm:px-4 py-2 font-medium text-right w-[80px] sm:w-[140px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
              <AnimatePresence>
                {getFilteredResources.map(res => (
                  <motion.tr 
                    key={res.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                    className={cn(
                      "hover:bg-zinc-50 dark:hover:bg-white/5 cursor-pointer group transition-colors",
                      res.status === 'Warning' || res.status === 'Paused' || res.status === 'Error' ? "bg-amber-500/10 dark:bg-amber-400/5" : ""
                    )}
                  >
                    <td className={cn(
                      "px-2 sm:px-4 py-3 text-zinc-900 dark:text-[#e2e2e7] font-medium",
                      res.status === 'Warning' || res.status === 'Paused' || res.status === 'Error' ? "text-amber-700 dark:text-amber-200" : ""
                    )}>
                      <div className="flex items-center gap-2 min-w-0">
                        <StatusDot status={res.status} />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                            <span className="truncate max-w-[100px] sm:max-w-[200px]">{res.name}</span>
                            {res.dashboardUrl && (
                              <a href={res.dashboardUrl} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-[#fbbf24] transition-colors shrink-0" title="Open Dashboard" onClick={e => e.stopPropagation()}>
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                          {res.email && (
                            <div className="flex items-center gap-1.5 mt-1 opacity-70 min-w-0">
                              <div className={cn("w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white shadow-sm shrink-0", getEmailColor(res.email))}>
                                {getEmailInitials(res.email)}
                              </div>
                              <div className="text-[10px] text-zinc-500 dark:text-white/40 truncate">{res.email}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 py-3 uppercase w-[60px] sm:w-[100px]">
                      <span className="text-zinc-500 dark:text-white/40 text-[9px] sm:text-[11px]">
                        {res.type}
                      </span>
                    </td>
                    <td className="px-2 sm:px-4 py-3 w-[70px] sm:w-[100px]">
                      <div className="flex flex-col items-start gap-1">
                        <span className={cn(
                          "inline-flex items-center justify-center px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                          res.status === 'Ok' && "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400",
                          res.status === 'Warning' && "bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
                          res.status === 'Paused' && "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/20 dark:text-zinc-400",
                          res.status === 'Error' && "bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400"
                        )}>
                          {res.status === 'Ok' ? 'ACTIVE' : res.status}
                        </span>
                        {res.status === 'Paused' && (() => {
                          const daysLeft = getPausedResourcesDaysLeft(res);
                          if (daysLeft === null) return null;
                          if (daysLeft === 0) {
                            return (
                              <span className="text-[8px] text-red-500 font-bold animate-pulse">⚠️ Resume now!</span>
                            );
                          }
                          return (
                            <span className={cn(
                              "text-[8px] font-medium",
                              daysLeft <= 2 ? "text-amber-500" : "text-zinc-400"
                            )}>
                              {daysLeft}d left
                            </span>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="px-2 sm:px-4 py-3 text-right w-[80px] sm:w-[140px]">
                      <div className="flex items-center justify-end gap-1 sm:gap-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => { e.stopPropagation(); cycleResourceStatus(res.id); }}
                          className="text-zinc-400 hover:text-amber-500 dark:text-white/40 dark:hover:text-amber-500 transition-colors"
                          title="Cycle Status"
                        >
                          <RefreshCw size={14} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setParentSource(res); setIsAddModalOpen(true); }}
                          className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
                          title="Add Child Resource"
                        >
                          <Network size={14} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setDuplicateSource(res); setIsAddModalOpen(true); }}
                          className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
                          title="Duplicate Resource"
                        >
                          <Copy size={14} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setEditResource(res); setIsEditModalOpen(true); }}
                          className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
                          title="Edit Resource"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setDeleteConfirm(res); }}
                          className="text-zinc-400 hover:text-red-500 dark:text-white/40 dark:hover:text-red-500 transition-colors"
                          title="Delete Resource"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
              {getFilteredResources.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-zinc-500 dark:text-white/30 uppercase text-[10px]">
                    No resources found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Hierarchy View */}
      {displayMode === 'hierarchy' && (
        <div className="bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-xl shadow-sm dark:shadow-none p-4">
          <div className="flex justify-between items-center mb-4">
            <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 dark:text-[#e2e2e7]">Hierarchy View</span>
            <span className="text-[10px] text-zinc-400 dark:text-white/40">
              {buildTree.reduce((count, node) => count + countNodes(node), 0)} of {resources.length}
            </span>
          </div>
          
          {buildTree.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 dark:text-white/30 uppercase text-[10px]">
              No resources found.
            </div>
          ) : (
            <div className="space-y-1">
              {buildTree.map(node => (
                <HierarchyNode
                  node={node}
                  level={0}
                  onToggleExpand={toggleExpand}
                  onEdit={setEditResource}
                  onDelete={setDeleteConfirm}
                  onDuplicate={setDuplicateSource}
                  onAddChild={setParentSource}
                  onCycleStatus={cycleResourceStatus}
                  onOpenModal={() => setIsEditModalOpen(true)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {isAddModalOpen && (
          <Modal onClose={() => { setIsAddModalOpen(false); setDuplicateSource(null); setParentSource(null); }}>
            <AddResourceForm 
              onClose={() => { setIsAddModalOpen(false); setDuplicateSource(null); setParentSource(null); }} 
              onAdd={handleAdd} 
              initialData={duplicateSource}
              parentData={parentSource}
            />
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isEditModalOpen && editResource && (
          <Modal onClose={() => { setIsEditModalOpen(false); setEditResource(null); }}>
            <EditResourceForm 
              resource={editResource}
              onClose={() => { setIsEditModalOpen(false); setEditResource(null); }}
              onSave={async (data) => {
                await updateResource(editResource.id, data);
                setIsEditModalOpen(false);
                setEditResource(null);
              }}
            />
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteConfirm && (
          <Modal onClose={() => setDeleteConfirm(null)}>
            <div className="space-y-6">
              <div>
                <h2 className="font-sans text-xl font-bold uppercase tracking-tighter mb-2">Delete Resource</h2>
                <p className="text-sm text-zinc-500 dark:text-white/40">
                  Are you sure you want to delete <strong className="text-zinc-900 dark:text-white">{deleteConfirm.name}</strong>?
                </p>
                {(() => {
                  const children = getResourceChildren(deleteConfirm.id);
                  if (children.length > 0) {
                    return (
                      <p className="text-xs text-red-500 mt-2">
                        Warning: This will also delete {children.length} child resource(s).
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>
              <div className="flex gap-2 justify-end">
                <button 
                  onClick={() => setDeleteConfirm(null)}
                  className="px-3 py-1.5 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={async () => {
                    await deleteResourceCascade(deleteConfirm.id);
                    setDeleteConfirm(null);
                  }}
                  className="px-3 py-1.5 bg-red-500 border border-red-500 text-white rounded text-[10px] uppercase font-bold hover:bg-red-600 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterDropdown({ value, onChange, options, label }: { value: string, onChange: (v: any) => void, options: string[], label?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded text-[10px] uppercase font-bold transition-all border min-w-[80px] sm:min-w-[100px]",
          value !== 'All'
            ? "bg-[#fbbf24] border-[#fbbf24] text-black"
            : "bg-white dark:bg-white/5 border-zinc-200 dark:border-white/10 text-zinc-500 dark:text-white/40 hover:bg-zinc-50 dark:hover:bg-white/10"
        )}
        title={label}
      >
        <span className="truncate">{label ? `${label}: ${value}` : value}</span>
        <ChevronDown size={14} className={cn("transition-transform", isOpen && "rotate-180")} />
      </button>
      
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          className="absolute top-full left-0 mt-1 w-48 max-h-64 overflow-y-auto bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 rounded shadow-lg z-50 scrollbar-hide"
        >
          {options.map(opt => (
            <button
              key={opt}
              onClick={() => { onChange(opt); setIsOpen(false); }}
              className={cn(
                "w-full text-left px-3 py-2 text-[10px] uppercase font-bold transition-colors",
                value === opt
                  ? "bg-[#fbbf24]/10 text-[#fbbf24]"
                  : "text-zinc-600 dark:text-white/60 hover:bg-zinc-100 dark:hover:bg-white/5"
              )}
            >
              {opt}
            </button>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function FilterBadge({ active, onClick, children }: { active: boolean, onClick: () => void, children: React.ReactNode, key?: React.Key }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 py-1.5 rounded text-[10px] uppercase font-bold transition-all border",
        active 
          ? "bg-[#fbbf24] border-[#fbbf24] text-black" 
          : "bg-white dark:bg-white/5 border-zinc-200 dark:border-white/10 text-zinc-500 dark:text-white/40 hover:bg-zinc-50 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

function Modal({ children, onClose }: { children: React.ReactNode, onClose: () => void }) {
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
        className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 w-full max-w-md p-6 rounded shadow-2xl relative z-10"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24]"
        >
          <X size={16} />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function AddResourceForm({ onClose, onAdd, initialData, parentData }: { onClose: () => void, onAdd: (data: { name: string, type: ResourceType, email?: string, dashboardUrl?: string, description?: string }) => void, initialData?: Resource | null, parentData?: Resource | null }) {
  const [name, setName] = useState(initialData ? `${initialData.name}-copy` : '');
  const [type, setType] = useState<ResourceType>(initialData?.type || parentData?.type || 'Vercel');
  const [email, setEmail] = useState(initialData?.email || '');
  const [dashboardUrl, setDashboardUrl] = useState(initialData?.dashboardUrl || '');
  const [description, setDescription] = useState(initialData?.description || '');

  // Determine available types based on parent
  const getAvailableTypes = (): ResourceType[] => {
    if (!parentData) {
      // Top level: Email only, or any service
      return ['Email', ...SERVICE_TYPES];
    }
    if (parentData.type === 'Email') {
      // Under Email: Can add services
      return SERVICE_TYPES;
    }
    // Under Service: Can add projects (any type, including 'Other')
    return PROJECT_TYPES;
  };

  const availableTypes = getAvailableTypes();
  const formTitle = parentData 
    ? `Add under "${parentData.name}" (${parentData.type})` 
    : initialData 
      ? 'Duplicate Resource' 
      : 'New Resource';
  const nameLabel = parentData?.type === 'Email' 
    ? 'Service/Provider Name(s)' 
    : parentData 
      ? 'Project Name(s)' 
      : 'Resource Name(s)';
  const namePlaceholder = parentData?.type === 'Email'
    ? 'e.g. MySupabase, MyNeonDB'
    : 'e.g. project-a, project-b (comma-separated for bulk)';

  return (
    <div>
      <h2 className="font-sans text-xl font-bold uppercase tracking-tighter mb-6">{formTitle}</h2>
      
      <div className="space-y-4 mb-8">
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">{nameLabel}</label>
          <input 
            type="text" 
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
            placeholder={namePlaceholder}
            autoFocus
          />
        </div>
        
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Type</label>
          <select 
            value={type}
            onChange={e => setType(e.target.value as ResourceType)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors appearance-none"
          >
            {availableTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {!parentData && (
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Email Address</label>
            <input 
              type="email" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="admin@example.com (Optional - auto-derived from parent chain)"
            />
          </div>
        )}
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Dashboard / URL</label>
          <input 
            type="url" 
            value={dashboardUrl}
            onChange={e => setDashboardUrl(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
            placeholder="https://... (Optional)"
          />
        </div>
        {parentData && parentData.type !== 'Email' && (
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Description</label>
            <input 
              type="text" 
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="Brief description (Optional)"
            />
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-end">
        <button 
          onClick={onClose}
          className="px-3 py-1.5 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
        >
          Cancel
        </button>
        <button 
          disabled={!name.trim()}
          onClick={() => onAdd({ name, type, email: email || undefined, dashboardUrl: dashboardUrl || undefined, description: description || undefined })}
          className="px-3 py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] uppercase font-bold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          + Create
        </button>
      </div>
    </div>
  );
}

function EditResourceForm({ resource, onClose, onSave }: { resource: Resource, onClose: () => void, onSave: (data: Partial<Resource>) => void }) {
  const [name, setName] = useState(resource.name);
  const [email, setEmail] = useState(resource.email || '');
  const [dashboardUrl, setDashboardUrl] = useState(resource.dashboardUrl || '');
  const [description, setDescription] = useState(resource.description || '');
  const [resumeBy, setResumeBy] = useState(resource.resumeBy || '');
  const { getPausedResourcesDaysLeft } = useStore();

  return (
    <div>
      <h2 className="font-sans text-xl font-bold uppercase tracking-tighter mb-6">Edit Resource</h2>
      
      <div className="space-y-4 mb-8">
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Resource Name</label>
          <input 
            type="text" 
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
            autoFocus
          />
        </div>

        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Email</label>
          <input 
            type="email" 
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Dashboard URL</label>
          <input 
            type="url" 
            value={dashboardUrl}
            onChange={e => setDashboardUrl(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Description</label>
          <input 
            type="text" 
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
            placeholder="Brief description"
          />
        </div>

        {resource.status === 'Paused' && (
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">
              Resume By Date
              {resumeBy && (() => {
                const daysLeft = getPausedResourcesDaysLeft(resource);
                if (daysLeft === null) return null;
                if (daysLeft === 0) return <span className="ml-2 text-red-500 animate-pulse">⚠️ Due today!</span>;
                return <span className={cn("ml-2", daysLeft <= 2 ? "text-amber-500" : "text-emerald-500")}>{daysLeft}d left</span>;
              })()}
            </label>
            <input 
              type="date" 
              value={resumeBy}
              onChange={e => setResumeBy(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0];
                  setResumeBy(today);
                }}
                className="px-2 py-1 text-[9px] uppercase font-bold bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-colors"
              >
                Today
              </button>
              <button
                onClick={() => {
                  const date = new Date();
                  date.setDate(date.getDate() + 7);
                  setResumeBy(date.toISOString().split('T')[0]);
                }}
                className="px-2 py-1 text-[9px] uppercase font-bold bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-colors"
              >
                +7 Days
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-end">
        <button 
          onClick={onClose}
          className="px-3 py-1.5 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
        >
          Cancel
        </button>
        <button 
          disabled={!name.trim()}
          onClick={() => onSave({ 
            name, 
            email: email || undefined, 
            dashboardUrl: dashboardUrl || undefined,
            description: description || undefined,
            resumeBy: resumeBy || undefined
          })}
          className="px-3 py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] uppercase font-bold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}

// Hierarchy Node Component
interface HierarchyNodeProps {
  node: TreeNode;
  level: number;
  onToggleExpand: (id: string) => void;
  onEdit: (resource: Resource | null) => void;
  onDelete: (resource: Resource | null) => void;
  onDuplicate: (resource: Resource | null) => void;
  onAddChild: (resource: Resource | null) => void;
  onCycleStatus: (id: string) => Promise<void>;
  onOpenModal: () => void;
}

function HierarchyNode({ 
  node, 
  level, 
  onToggleExpand, 
  onEdit, 
  onDelete, 
  onDuplicate, 
  onAddChild, 
  onCycleStatus, 
  onOpenModal 
}: HierarchyNodeProps) {
  const { getPausedResourcesDaysLeft } = useStore();
  const hasChildren = node.children.length > 0;
  const indent = level * 24;

  return (
    <div>
      <div 
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-white/5 transition-colors group",
          node.resource.status === 'Warning' || node.resource.status === 'Paused' || node.resource.status === 'Error' 
            ? "bg-amber-500/10 dark:bg-amber-400/5" 
            : ""
        )}
        style={{ paddingLeft: `${indent + 12}px` }}
      >
        {/* Expand/Collapse Button */}
        <button
          onClick={() => onToggleExpand(node.resource.id)}
          className="flex-shrink-0 w-4 h-4 flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
        >
          {hasChildren ? (
            node.isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : (
            <div className="w-2 h-2 border border-zinc-300 dark:border-zinc-600 rounded-full" />
          )}
        </button>

        {/* Status Dot */}
        <StatusDot status={node.resource.status} />

        {/* Resource Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn(
              "truncate font-medium text-sm",
              node.resource.status === 'Warning' || node.resource.status === 'Paused' || node.resource.status === 'Error' 
                ? "text-amber-700 dark:text-amber-200" 
                : "text-zinc-900 dark:text-[#e2e2e7]"
            )}>
              {node.resource.name}
            </span>
            {node.resource.dashboardUrl && (
              <a 
                href={node.resource.dashboardUrl} 
                target="_blank" 
                rel="noreferrer" 
                className="text-zinc-400 hover:text-[#fbbf24] transition-colors shrink-0" 
                title="Open Dashboard"
              >
                <ExternalLink size={12} />
              </a>
            )}
          </div>
          
          {/* Email and Type */}
          <div className="flex items-center gap-2 mt-1 text-[10px] text-zinc-500 dark:text-white/40">
            <span className="uppercase font-medium">{node.resource.type}</span>
            {node.resource.email && (
              <div className="flex items-center gap-1">
                <div className={cn("w-3 h-3 rounded-full flex items-center justify-center text-[6px] font-bold text-white shrink-0", getEmailColor(node.resource.email))}>
                  {getEmailInitials(node.resource.email)}
                </div>
                <span className="truncate">{node.resource.email}</span>
              </div>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex flex-col items-end gap-1">
          <span className={cn(
            "inline-flex items-center justify-center px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
            node.resource.status === 'Ok' && "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400",
            node.resource.status === 'Warning' && "bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
            node.resource.status === 'Paused' && "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/20 dark:text-zinc-400",
            node.resource.status === 'Error' && "bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400"
          )}>
            {node.resource.status === 'Ok' ? 'ACTIVE' : node.resource.status}
          </span>
          {node.resource.status === 'Paused' && (() => {
            const daysLeft = getPausedResourcesDaysLeft(node.resource);
            if (daysLeft === null) return null;
            if (daysLeft === 0) {
              return (
                <span className="text-[8px] text-red-500 font-bold animate-pulse">⚠️ Resume now!</span>
              );
            }
            return (
              <span className={cn(
                "text-[8px] font-medium",
                daysLeft <= 2 ? "text-amber-500" : "text-zinc-400"
              )}>
                {daysLeft}d left
              </span>
            );
          })()}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={() => onCycleStatus(node.resource.id)}
            className="text-zinc-400 hover:text-amber-500 dark:text-white/40 dark:hover:text-amber-500 transition-colors"
            title="Cycle Status"
          >
            <RefreshCw size={14} />
          </button>
          <button 
            onClick={() => { 
              onAddChild(node.resource); 
              setTimeout(() => onOpenModal(), 0);
            }}
            className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
            title="Add Child Resource"
          >
            <Network size={14} />
          </button>
          <button 
            onClick={() => { onDuplicate(node.resource); onOpenModal(); }}
            className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
            title="Duplicate Resource"
          >
            <Copy size={14} />
          </button>
          <button 
            onClick={() => { onEdit(node.resource); onOpenModal(); }}
            className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors"
            title="Edit Resource"
          >
            <Edit2 size={14} />
          </button>
          <button 
            onClick={() => onDelete(node.resource)}
            className="text-zinc-400 hover:text-red-500 dark:text-white/40 dark:hover:text-red-500 transition-colors"
            title="Delete Resource"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Children */}
      <AnimatePresence>
        {hasChildren && node.isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {node.children.map(child => (
              <HierarchyNode
                node={child}
                level={level + 1}
                onToggleExpand={onToggleExpand}
                onEdit={onEdit}
                onDelete={onDelete}
                onDuplicate={onDuplicate}
                onAddChild={onAddChild}
                onCycleStatus={onCycleStatus}
                onOpenModal={onOpenModal}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
