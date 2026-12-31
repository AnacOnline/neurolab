import {
  Box,
  Hand,
  Info,
  LayoutDashboard,
  PersonStanding,
  ScanEye,
  ScanFace,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Short description shown in the topbar tooltip and mobile drawer. */
  description: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      {
        path: '/',
        label: 'Dashboard',
        icon: LayoutDashboard,
        description: 'Overview of modules and live telemetry',
      },
      {
        path: '/live',
        label: 'Live Vision',
        icon: ScanEye,
        description: 'Unified camera workspace with every detector',
      },
    ],
  },
  {
    label: 'Detection',
    items: [
      {
        path: '/face',
        label: 'Face',
        icon: ScanFace,
        description: 'Multi-face detection, landmarks and orientation',
      },
      {
        path: '/hand',
        label: 'Hand',
        icon: Hand,
        description: 'Hand landmarks, finger count and gestures',
      },
      {
        path: '/object',
        label: 'Object',
        icon: Box,
        description: '80-class NanoDet object detection in a Python worker',
      },
      {
        path: '/pose',
        label: 'Pose',
        icon: PersonStanding,
        description: '33-point skeleton and posture recognition',
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        path: '/settings',
        label: 'Settings',
        icon: Settings,
        description: 'Theme, overlays, thresholds and detection frequency',
      },
      {
        path: '/about',
        label: 'About',
        icon: Info,
        description: 'Privacy, models, credits and technology',
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.path === pathname);
}
