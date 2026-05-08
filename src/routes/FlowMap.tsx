import { useState, useRef, useEffect, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useStore, Resource, ResourceType } from '../store';
import { ZoomIn, ZoomOut, Maximize, Link as LinkIcon, X, ExternalLink, Plus, Search, LayoutGrid, Save, RotateCcw, Menu, Edit2 } from 'lucide-react';
import { cn, getEmailColor, getEmailInitials } from '../lib/utils';
import { motion } from 'motion/react';

const TYPE_COLORS: Record<string, string> = {
  // Level 1: Email
  Email: '#f43f5e',
  
  // Level 2: Services
  Vercel: '#171717',
  Supabase: '#3ECF8E',
  Neon: '#00e5bf',
  GitHub: '#181717',
  GitLab: '#FC6D26',
  Bitbucket: '#2684FF',
  AIStudio: '#4285F4',
  OpenAI: '#10A37F',
  Anthropic: '#D4A574',
  Cohere: '#39594D',
  AWS: '#FF9900',
  GCP: '#4285F4',
  Azure: '#0078D4',
  DigitalOcean: '#0080FF',
  Linode: '#00A95C',
  Hetzner: '#D50C2D',
  Cloudflare: '#F48120',
  Firebase: '#FFCA28',
  MongoDB: '#47A248',
  PlanetScale: '#000000',
  Upstash: '#00E9A3',
  Stripe: '#635BFF',
  Twilio: '#F22F46',
  SendGrid: '#1A82E2',
  Telegram: '#26A5E4',
  Discord: '#5865F2',
  Slack: '#4A154B',
  Figma: '#F24E1E',
  Notion: '#000000',
  Linear: '#5E6AD2',
  VercelTeams: '#171717',
  Railway: '#0B0D0E',
  Render: '#46E3B7',
  DockerHub: '#2496ED',
  NPM: '#CB3837',
  PyPI: '#3775A9',
  Other: '#71717a'
};

const STATUS_COLORS: Record<string, string> = {
  Ok: '#10b981',
  Warning: '#f59e0b',
  Paused: '#a1a1aa',
  Error: '#ef4444'
};

const TYPE_ICONS: Record<string, string> = {
  Email: '📧',
  Supabase: '⚡',
  Neon: '💠',
  Vercel: '▲',
  GitHub: '⚙️',
  GitLab: '🦊',
  Bitbucket: '🪣',
  AIStudio: '🤖',
  OpenAI: '🧠',
  Anthropic: '🌐',
  Cohere: '🔗',
  AWS: '☁️',
  GCP: '🔷',
  Azure: '🟦',
  DigitalOcean: '🌊',
  Linode: '🟢',
  Hetzner: '🔴',
  Cloudflare: '🌟',
  Firebase: '🔥',
  MongoDB: '🍃',
  PlanetScale: '🪐',
  Upstash: '⚡',
  Stripe: '💳',
  Twilio: '📞',
  SendGrid: '📧',
  Telegram: '✈️',
  Discord: '🎮',
  Slack: '💬',
  Figma: '🎨',
  Notion: '📝',
  Linear: '➡️',
  VercelTeams: '👥',
  Railway: '🚂',
  Render: '🔧',
  DockerHub: '🐳',
  NPM: '📦',
  PyPI: '🐍',
  Other: '📋'
};

export function FlowMap() {
  const { resources, links, updateResourcePosition, addLink, removeLink, addResource, getResourceChildren, undoPositionChange, redoPositionChange, canUndo, canRedo, toggleDarkMode, isDarkMode } = useStore();
  
  // Node selection for keyboard shortcuts
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const selectedNodeRef = useRef<string | null>(null);
  useEffect(() => { selectedNodeRef.current = selectedNodeId; }, [selectedNodeId]);

  // Quick add modal state
  const [quickAddParentId, setQuickAddParentId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  // Edit mode state
  const [editMode, setEditMode] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  
  // Search and filter
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<ResourceType | 'All'>('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Ok' | 'Warning' | 'Paused' | 'Error'>('All');
  const [sortBy, setSortBy] = useState<'name' | 'type' | 'status' | 'updatedAt'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showLabels, setShowLabels] = useState(true);

  // Debounced search - updates after 300ms of inactivity
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Filtered resources for display
  const filteredResources = resources.filter(r => {
    if (filterType !== 'All' && r.type !== filterType) return false;
    if (filterStatus !== 'All' && r.status !== filterStatus) return false;
    if (debouncedSearchQuery.trim()) {
      const q = debouncedSearchQuery.toLowerCase();
      return r.name.toLowerCase().includes(q) || r.type.toLowerCase().includes(q);
    }
    return true;
  });
  
  // Viewport transformation - load from localStorage if available
  const [transform, setTransform] = useState(() => {
    const saved = localStorage.getItem('flowmap-view');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch { }
    }
    return { x: 0, y: 0, scale: 1 };
  });
  
  // Persist view to localStorage
  const saveCurrentView = () => {
    localStorage.setItem('flowmap-view', JSON.stringify(transform));
  };
  
  // Save named view
  const saveNamedView = (name: string) => {
    const views = JSON.parse(localStorage.getItem('flowmap-views') || '[]');
    views.push({ name, transform, timestamp: Date.now() });
    localStorage.setItem('flowmap-views', JSON.stringify(views.slice(-10))); // Keep last 10
    setSavedViews(views.slice(-10));
    setViewName('');
  };
  
  // Load named view
  const loadNamedView = (view: {name: string, transform: {x: number, y: number, scale: number}}) => {
    setTransform(view.transform);
  };
  
  // Load saved views on mount
  useEffect(() => {
    const views = JSON.parse(localStorage.getItem('flowmap-views') || '[]');
    setSavedViews(views);
  }, []);

  // --- KEYBOARD SHORTCUTS ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      
      if (e.key === ' ' && !e.repeat) {
        e.preventDefault();
        setIsPanning(true);
        setStartPan({ x: 0, y: 0 });
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          zoomToFit();
        }
      }
      if (e.key === 'l' || e.key === 'L') {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          setLinkMode(prev => !prev);
          setLinkSourceId(null);
        }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const sid = selectedNodeRef.current;
        if (sid && window.confirm('Delete this resource?')) {
          e.preventDefault();
          // Find and delete via store
          const { deleteResource } = useStore.getState();
          deleteResource(sid);
          selectedNodeRef.current = null;
          setSelectedNodeId(null);
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          // Ctrl+Shift+Z = Redo
          redoPositionChange();
        } else {
          // Ctrl+Z = Undo
          undoPositionChange();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [undoPositionChange, redoPositionChange]);

  // --- AUTO-SAVE POSITIONS ---
  useEffect(() => {
    const interval = setInterval(() => {
      saveCurrentView();
    }, 5000);
    return () => clearInterval(interval);
  }, [transform]);

  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const GRID_SIZE = 40;
  const NODE_WIDTH = 180;
  const NODE_HEIGHT = 70;
  const MIN_SPACING = 20;

  // Collision detection - check if position overlaps with any other node
  const checkCollision = (x: number, y: number, excludeId: string): boolean => {
    return resources.some(r => {
      if (r.id === excludeId) return false;
      const dx = Math.abs(r.x - x);
      const dy = Math.abs(r.y - y);
      return dx < (NODE_WIDTH + MIN_SPACING) && dy < (NODE_HEIGHT + MIN_SPACING);
    });
  };

  // Find nearest non-colliding position
  const resolveCollision = (x: number, y: number, excludeId: string): { x: number, y: number } => {
    if (!checkCollision(x, y, excludeId)) return { x, y };
    
    // Spiral search for free spot
    let radius = NODE_WIDTH + MIN_SPACING;
    const angles = [0, Math.PI/4, Math.PI/2, 3*Math.PI/4, Math.PI, 5*Math.PI/4, 3*Math.PI/2, 7*Math.PI/4];
    
    while (radius < 1000) {
      for (const angle of angles) {
        const nx = x + Math.cos(angle) * radius;
        const ny = y + Math.sin(angle) * radius;
        if (!checkCollision(nx, ny, excludeId)) {
          return { x: nx, y: ny };
        }
      }
      radius += NODE_WIDTH + MIN_SPACING;
    }
    return { x, y }; // Fallback to original
  };

  // Layout presets - expanded
  type LayoutType = 'hierarchical' | 'grid' | 'circular' | 'force' | 'radial' | 'cluster' | 'layered' | 'horizontal';
  const [layoutMode, setLayoutMode] = useState<LayoutType>('hierarchical');
  
  // Saved views
  const [savedViews, setSavedViews] = useState<{name: string, transform: {x: number, y: number, scale: number}}[]>([]);
  const [viewName, setViewName] = useState('');
  
  // Mobile panel toggle
  const [showMobilePanel, setShowMobilePanel] = useState(false);
  // Mobile view mode - use simpler HTML-based view instead of SVG
  const [mobileViewMode, setMobileViewMode] = useState<'tree' | 'list'>('tree');

  // Auto-layout: Hierarchical tree layout
  const autoLayout = () => {
    const { resources, getResourceChildren } = useStore.getState();
    const ROOT_X = 400;
    const ROOT_Y = 100;
    const LEVEL_HEIGHT = 140;
    const NODE_SPACING = 220; // Minimum spacing between nodes
    
    // Find root nodes (no parentId)
    const roots = resources.filter(r => !r.parentId);
    
    // Position roots in a row with proper spacing
    const totalWidth = roots.length * NODE_SPACING;
    const startX = ROOT_X - totalWidth / 2 + NODE_SPACING / 2;
    
    roots.forEach((root, i) => {
      const x = startX + i * NODE_SPACING;
      const y = ROOT_Y;
      updateResourcePosition(root.id, x, y);
      
      // Position children recursively
      const positionChildren = (parentId: string, parentX: number, parentY: number, level: number) => {
        const children = getResourceChildren(parentId);
        if (children.length === 0) return;
        
        const childWidth = children.length * NODE_SPACING;
        const childStartX = parentX - childWidth / 2 + NODE_SPACING / 2;
        
        children.forEach((child, idx) => {
          const cx = childStartX + idx * NODE_SPACING;
          const cy = parentY + LEVEL_HEIGHT;
          updateResourcePosition(child.id, cx, cy);
          // Recurse for grandchildren
          positionChildren(child.id, cx, cy, level + 1);
        });
      };
      
      positionChildren(root.id, x, y, 1);
    });
  };

  // Grid layout - arrange nodes in a grid
  const gridLayout = () => {
    const cols = Math.ceil(Math.sqrt(resources.length));
    const spacingX = NODE_WIDTH + MIN_SPACING + 40;
    const spacingY = NODE_HEIGHT + MIN_SPACING + 40;
    const startX = 100;
    const startY = 100;
    
    resources.forEach((r, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      updateResourcePosition(r.id, startX + col * spacingX, startY + row * spacingY);
    });
  };

  // Circular layout - arrange nodes in a circle
  const circularLayout = () => {
    const centerX = 500;
    const centerY = 400;
    // Ensure minimum radius to prevent overlapping (each node needs ~200px arc)
    const minRadius = Math.max(300, resources.length * 35);
    
    resources.forEach((r, i) => {
      const angle = (i / resources.length) * 2 * Math.PI - Math.PI / 2;
      const x = centerX + Math.cos(angle) * minRadius;
      const y = centerY + Math.sin(angle) * minRadius;
      updateResourcePosition(r.id, x, y);
    });
  };

  // Force-directed layout - simple repulsion/attraction simulation
  const forceLayout = () => {
    const iterations = 80;
    const repulsion = 15000; // Increased to prevent overlap
    const attraction = 0.03;
    const damping = 0.85;
    
    // Initialize positions if needed
    const positions = new Map(resources.map(r => [r.id, { x: r.x, y: r.y, vx: 0, vy: 0 }]));
    
    for (let iter = 0; iter < iterations; iter++) {
      // Repulsion between all nodes
      for (let i = 0; i < resources.length; i++) {
        for (let j = i + 1; j < resources.length; j++) {
          const r1 = resources[i];
          const r2 = resources[j];
          const p1 = positions.get(r1.id)!;
          const p2 = positions.get(r2.id)!;
          
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = repulsion / (dist * dist);
          
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          
          p1.vx += fx;
          p1.vy += fy;
          p2.vx -= fx;
          p2.vy -= fy;
        }
      }
      
      // Attraction along links
      links.forEach(link => {
        const p1 = positions.get(link.sourceId);
        const p2 = positions.get(link.targetId);
        if (!p1 || !p2) return;
        
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (dist - 150) * attraction;
        
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        
        p1.vx += fx;
        p1.vy += fy;
        p2.vx -= fx;
        p2.vy -= fy;
      });
      
      // Apply velocity with damping
      positions.forEach((p, id) => {
        p.vx *= damping;
        p.vy *= damping;
        p.x += p.vx;
        p.y += p.vy;
      });
    }
    
    // Apply final positions
    positions.forEach((p, id) => {
      updateResourcePosition(id, p.x, p.y);
    });
  };

  // Radial layout - nodes arranged in concentric circles by level
  const radialLayout = () => {
    const centerX = 500;
    const centerY = 400;
    const levelRadius = 220; // Increased to prevent overlap
    
    // Group by level (distance from root)
    const getLevel = (r: Resource, visited = new Set<string>()): number => {
      if (!r.parentId || visited.has(r.id)) return 0;
      visited.add(r.id);
      const parent = resources.find(p => p.id === r.parentId);
      return parent ? 1 + getLevel(parent, visited) : 0;
    };
    
    const levels = new Map<number, Resource[]>();
    resources.forEach(r => {
      const level = getLevel(r);
      if (!levels.has(level)) levels.set(level, []);
      levels.get(level)!.push(r);
    });
    
    levels.forEach((nodes, level) => {
      const radius = level * levelRadius;
      nodes.forEach((r, i) => {
        const angle = (i / nodes.length) * 2 * Math.PI - Math.PI / 2;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        updateResourcePosition(r.id, x, y);
      });
    });
  };

  // Cluster layout - group by type
  const clusterLayout = () => {
    const types = [...new Set(resources.map(r => r.type))];
    const clusterWidth = 400;
    const clusterHeight = 350;
    const nodesPerRow = Math.ceil(Math.sqrt(types.length));
    
    types.forEach((type, typeIdx) => {
      const typeResources = resources.filter(r => r.type === type);
      const clusterX = (typeIdx % nodesPerRow) * clusterWidth + 150;
      const clusterY = Math.floor(typeIdx / nodesPerRow) * clusterHeight + 150;
      
      // Arrange nodes in grid within cluster with proper spacing
      const NODE_SPACING_X = 220;
      const NODE_SPACING_Y = 100;
      const cols = Math.ceil(Math.sqrt(typeResources.length));
      typeResources.forEach((r, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        updateResourcePosition(r.id, clusterX + col * NODE_SPACING_X, clusterY + row * NODE_SPACING_Y);
      });
    });
  };

  // Layered layout - horizontal levels
  const layeredLayout = () => {
    const levelWidth = 280;
    const nodeHeight = 100;
    
    // Group by parent (or root)
    const groups = new Map<string | null, Resource[]>();
    resources.forEach(r => {
      const key = r.parentId || null;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    });
    
    let xOffset = 100;
    groups.forEach((nodes, parentId) => {
      nodes.forEach((r, i) => {
        updateResourcePosition(r.id, xOffset, 150 + i * nodeHeight);
      });
      xOffset += levelWidth;
    });
  };

  // Horizontal tree layout
  const horizontalLayout = () => {
    const ROOT_X = 100;
    const ROOT_Y = 300;
    const LEVEL_WIDTH = 260;
    const NODE_SPACING = 100; // Minimum vertical spacing between nodes
    
    const roots = resources.filter(r => !r.parentId);
    const totalHeight = roots.length * NODE_SPACING;
    const startY = ROOT_Y - totalHeight / 2 + NODE_SPACING / 2;
    
    roots.forEach((root, i) => {
      const x = ROOT_X;
      const y = startY + i * NODE_SPACING;
      updateResourcePosition(root.id, x, y);
      
      const positionChildren = (parentId: string, parentX: number, parentY: number) => {
        const children = getResourceChildren(parentId);
        if (children.length === 0) return;
        
        const childHeight = children.length * NODE_SPACING;
        const childStartY = parentY - childHeight / 2 + NODE_SPACING / 2;
        
        children.forEach((child, idx) => {
          const cx = parentX + LEVEL_WIDTH;
          const cy = childStartY + idx * NODE_SPACING;
          updateResourcePosition(child.id, cx, cy);
          positionChildren(child.id, cx, cy);
        });
      };
      
      positionChildren(root.id, x, y);
    });
  };

  // Get layout bounds to prevent overflowing
  const getLayoutBounds = () => {
    if (resources.length === 0) return { minX: 0, maxX: 800, minY: 0, maxY: 600 };
    const xs = resources.map(r => r.x);
    const ys = resources.map(r => r.y);
    return {
      minX: Math.min(...xs) - 100,
      maxX: Math.max(...xs) + NODE_WIDTH + 100,
      minY: Math.min(...ys) - 100,
      maxY: Math.max(...ys) + NODE_HEIGHT + 100
    };
  };

  // Check if layout would overflow viewport
  const wouldOverflow = (bounds: {minX: number, maxX: number, minY: number, maxY: number}) => {
    const svg = svgRef.current;
    if (!svg) return false;
    const rect = svg.getBoundingClientRect();
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    return width > rect.width * 2 || height > rect.height * 2;
  };

  // Resolve collisions after layout by pushing overlapping nodes apart
  const resolveLayoutCollisions = () => {
    const { resources } = useStore.getState();
    const threshold = NODE_WIDTH + MIN_SPACING;
    let iterations = 0;
    const maxIterations = 100;
    let hadCollision = true;

    while (hadCollision && iterations < maxIterations) {
      hadCollision = false;
      iterations++;

      for (let i = 0; i < resources.length; i++) {
        for (let j = i + 1; j < resources.length; j++) {
          const r1 = resources[i];
          const r2 = resources[j];
          const dx = r2.x - r1.x;
          const dy = r2.y - r1.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          if (dist < threshold) {
            hadCollision = true;
            const overlap = threshold - dist;
            const pushX = (dx / dist) * overlap * 0.5;
            const pushY = (dy / dist) * overlap * 0.5;

            // Push both nodes apart
            updateResourcePosition(r1.id, r1.x - pushX, r1.y - pushY, true);
            updateResourcePosition(r2.id, r2.x + pushX, r2.y + pushY, true);
          }
        }
      }
    }
  };

  // Apply selected layout with overflow protection and collision resolution
  const applyLayout = () => {
    switch (layoutMode) {
      case 'hierarchical': autoLayout(); break;
      case 'grid': gridLayout(); break;
      case 'circular': circularLayout(); break;
      case 'force': forceLayout(); break;
      case 'radial': radialLayout(); break;
      case 'cluster': clusterLayout(); break;
      case 'layered': layeredLayout(); break;
      case 'horizontal': horizontalLayout(); break;
    }

    // Resolve any remaining collisions after layout
    setTimeout(() => {
      resolveLayoutCollisions();
    }, 50);

    // Auto-zoom to fit after layout
    setTimeout(() => {
      const bounds = getLayoutBounds();
      if (wouldOverflow(bounds)) {
        zoomToFit();
      }
      saveCurrentView();
    }, 200);
  };

  // Zoom to fit all nodes
  const zoomToFit = () => {
    if (resources.length === 0) return;
    
    const padding = 100;
    const xs = resources.map(r => r.x);
    const ys = resources.map(r => r.y);
    const minX = Math.min(...xs) - padding;
    const maxX = Math.max(...xs) + padding + 160; // +node width
    const minY = Math.min(...ys) - padding;
    const maxY = Math.max(...ys) + padding + 70;  // +node height
    
    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;
    
    // Get SVG container size
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    
    const scaleX = rect.width / contentWidth;
    const scaleY = rect.height / contentHeight;
    const scale = Math.min(scaleX, scaleY, 1); // Don't zoom in beyond 1x
    
    const x = -minX * scale + (rect.width - contentWidth * scale) / 2;
    const y = -minY * scale + (rect.height - contentHeight * scale) / 2;
    
    setTransform({ x, y, scale });
  };

  // Snap position to grid
  const snapPosition = (x: number, y: number) => {
    if (!snapToGrid) return { x, y };
    return {
      x: Math.round(x / GRID_SIZE) * GRID_SIZE,
      y: Math.round(y / GRID_SIZE) * GRID_SIZE
    };
  };
  
  // Interaction states
  const [isDraggingNode, setIsDraggingNode] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [linkMode, setLinkMode] = useState(false);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const svgRef = useRef<SVGSVGElement>(null);

  // Helper to get logic coordinates from screen coordinates
  const getSVGPoint = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const pt = svgRef.current.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformedPt = pt.matrixTransform(svgRef.current.getScreenCTM()?.inverse());
    return { x: transformedPt.x, y: transformedPt.y };
  };

  // Wheel to zoom
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const pt = getSVGPoint(e.clientX, e.clientY);
        const zoomDelta = Math.exp(-e.deltaY * 0.005);
        const newScale = Math.min(Math.max(transform.scale * zoomDelta, 0.2), 3);
        
        // Adjust transform to zoom into the mouse point
        const scaleRatio = newScale / transform.scale;
        setTransform(prev => ({
          x: pt.x - (pt.x - prev.x) * scaleRatio,
          y: pt.y - (pt.y - prev.y) * scaleRatio,
          scale: newScale
        }));
      }
    };
    
    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, [transform.scale]);

  // Handle pointer down on background (Panning)
  const handlePointerDownBg = (e: ReactMouseEvent) => {
    if (isDraggingNode || linkMode) return;
    setIsPanning(true);
    setStartPan({ x: e.clientX - transform.x, y: e.clientY - transform.y });
  };

  // Track drag offset and use RAF for smooth updates
  const dragOffset = useRef({ x: 0, y: 0 });
  const rafId = useRef<number | null>(null);
  const pendingPos = useRef<{ x: number, y: number } | null>(null);
  const dragStartPos = useRef<{ x: number, y: number } | null>(null);
  const draggedNodeId = useRef<string | null>(null);

  // Handle global pointer move/up
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (isPanning) {
        setTransform(prev => ({
          ...prev,
          x: e.clientX - startPan.x,
          y: e.clientY - startPan.y
        }));
      } else if (isDraggingNode) {
        const pt = getSVGPoint(e.clientX, e.clientY);
        // Apply offset so node doesn't jump to cursor
        const newX = (pt.x - transform.x) / transform.scale - dragOffset.current.x;
        const newY = (pt.y - transform.y) / transform.scale - dragOffset.current.y;
        
        // Calculate delta from start position
        if (dragStartPos.current && draggedNodeId.current === isDraggingNode) {
          const deltaX = newX - dragStartPos.current.x;
          const deltaY = newY - dragStartPos.current.y;
          
          // Move the dragged node and all its children
          const moveNodeAndChildren = (nodeId: string, dx: number, dy: number, visited = new Set<string>()) => {
            if (visited.has(nodeId)) return; // Prevent circular references
            visited.add(nodeId);
            
            const node = resources.find(r => r.id === nodeId);
            if (!node) return;
            
            // Calculate new position
            const newNodeX = node.x + dx;
            const newNodeY = node.y + dy;
            
            // Update position (skip collision during drag for performance)
            updateResourcePosition(nodeId, newNodeX, newNodeY);
            
            // Move all children recursively
            const children = getResourceChildren(nodeId);
            for (const child of children) {
              moveNodeAndChildren(child.id, dx, dy, visited);
            }
          };
          
          // Only move by delta from original positions
          moveNodeAndChildren(isDraggingNode, deltaX, deltaY);
          
          // Update start position for next delta calculation
          dragStartPos.current = { x: newX, y: newY };
        }
      }
      
      if (linkMode && linkSourceId) {
        const pt = getSVGPoint(e.clientX, e.clientY);
        setMousePos({ x: (pt.x - transform.x)/transform.scale, y: (pt.y - transform.y)/transform.scale });
      }
    };

    const handlePointerUp = () => {
      // Reset drag tracking
      dragStartPos.current = null;
      draggedNodeId.current = null;
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
      pendingPos.current = null;
      setIsPanning(false);
      setIsDraggingNode(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, [isPanning, isDraggingNode, startPan, transform, linkMode, linkSourceId, resources, getResourceChildren]);

  // Handle node click/drag start
  const handleNodePointerDown = (e: ReactPointerEvent, id: string) => {
    e.stopPropagation();
    if (linkMode) {
      if (!linkSourceId) {
        setLinkSourceId(id);
      } else {
        if (id !== linkSourceId) {
          addLink(linkSourceId, id);
        }
        setLinkSourceId(null);
        setLinkMode(false);
      }
    } else {
      const r = resources.find(res => res.id === id);
      const pt = getSVGPoint(e.clientX, e.clientY);
      if (r) {
        // Calculate offset from node origin to grab point
        const nodeScreenX = r.x * transform.scale + transform.x;
        const nodeScreenY = r.y * transform.scale + transform.y;
        dragOffset.current = {
          x: (pt.x - nodeScreenX) / transform.scale,
          y: (pt.y - nodeScreenY) / transform.scale
        };
        // Store initial position for delta calculation
        dragStartPos.current = { x: r.x, y: r.y };
        draggedNodeId.current = id;
      }
      setIsDraggingNode(id);
      setIsPanning(false);
    }
  };

  // Safe mapping of SVG mouse movements (for link line only)
  const handleSvgPointerMove = (e: ReactPointerEvent) => {
    if (linkMode && linkSourceId) {
      const pt = getSVGPoint(e.clientX, e.clientY);
      setMousePos({ x: (pt.x - transform.x)/transform.scale, y: (pt.y - transform.y)/transform.scale });
    }
  };

  // Handle node click (for mobile view)
  const handleNodeClick = (res: Resource) => {
    if (editMode) {
      setEditingResource(res);
    } else {
      setSelectedNodeId(res.id);
    }
  };

  // Handle node double-click to enable edit mode
  const handleNodeDoubleClick = (res: Resource) => {
    setEditingResource(res);
    setEditMode(true);
    setSelectedNodeId(null);
  };

  // Viewport Controls
  const zoomIn = () => setTransform(t => ({ ...t, scale: Math.min(t.scale * 1.2, 3) }));
  const zoomOut = () => setTransform(t => ({ ...t, scale: Math.max(t.scale / 1.2, 0.2) }));
  const resetZoom = () => setTransform({ x: 0, y: 0, scale: 1 });

  return (
    <div className="h-full w-full relative overflow-hidden bg-zinc-50 dark:bg-[#08080a] bg-dot-grid">
      {/* FlowMap Mobile Panel Button - Below global header */}
      <div className="absolute top-16 left-4 z-20 md:hidden">
        <button
          onClick={() => setShowMobilePanel(!showMobilePanel)}
          className={cn(
            "w-10 h-10 flex items-center justify-center rounded-lg shadow-lg transition-all",
            showMobilePanel 
              ? "bg-[#fbbf24] text-black" 
              : "bg-white/90 dark:bg-black/90 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-white"
          )}
        >
          <Menu size={20} />
        </button>
      </div>

      {/* UI Overlay - Desktop only */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none hidden md:flex gap-2">
        <div className="bg-white/80 dark:bg-black/80 backdrop-blur border border-zinc-200 dark:border-white/10 px-2 py-1 rounded text-[10px] uppercase font-bold text-zinc-900 dark:text-white/80 shadow-sm dark:shadow-none">Flow Viewport</div>
      </div>

      {/* Add Resource Button - Top Right (below mobile header) */}
      <div className="absolute top-16 right-4 z-10 md:top-4">
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="px-2 py-2 md:px-3 md:py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-xs uppercase font-bold flex items-center gap-1 shadow-sm hover:shadow-md transition-shadow"
        >
          <Plus size={16} />
          <span className="hidden md:inline">Add Resource</span>
        </button>
      </div>

      {/* Mobile Panel - Filters & Views */}
      {showMobilePanel && (
        <div className="absolute top-16 left-4 right-4 z-20 md:hidden max-h-[70vh] overflow-y-auto">
          <div className="bg-white/95 dark:bg-[#121214]/95 backdrop-blur rounded-lg border border-zinc-200 dark:border-white/10 shadow-xl p-3 flex flex-col gap-2">
            {/* Mobile Search */}
            <div className="relative">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                placeholder="Search resources..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-7 pr-2 py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm text-zinc-700 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#fbbf24]"
              />
            </div>
            
            {/* Mobile Filters */}
            <div className="flex gap-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as ResourceType | 'All')}
                className="flex-1 px-2 py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm text-zinc-700 dark:text-white outline-none"
              >
                <option value="All">All Types</option>
                {Array.from(new Set(resources.map(r => r.type))).sort().map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="flex-1 px-2 py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm text-zinc-700 dark:text-white outline-none"
              >
                <option value="All">All Status</option>
                <option value="Ok">Ok</option>
                <option value="Warning">Warning</option>
                <option value="Paused">Paused</option>
                <option value="Error">Error</option>
              </select>
            </div>

            {/* Mobile Layout Controls */}
            <div className="flex gap-2">
              <select
                value={layoutMode}
                onChange={(e) => setLayoutMode(e.target.value as LayoutType)}
                className="flex-1 px-2 py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm text-zinc-700 dark:text-white outline-none [&>option]:bg-white [&>option]:dark:bg-[#121214] [&>option]:text-zinc-900 [&>option]:dark:text-white"
              >
                <option value="hierarchical">📊 Tree</option>
                <option value="horizontal">→ Horizontal</option>
                <option value="grid">⊞ Grid</option>
                <option value="circular">◯ Circle</option>
                <option value="radial">◎ Radial</option>
                <option value="cluster">⬡ Cluster</option>
                <option value="layered">▥ Layered</option>
                <option value="force">🕸 Force</option>
              </select>
              <button
                onClick={applyLayout}
                className="px-3 py-2 bg-[#fbbf24] text-black rounded text-sm font-bold"
              >
                Layout
              </button>
            </div>

            {/* Mobile Views */}
            {savedViews.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {savedViews.map((view, i) => (
                  <button
                    key={i}
                    onClick={() => { loadNamedView(view); setShowMobilePanel(false); }}
                    className="px-2 py-1 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-xs text-zinc-700 dark:text-white"
                  >
                    {view.name}
                  </button>
                ))}
              </div>
            )}
            
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Save view as..."
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                className="flex-1 px-2 py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm"
              />
              <button
                onClick={() => { viewName && saveNamedView(viewName); }}
                disabled={!viewName}
                className="px-3 py-2 bg-[#fbbf24] text-black rounded text-sm font-bold disabled:opacity-50"
              >
                Save
              </button>
            </div>

            <button
              onClick={() => { zoomToFit(); setShowMobilePanel(false); }}
              className="w-full py-2 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-sm font-bold text-zinc-700 dark:text-white"
            >
              Zoom to Fit
            </button>
          </div>
        </div>
      )}

      {/* Desktop Filters & Views Panel */}
      <div className="absolute top-20 left-4 z-10 hidden md:flex flex-col gap-2 max-w-64">
        {/* Search & Filter Toggle */}
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-7 pr-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#fbbf24]"
            />
          </div>
        </div>
        
        {/* Filter Controls */}
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as ResourceType | 'All')}
            className="flex-1 px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white outline-none"
            title="Filter by Type"
          >
            <option value="All">All Types</option>
            {Array.from(new Set(resources.map(r => r.type))).sort().map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
            className="flex-1 px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white outline-none"
            title="Filter by Status"
          >
            <option value="All">All Status</option>
            <option value="Ok">Ok</option>
            <option value="Warning">Warning</option>
            <option value="Paused">Paused</option>
            <option value="Error">Error</option>
          </select>
        </div>

        {/* Sort Controls */}
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'type' | 'status' | 'updatedAt')}
            className="flex-1 px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white outline-none"
            title="Sort By"
          >
            <option value="name">Name</option>
            <option value="type">Type</option>
            <option value="status">Status</option>
            <option value="updatedAt">Updated</option>
          </select>
          <button
            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            className="px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white hover:bg-zinc-200 transition-all"
            title="Toggle Sort Order"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>

        {/* Saved Views */}
        {savedViews.length > 0 && (
          <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg flex-wrap">
            {savedViews.map((view, i) => (
              <button
                key={i}
                onClick={() => loadNamedView(view)}
                className="px-2 py-1 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all"
                title={`Load view: ${view.name}`}
              >
                {view.name}
              </button>
            ))}
          </div>
        )}
        
        {/* Save View Input */}
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <input
            type="text"
            placeholder="View name..."
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && viewName && saveNamedView(viewName)}
            className="flex-1 px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#fbbf24]"
          />
          <button
            onClick={() => viewName && saveNamedView(viewName)}
            disabled={!viewName}
            className="px-2 py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            title="Save Current View"
          >
            <Save size={12} />
          </button>
          <button
            onClick={saveCurrentView}
            className="px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] text-zinc-700 dark:text-white hover:bg-zinc-200"
            title="Quick Save View"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      {/* Desktop Layout Toolbar - Bottom Left */}
      <div className="absolute bottom-4 left-4 z-10 hidden md:flex flex-col gap-2">
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <select
            value={layoutMode}
            onChange={(e) => setLayoutMode(e.target.value as LayoutType)}
            className="px-2 py-2 bg-white dark:bg-[#1a1a1c] border border-zinc-300 dark:border-white/20 rounded-md text-xs font-bold text-zinc-900 dark:text-white outline-none cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/10 min-w-[160px] [&>option]:bg-white [&>option]:dark:bg-[#1a1a1c] [&>option]:text-zinc-900 [&>option]:dark:text-white"
            title="Select Layout Mode"
          >
            <option value="hierarchical">📊 Hierarchical</option>
            <option value="horizontal">→ Horizontal Tree</option>
            <option value="grid">⊞ Grid Layout</option>
            <option value="circular">◯ Circular</option>
            <option value="radial">◎ Radial</option>
            <option value="cluster">⬡ Cluster by Type</option>
            <option value="layered">▥ Layered Flow</option>
            <option value="force">🕸 Force Directed</option>
          </select>
          <button
            onClick={applyLayout}
            className="px-3 py-2 flex items-center gap-1 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-md text-[10px] font-bold text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all"
            title="Apply Selected Layout"
          >
            <LayoutGrid size={14} />
            Layout
          </button>
          <button
            onClick={zoomToFit}
            className="px-3 py-2 flex items-center gap-1 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-md text-[10px] font-bold text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all"
            title="Zoom to Fit All"
          >
            <Maximize size={14} />
            Fit
          </button>
        </div>
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={cn(
              "w-8 h-8 flex items-center justify-center rounded-md text-[10px] font-bold transition-all",
              showGrid 
                ? "bg-[#fbbf24] text-black" 
                : "bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20"
            )}
            title="Toggle Grid"
          >
            #
          </button>
          <button
            onClick={() => setSnapToGrid(!snapToGrid)}
            className={cn(
              "px-3 h-8 flex items-center gap-1 rounded-md text-[10px] font-bold transition-all",
              snapToGrid 
                ? "bg-[#fbbf24] text-black" 
                : "bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20"
            )}
            title="Snap to Grid"
          >
            <div className="w-2 h-2 border border-current" style={{ 
              background: snapToGrid ? 'currentColor' : 'transparent',
              opacity: snapToGrid ? 0.3 : 1
            }} />
            Snap
          </button>
          <button
            onClick={undoPositionChange}
            disabled={!canUndo()}
            className="w-8 h-8 flex items-center justify-center rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title="Undo Position (Ctrl+Z)"
          >
            ↶
          </button>
          <button
            onClick={redoPositionChange}
            disabled={!canRedo()}
            className="w-8 h-8 flex items-center justify-center rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title="Redo Position (Ctrl+Shift+Z)"
          >
            ↷
          </button>
          <button
            onClick={toggleDarkMode}
            className="w-8 h-8 flex items-center justify-center rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/20 transition-all"
            title="Toggle Dark Mode"
          >
            {isDarkMode ? '☀' : '☾'}
          </button>
        </div>
        <div className="flex gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
          <button
            onClick={() => {
              const json = useStore.getState().exportResources();
              const blob = new Blob([json], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `tiertrack-export-${new Date().toISOString().split('T')[0]}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] font-bold text-zinc-700 dark:text-white hover:bg-emerald-500/20 hover:border-emerald-500/50 transition-all"
            title="Export Resources"
          >
            ⬇ Export
          </button>
          <label
            className="px-2 py-1.5 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] font-bold text-zinc-700 dark:text-white hover:bg-[#fbbf24]/20 hover:border-[#fbbf24]/50 transition-all cursor-pointer"
            title="Import Resources"
          >
            ⬆ Import
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const { importResources } = useStore.getState();
                const result = await importResources(text);
                alert(`Imported ${result.imported} resources. ${result.errors.length} errors.`);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Zoom Controls - Bottom Right */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-row md:flex-col gap-1 bg-white/90 dark:bg-black/90 backdrop-blur rounded-lg p-1.5 border border-zinc-200 dark:border-white/10 shadow-lg">
        <button onClick={zoomIn} className="w-8 h-8 md:w-9 md:h-9 flex items-center justify-center bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-md text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all" title="Zoom In">
          <Plus size={14} className="md:size-4" />
        </button>
        <button onClick={zoomOut} className="w-8 h-8 md:w-9 md:h-9 flex items-center justify-center bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-md text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all" title="Zoom Out">
          <ZoomOut size={14} className="md:size-4" />
        </button>
        <button onClick={resetZoom} className="w-8 h-8 md:w-9 md:h-9 flex items-center justify-center bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded-md text-xs font-bold text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black transition-all font-sans" title="Reset View">
          ⌖
        </button>
        <button 
          onClick={() => setEditMode(!editMode)}
          className={cn(
            "w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-md text-xs font-bold transition-all",
            editMode 
              ? "bg-[#fbbf24] border-[#fbbf24] text-black" 
              : "bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black"
          )}
          title={editMode ? "Exit Edit Mode" : "Enter Edit Mode"}
        >
          <Edit2 size={14} className="md:size-4" />
        </button>
        <button 
          onClick={() => {
            setLinkMode(!linkMode);
            setLinkSourceId(null);
          }}
          className={cn(
            "w-8 h-8 md:w-9 md:h-9 flex items-center justify-center border rounded-md text-xs transition-all",
            linkMode 
              ? "bg-[#fbbf24] border-[#fbbf24] text-black" 
              : "bg-zinc-100 dark:bg-white/10 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-white hover:bg-[#fbbf24] hover:border-[#fbbf24] hover:text-black"
          )}
          title="Connect Nodes"
        >
          <LinkIcon size={14} className="md:size-4" />
        </button>
      </div>

      {linkMode && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-amber-400 text-amber-950 px-6 py-3 rounded-full font-mono text-sm font-semibold shadow-lg shadow-amber-400/20 shadow-xl border border-amber-300"
          >
            {linkSourceId ? "Select target node..." : "Select source node..."}
          </motion.div>
        </div>
      )}

      {/* Mobile View - HTML-based tree/list (no SVG foreignObject issues) */}
      <div className={cn("md:hidden h-full w-full overflow-y-auto bg-zinc-50 dark:bg-[#08080a] pt-14 pb-20", isPanning && "cursor-grabbing")}>
        <MobileFlowView 
          resources={resources}
          links={links}
          searchQuery={debouncedSearchQuery}
          onNodeClick={handleNodeClick}
          onAddChild={setQuickAddParentId}
        />
      </div>

      {/* Desktop SVG Canvas */}
      <svg 
        ref={svgRef}
        className={cn(
          "hidden md:block w-full h-full touch-none",
          isPanning ? "cursor-grabbing" : "cursor-grab",
          linkMode && !linkSourceId ? "cursor-crosshair" : "",
          linkMode && linkSourceId ? "cursor-alias" : ""
        )}
        onPointerDown={handlePointerDownBg}
        onPointerMove={handleSvgPointerMove}
      >
        <defs>
          {/* Grid pattern */}
          <pattern id="grid" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
            <path 
              d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`} 
              fill="none" 
              stroke="rgba(150,150,150,0.15)" 
              strokeWidth="0.5"
            />
          </pattern>
        </defs>

        {/* Grid Background */}
        {showGrid && (
          <rect 
            x="-5000" 
            y="-5000" 
            width="10000" 
            height="10000" 
            fill="url(#grid)" 
            className="pointer-events-none"
          />
        )}

        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          
          {/* Links Layer */}
          <g className="links">
            {links.map(link => {
              const src = resources.find(r => r.id === link.sourceId);
              const tgt = resources.find(r => r.id === link.targetId);
              if (!src || !tgt) return null;

              // Node dimensions approx: w:160, h:70. Centers:
              const sx = src.x + 80;
              const sy = src.y + 35;
              const tx = tgt.x + 80;
              const ty = tgt.y + 35;

              // Bezier curve calculations (simple straight horizontal flow attempt)
              const controlDist = Math.abs(tx - sx) / 2;
              const path = `M ${sx} ${sy} C ${sx + controlDist} ${sy}, ${tx - controlDist} ${ty}, ${tx} ${ty}`;

              return (
                <g key={link.id} onClick={(e) => { e.stopPropagation(); removeLink(link.id); }} className="cursor-pointer group">
                  {/* Invisible wide path for easier clicking */}
                  <path d={path} stroke="transparent" strokeWidth="20" fill="none" />
                  
                  {/* Base path */}
                  <path 
                    d={path} 
                    className="transition-colors group-hover:stroke-black/50 dark:group-hover:stroke-white/50"
                    stroke="rgba(150,150,150,0.3)"
                    strokeWidth="1.5" 
                    fill="none" 
                  />
                  
                  {/* Animated overlay path */}
                  <path 
                    d={path} 
                    className="flow-link-animated opacity-80"
                    stroke="#fbbf24"
                    strokeWidth="1.5" 
                    fill="none" 
                  />
                </g>
              );
            })}

            {/* Active Drawing Link */}
            {linkMode && linkSourceId && (
               <path 
                  d={(() => {
                    const src = resources.find(r => r.id === linkSourceId);
                    if (!src) return '';
                    const sx = src.x + 80;
                    const sy = src.y + 35;
                    const tx = mousePos.x;
                    const ty = mousePos.y;
                    const controlDist = Math.abs(tx - sx) / 2;
                    return `M ${sx} ${sy} C ${sx + controlDist} ${sy}, ${tx - controlDist} ${ty}, ${tx} ${ty}`;
                  })()}
                  className="stroke-amber-500 opacity-50"
                  strokeWidth="2" 
                  strokeDasharray="6 6"
                  fill="none" 
               />
            )}
          </g>

          {/* Nodes Layer */}
          <g className="nodes">
            {resources.map(res => (
              <g 
                key={res.id}
                transform={`translate(${res.x}, ${res.y})`}
                onPointerDown={(e) => handleNodePointerDown(e, res.id)}
                onDoubleClick={() => handleNodeDoubleClick(res)}
                className={cn(
                  "cursor-pointer transition-opacity",
                  !isDraggingNode && "hover:opacity-90",
                  isDraggingNode === res.id && "opacity-80",
                  editMode && "ring-2 ring-[#fbbf24]"
                )}
              >
                <foreignObject x="-10" y="-10" width="180" height="90" className="overflow-visible">
                  <div
                    className={cn(
                      "w-40 bg-white dark:bg-[#121214] border-2 rounded p-3 flex flex-col relative select-none transition-all duration-200 translate-x-[10px] translate-y-[10px]",
                      isDraggingNode === res.id ? "scale-110 shadow-2xl shadow-black/20 dark:shadow-[#fbbf24]/10 ring-1 ring-black/10 dark:ring-white/20 z-10" : "shadow-md dark:shadow-2xl",
                      res.status === 'Error' ? "border-red-500/60" : "border-opacity-40",
                      linkSourceId === res.id ? "ring-2 ring-[#fbbf24]" : ""
                    )}
                    style={res.status !== 'Error' ? {
                      borderColor: `${TYPE_COLORS[res.type] || '#71717a'}66`
                    } : {}}>
                    {/* Quick Add Child Button */}
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuickAddParentId(res.id);
                      }}
                      className="absolute -top-2 -right-2 w-5 h-5 bg-[#fbbf24] hover:bg-[#f59e0b] text-black rounded-full flex items-center justify-center shadow-md hover:shadow-lg transition-all z-20"
                      title="Add Child Resource"
                    >
                      <Plus size={12} strokeWidth={3} />
                    </button>
                    
                    {/* Top Accent strip */}
                    <div 
                      className="h-1 -mt-3 -mx-3 mb-2 rounded-t" 
                      style={{ backgroundColor: TYPE_COLORS[res.type] || '#fbbf24' }} 
                    />
                    
                    <div className="flex justify-between items-center gap-2 mb-1 w-full">
                      <div className="flex items-center gap-2 overflow-hidden flex-1">
                        {/* Type Icon */}
                        <span className="text-sm shrink-0" title={res.type}>
                          {TYPE_ICONS[res.type] || '📋'}
                        </span>
                        
                        <span className="text-[10px] font-bold uppercase truncate" title={res.name}>
                          {res.name}
                        </span>
                      </div>
                      {/* Status Badge */}
                      <div 
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ 
                          backgroundColor: STATUS_COLORS[res.status],
                          boxShadow: `0 0 6px ${STATUS_COLORS[res.status]}90`
                        }}
                      />
                      {res.dashboardUrl && (
                        <a 
                          href={res.dashboardUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          onPointerDown={e => e.stopPropagation()}
                          className="text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24] transition-colors shrink-0 outline-none"
                          title="Open Dashboard"
                        >
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                    <div className="flex justify-between items-center w-full min-w-0 pb-0.5">
                      <div className="flex items-center gap-1">
                        <div className="text-[9px] text-zinc-500 dark:text-white/30 truncate uppercase">
                          {res.type}
                        </div>
                        {/* Child count indicator */}
                        {(() => {
                          const childCount = getResourceChildren(res.id).length;
                          if (childCount > 0) {
                            return (
                              <span className="text-[8px] bg-zinc-100 dark:bg-white/10 text-zinc-500 dark:text-white/40 px-1 rounded">
                                {childCount}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      {res.email && (
                        <div className="flex items-center gap-1.5 ml-2" title={res.email}>
                          <div className={cn("w-3 h-3 rounded-full flex items-center justify-center text-[5px] font-bold text-white shadow-sm shrink-0", getEmailColor(res.email))}>
                            {getEmailInitials(res.email)}
                          </div>
                          <div className="text-[8px] text-zinc-400 dark:text-white/20 truncate">
                            {res.email.length > 15 ? res.email.substring(0, 15) + '...' : res.email}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </foreignObject>
              </g>
            ))}
          </g>
        </g>
      </svg>

      {/* Mini Map - Desktop only */}
      {showMiniMap && resources.length > 0 && (
        <div className="absolute bottom-20 right-4 z-10 hidden md:block w-48 h-32 bg-white/90 dark:bg-black/90 backdrop-blur border border-zinc-200 dark:border-white/20 rounded-lg shadow-lg overflow-hidden">
          <div className="absolute top-1 left-2 text-[9px] uppercase font-bold text-zinc-500 dark:text-white/40">Mini Map</div>
          <button
            onClick={() => setShowMiniMap(false)}
            className="absolute top-1 right-1 text-zinc-400 hover:text-red-500"
          >
            <X size={12} />
          </button>
          <svg className="w-full h-full mt-4" viewBox="0 0 800 600">
            {/* Calculate bounds */}
            {(() => {
              const xs = resources.map(r => r.x);
              const ys = resources.map(r => r.y);
              const minX = Math.min(...xs) - 100;
              const maxX = Math.max(...xs) + 260;
              const minY = Math.min(...ys) - 100;
              const maxY = Math.max(...ys) + 170;
              const scaleX = 800 / (maxX - minX);
              const scaleY = 600 / (maxY - minY);
              const scale = Math.min(scaleX, scaleY);
              const offsetX = (800 - (maxX - minX) * scale) / 2 - minX * scale;
              const offsetY = (600 - (maxY - minY) * scale) / 2 - minY * scale;
              
              return (
                <g>
                  {/* Links */}
                  {links.map(link => {
                    const src = resources.find(r => r.id === link.sourceId);
                    const tgt = resources.find(r => r.id === link.targetId);
                    if (!src || !tgt) return null;
                    return (
                      <line
                        key={link.id}
                        x1={src.x * scale + offsetX + 80 * scale}
                        y1={src.y * scale + offsetY + 35 * scale}
                        x2={tgt.x * scale + offsetX + 80 * scale}
                        y2={tgt.y * scale + offsetY + 35 * scale}
                        stroke="rgba(150,150,150,0.3)"
                        strokeWidth={1}
                      />
                    );
                  })}
                  {/* Nodes */}
                  {resources.map(res => (
                    <rect
                      key={res.id}
                      x={res.x * scale + offsetX}
                      y={res.y * scale + offsetY}
                      width={160 * scale}
                      height={70 * scale}
                      rx={4 * scale}
                      fill={res.status === 'Error' ? '#ef4444' : res.status === 'Paused' ? '#a1a1aa' : res.status === 'Warning' ? '#f59e0b' : '#10b981'}
                      fillOpacity={0.6}
                      stroke={res.id === resources[0]?.id ? '#fbbf24' : 'rgba(255,255,255,0.2)'}
                      strokeWidth={res.id === resources[0]?.id ? 2 : 1}
                      className="cursor-pointer"
                      onClick={() => {
                        // Center view on this node
                        const svg = svgRef.current;
                        if (!svg) return;
                        const rect = svg.getBoundingClientRect();
                        setTransform({
                          x: rect.width / 2 - res.x * transform.scale - 80 * transform.scale,
                          y: rect.height / 2 - res.y * transform.scale - 35 * transform.scale,
                          scale: transform.scale
                        });
                      }}
                    />
                  ))}
                  {/* Viewport indicator */}
                  {(() => {
                    const svg = svgRef.current;
                    if (!svg) return null;
                    const rect = svg.getBoundingClientRect();
                    const viewX = (-transform.x / transform.scale) * scale + offsetX;
                    const viewY = (-transform.y / transform.scale) * scale + offsetY;
                    const viewW = (rect.width / transform.scale) * scale;
                    const viewH = (rect.height / transform.scale) * scale;
                    return (
                      <rect
                        x={viewX}
                        y={viewY}
                        width={viewW}
                        height={viewH}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        strokeDasharray="4 2"
                        pointerEvents="none"
                      />
                    );
                  })()}
                </g>
              );
            })()}
          </svg>
        </div>
      )}

      {/* Add Resource Modal */}
      {isAddModalOpen && (
        <AddResourceModal 
          onClose={() => setIsAddModalOpen(false)} 
          onAdd={async (data) => {
            const newId = await addResource({
              ...data,
              type: data.type as ResourceType,
              status: data.status || 'Ok',
              resumeBy: data.resumeBy,
              x: Math.random() * 400,
              y: Math.random() * 400
            });
            if (newId) setIsAddModalOpen(false);
          }}
        />
      )}

      {/* Quick Add Child Modal */}
      {quickAddParentId && (
        <QuickAddChildModal
          parent={resources.find(r => r.id === quickAddParentId)!}
          onClose={() => setQuickAddParentId(null)}
          onAdd={async (data) => {
            const parent = resources.find(r => r.id === quickAddParentId);
            if (!parent) return;
            
            // Position child near parent but offset
            const offsetX = 150;
            const offsetY = 100;
            const childX = parent.x + offsetX;
            const childY = parent.y + offsetY;
            
            // Check for collision and resolve
            const resolved = resolveCollision(childX, childY, 'new');
            
            const newId = await addResource({
              ...data,
              type: data.type as ResourceType,
              status: 'Ok',
              x: resolved.x,
              y: resolved.y,
              parentId: quickAddParentId,
              email: data.email || parent.email // Inherit email from parent if not specified
            });
            if (newId) {
              // Auto-create link from parent to child
              await addLink(quickAddParentId, newId);
              setQuickAddParentId(null);
            }
          }}
        />
      )}
    </div>
  );
}

// Simple Add Resource Modal for FlowMap
function AddResourceModal({ onClose, onAdd }: { onClose: () => void, onAdd: (data: { name: string, type: string, email?: string, dashboardUrl?: string, description?: string, tags?: string[], status?: 'Ok' | 'Paused', resumeBy?: string }) => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('Vercel');
  const [email, setEmail] = useState('');
  const [dashboardUrl, setDashboardUrl] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<'Ok' | 'Paused'>('Ok');
  const [resumeBy, setResumeBy] = useState('');

  const SERVICE_TYPES = [
    'Email', 'Supabase', 'Neon', 'Vercel', 'GitHub', 'GitLab', 'Bitbucket',
    'AIStudio', 'OpenAI', 'Anthropic', 'Cohere',
    'AWS', 'GCP', 'Azure', 'DigitalOcean', 'Linode', 'Hetzner',
    'Cloudflare', 'Firebase', 'MongoDB', 'PlanetScale', 'Upstash',
    'Stripe', 'Twilio', 'SendGrid', 'Telegram', 'Discord', 'Slack',
    'Figma', 'Notion', 'Linear', 'VercelTeams', 'Railway', 'Render',
    'DockerHub', 'NPM', 'PyPI', 'Other'
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="absolute inset-0 z-0" onClick={onClose}></div>
      <motion.div 
        initial={{ y: 20, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 w-full max-w-sm sm:max-w-md mx-4 p-4 sm:p-6 rounded shadow-2xl relative z-10 max-h-[90vh] overflow-y-auto"
      >
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24]"
        >
          <X size={18} className="sm:size-4" />
        </button>
        
        <h2 className="font-sans text-lg sm:text-xl font-bold uppercase tracking-tighter mb-4 sm:mb-6">New Resource</h2>

        {/* Quick Templates */}
        <div className="mb-4">
          <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Quick Templates</label>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Full Stack', name: 'MyProject', type: 'Vercel', desc: 'Vercel frontend project' },
              { label: 'API + DB', name: 'MyAPI', type: 'Supabase', desc: 'Supabase backend + DB' },
              { label: 'AI Project', name: 'MyAI', type: 'OpenAI', desc: 'AI-powered application' },
              { label: 'Cloud', name: 'MyCloud', type: 'AWS', desc: 'AWS cloud infrastructure' },
            ].map(tpl => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => { setName(tpl.name); setType(tpl.type); setDescription(tpl.desc); }}
                className="px-2 py-1 bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 rounded text-[10px] font-bold text-zinc-600 dark:text-white/60 hover:bg-[#fbbf24]/20 hover:border-[#fbbf24]/50 transition-all"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 mb-8">
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Resource Name</label>
            <input 
              type="text" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="e.g. MyProject"
              autoFocus
            />
          </div>
          
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Type</label>
            <select 
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors appearance-none"
            >
              {SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Email (Optional)</label>
            <input 
              type="email" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="admin@example.com"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Dashboard URL (Optional)</label>
            <input 
              type="url" 
              value={dashboardUrl}
              onChange={e => setDashboardUrl(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Description (Optional)</label>
            <textarea 
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors resize-none"
              placeholder="A short description..."
              rows={2}
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Tags (comma separated)</label>
            <input
              type="text"
              value={tags}
              onChange={e => setTags(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="production, staging, critical..."
            />
          </div>

          {/* Status Selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Status</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('Ok')}
                  className={cn(
                    "flex-1 py-2 rounded text-xs font-bold uppercase transition-all",
                    status === 'Ok' 
                      ? "bg-emerald-500 text-white" 
                      : "bg-zinc-100 dark:bg-white/10 text-zinc-500 dark:text-white/40 hover:bg-emerald-500/20"
                  )}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('Paused')}
                  className={cn(
                    "flex-1 py-2 rounded text-xs font-bold uppercase transition-all",
                    status === 'Paused' 
                      ? "bg-zinc-500 text-white" 
                      : "bg-zinc-100 dark:bg-white/10 text-zinc-500 dark:text-white/40 hover:bg-zinc-500/30"
                  )}
                >
                  Paused
                </button>
              </div>
            </div>
            
            {/* Resume Date - only show when paused */}
            <div className={cn("transition-opacity", status === 'Paused' ? "opacity-100" : "opacity-40 pointer-events-none")}>
              <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">
                Resume By {status === 'Paused' && <span className="text-amber-500">*</span>}
              </label>
              <input 
                type="date" 
                value={resumeBy}
                onChange={e => setResumeBy(e.target.value)}
                className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
                disabled={status !== 'Paused'}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <button 
            onClick={onClose}
            className="px-3 py-1.5 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60 hover:bg-zinc-200 dark:hover:bg-white/10 transition-colors"
          >
            Cancel
          </button>
          <button 
            disabled={!name.trim() || (status === 'Paused' && !resumeBy)}
            onClick={() => onAdd({
              name,
              type: type as ResourceType,
              email: email || undefined,
              dashboardUrl: dashboardUrl || undefined,
              description: description || undefined,
              tags: tags.split(',').map(t => t.trim()).filter(Boolean),
              status: status,
              resumeBy: status === 'Paused' ? resumeBy : undefined
            })}
            className="px-3 py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] uppercase font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Create
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// Quick Add Child Modal - Fast way to add child under a parent
function QuickAddChildModal({ 
  parent, 
  onClose, 
  onAdd 
}: { 
  parent: Resource, 
  onClose: () => void, 
  onAdd: (data: { name: string, type: string, email?: string, dashboardUrl?: string, description?: string }) => void 
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState('Vercel');
  const [email, setEmail] = useState(parent.email || '');
  const [dashboardUrl, setDashboardUrl] = useState('');
  const [description, setDescription] = useState('');

  const SERVICE_TYPES = [
    'Email', 'Supabase', 'Neon', 'Vercel', 'GitHub', 'GitLab', 'Bitbucket',
    'AIStudio', 'OpenAI', 'Anthropic', 'Cohere',
    'AWS', 'GCP', 'Azure', 'DigitalOcean', 'Linode', 'Hetzner',
    'Cloudflare', 'Firebase', 'MongoDB', 'PlanetScale', 'Upstash',
    'Stripe', 'Twilio', 'SendGrid', 'Telegram', 'Discord', 'Slack',
    'Figma', 'Notion', 'Linear', 'VercelTeams', 'Railway', 'Render',
    'DockerHub', 'NPM', 'PyPI', 'Other'
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="absolute inset-0 z-0" onClick={onClose}></div>
      <motion.div 
        initial={{ y: 20, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        className="bg-white dark:bg-[#121214] border border-zinc-200 dark:border-white/20 w-full max-w-sm sm:max-w-md mx-4 p-4 sm:p-6 rounded shadow-2xl relative z-10 max-h-[90vh] overflow-y-auto"
      >
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 text-zinc-400 hover:text-[#fbbf24] dark:text-white/40 dark:hover:text-[#fbbf24]"
        >
          <X size={18} className="sm:size-4" />
        </button>
        
        <h2 className="font-sans text-lg sm:text-xl font-bold uppercase tracking-tighter mb-2">Add Child</h2>
        
        {/* Parent info */}
        <div className="flex items-center gap-2 mb-6 p-2 bg-zinc-50 dark:bg-[#08080a] rounded border border-zinc-200 dark:border-white/10">
          <span className="text-sm">{TYPE_ICONS[parent.type] || '📋'}</span>
          <span className="text-xs font-bold uppercase">{parent.name}</span>
          <span className="text-[9px] text-zinc-400">({parent.type})</span>
        </div>
        
        <div className="space-y-4 mb-8">
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Resource Name</label>
            <input 
              type="text" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="e.g. MyProject"
              autoFocus
            />
          </div>
          
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Type</label>
            <select 
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors appearance-none"
            >
              {SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Email (Optional)</label>
            <input 
              type="email" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="Inherits from parent if empty"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Dashboard URL (Optional)</label>
            <input 
              type="url" 
              value={dashboardUrl}
              onChange={e => setDashboardUrl(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase text-zinc-500 dark:text-white/40 mb-2 font-bold tracking-widest">Description (Optional)</label>
            <textarea 
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-[#08080a] border border-zinc-200 dark:border-white/10 rounded px-4 py-2 text-sm focus:outline-none focus:border-[#fbbf24] transition-colors"
              placeholder="A short description..."
            />
          </div>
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
            onClick={() => onAdd({ name, type: type as ResourceType, email: email || undefined, dashboardUrl: dashboardUrl || undefined, description: description || undefined })}
            className="px-3 py-1.5 bg-[#fbbf24] border border-[#fbbf24] text-black rounded text-[10px] uppercase font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Create Child
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// Mobile-optimized FlowMap view - HTML-based tree/list
function MobileFlowView({ 
  resources, 
  links, 
  searchQuery,
  onNodeClick,
  onAddChild
}: { 
  resources: Resource[];
  links: { id: string; sourceId: string; targetId: string }[];
  searchQuery: string;
  onNodeClick: (res: Resource) => void;
  onAddChild: (id: string) => void;
}) {
  // Build parent-child relationships
  const getChildren = (parentId: string) => {
    const childLinks = links.filter(l => l.sourceId === parentId);
    return childLinks.map(l => resources.find(r => r.id === l.targetId)).filter(Boolean) as Resource[];
  };
  
  const getParent = (resource: Resource) => {
    if (!resource.parentId) return null;
    return resources.find(r => r.id === resource.parentId) || null;
  };

  // Get root nodes (no parent)
  const rootNodes = resources.filter(r => !r.parentId && !getParent(r));
  
  // Orphan nodes with parentId but no actual parent found
  const orphanNodes = resources.filter(r => r.parentId && !getParent(r));
  
  // Filter resources based on search
  const filteredResources = searchQuery 
    ? resources.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           r.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (r.email && r.email.toLowerCase().includes(searchQuery.toLowerCase())))
    : resources;

  const isInSearch = (res: Resource) => {
    if (!searchQuery) return true;
    return filteredResources.some(r => r.id === res.id);
  };

  // Render a node card
  const NodeCard = ({ res, level = 0 }: { res: Resource; level?: number; key?: string }) => {
    const children = getChildren(res.id);
    const parent = getParent(res);
    const hasChildren = children.length > 0;
    const [expanded, setExpanded] = useState(true);
    const [showActions, setShowActions] = useState(false);
    
    if (!isInSearch(res) && !children.some(c => isInSearch(c))) return null;

    return (
      <div className="w-full">
        <div
          className={cn(
            "relative border-2 rounded-lg p-3 mb-2 bg-white dark:bg-[#121214] shadow-sm",
            res.status === 'Error' ? "border-red-500/60" : "border-opacity-40",
            level > 0 && "ml-4"
          )}
          style={{
            marginLeft: level * 16,
            borderColor: res.status === 'Error' ? undefined : `${TYPE_COLORS[res.type] || '#71717a'}66`
          }}
        >
          {/* Connection line for children */}
          {parent && (
            <div className="absolute -left-4 top-1/2 w-4 h-px bg-zinc-300 dark:bg-white/20" />
          )}
          
          {/* Top accent */}
          <div 
            className="absolute top-0 left-0 right-0 h-1 rounded-t-lg" 
            style={{ backgroundColor: TYPE_COLORS[res.type] || '#fbbf24' }} 
          />
          
          <div className="flex items-start gap-3">
            {/* Expand/collapse for nodes with children */}
            {hasChildren && (
              <button 
                onClick={() => setExpanded(!expanded)}
                className="mt-1 w-5 h-5 flex items-center justify-center rounded bg-zinc-100 dark:bg-white/10 text-zinc-500"
              >
                {expanded ? '−' : '+'}
              </button>
            )}
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg">{TYPE_ICONS[res.type] || '📋'}</span>
                <span className="font-bold text-sm truncate">{res.name}</span>
                {res.dashboardUrl && (
                  <a 
                    href={res.dashboardUrl} 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-zinc-400 hover:text-[#fbbf24]"
                    onClick={e => e.stopPropagation()}
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
              
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] uppercase text-zinc-500 dark:text-white/40">{res.type}</span>
                <span className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded font-bold uppercase",
                  res.status === 'Ok' && "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
                  res.status === 'Warning' && "bg-amber-500/20 text-amber-600 dark:text-amber-400",
                  res.status === 'Paused' && "bg-zinc-500/20 text-zinc-600 dark:text-zinc-400",
                  res.status === 'Error' && "bg-red-500/20 text-red-600 dark:text-red-400"
                )}>
                  {res.status === 'Ok' ? 'Active' : res.status}
                </span>
              </div>
              
              {res.email && (
                <div className="flex items-center gap-1 mt-1">
                  <div className={cn("w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white", getEmailColor(res.email))}>
                    {getEmailInitials(res.email)}
                  </div>
                  <span className="text-[10px] text-zinc-500 dark:text-white/40 truncate">{res.email}</span>
                </div>
              )}
            </div>
            
            {/* Quick actions */}
            <button
              onClick={() => setShowActions(!showActions)}
              className="p-1 text-zinc-400 hover:text-[#fbbf24]"
            >
              <Menu size={16} />
            </button>
          </div>
          
          {/* Actions panel */}
          {showActions && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-2 mt-2 pt-2 border-t border-zinc-200 dark:border-white/10"
            >
              <button
                onClick={() => { onAddChild(res.id); setShowActions(false); }}
                className="flex-1 py-1.5 bg-[#fbbf24] text-black rounded text-[10px] uppercase font-bold"
              >
                + Add Child
              </button>
              <button
                onClick={() => { onNodeClick(res); setShowActions(false); }}
                className="px-3 py-1.5 bg-zinc-100 dark:bg-white/10 rounded text-[10px] uppercase font-bold text-zinc-600 dark:text-white/60"
              >
                View
              </button>
            </motion.div>
          )}
        </div>
        
        {/* Render children */}
        {expanded && hasChildren && (
          <div className="relative">
            {/* Vertical connection line */}
            <div className="absolute left-2 top-0 bottom-0 w-px bg-zinc-200 dark:bg-white/20" />
            {children.map(child => (
              <NodeCard key={child.id} res={child} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 space-y-2">
      {/* Header stats */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
        <div className="flex-shrink-0 px-3 py-1.5 bg-emerald-500/10 rounded-lg text-center">
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {resources.filter(r => r.status === 'Ok').length}
          </div>
          <div className="text-[9px] uppercase text-zinc-500">Active</div>
        </div>
        <div className="flex-shrink-0 px-3 py-1.5 bg-amber-500/10 rounded-lg text-center">
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400">
            {resources.filter(r => r.status === 'Warning' || r.status === 'Paused').length}
          </div>
          <div className="text-[9px] uppercase text-zinc-500">Alerts</div>
        </div>
        <div className="flex-shrink-0 px-3 py-1.5 bg-red-500/10 rounded-lg text-center">
          <div className="text-lg font-bold text-red-600 dark:text-red-400">
            {resources.filter(r => r.status === 'Error').length}
          </div>
          <div className="text-[9px] uppercase text-zinc-500">Errors</div>
        </div>
        <div className="flex-shrink-0 px-3 py-1.5 bg-zinc-100 dark:bg-white/5 rounded-lg text-center">
          <div className="text-lg font-bold text-zinc-700 dark:text-white">
            {resources.length}
          </div>
          <div className="text-[9px] uppercase text-zinc-500">Total</div>
        </div>
      </div>

      {/* Tree view */}
      <div className="space-y-1">
        {rootNodes.map(res => (
          <NodeCard key={res.id} res={res} level={0} />
        ))}
        
        {/* Orphan nodes (have parentId but parent not found) */}
        {orphanNodes.length > 0 && (
          <>
            <div className="text-[10px] uppercase text-zinc-400 mt-4 mb-2 font-bold tracking-wider">Orphan Resources</div>
            {orphanNodes.map(res => (
              <NodeCard key={res.id} res={res} level={0} />
            ))}
          </>
        )}
      </div>
      
      {/* Empty state */}
      {resources.length === 0 && (
        <div className="text-center py-8 text-zinc-400">
          <div className="text-4xl mb-2">📋</div>
          <p className="text-sm">No resources yet</p>
          <p className="text-[10px] mt-1">Add your first resource to get started</p>
        </div>
      )}
    </div>
  );
}
