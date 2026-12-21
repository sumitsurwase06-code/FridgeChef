import {
  LayoutDashboard,
  Camera,
  History,
  Package,
  Compass,
  Bot,
  CalendarDays,
  ShoppingCart,
  Activity,
  Bookmark,
  User,
  Settings,
} from 'lucide-react';

export const APP_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/app', enabled: true },
  { id: 'scan', label: 'Scan Ingredients', icon: Camera, path: '/app/scan', enabled: true },
  { id: 'scans', label: 'Scan History', icon: History, path: '/app/scans', enabled: true },
  { id: 'pantry', label: 'My Pantry', icon: Package, path: '/app/pantry', enabled: true },
  { id: 'recipes', label: 'Explore Recipes', icon: Compass, path: '/app/recipes', enabled: true },
  { id: 'ai-chef', label: 'AI Chef', icon: Bot, enabled: false },
  { id: 'meal-planner', label: 'Meal Planner', icon: CalendarDays, enabled: false },
  { id: 'shopping-list', label: 'Shopping List', icon: ShoppingCart, enabled: false },
  { id: 'nutrition', label: 'Nutrition', icon: Activity, enabled: false },
  { id: 'saved', label: 'Saved Recipes', icon: Bookmark, path: '/app/saved', enabled: true },
  { id: 'profile', label: 'Profile', icon: User, path: '/app/profile', enabled: true },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/app/settings', enabled: true },
];
