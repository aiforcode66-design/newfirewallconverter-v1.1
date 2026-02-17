import type { ReactNode, ComponentType } from 'react';
import type {
    Device, Session, SecurityProfileSettings, ConvertedObjects, PolicyRule,
} from './api';

// Context7: Component Prop Interfaces
// Purpose: Type-safe contracts for each React component

export interface LayoutProps {
    children: ReactNode;
}

export interface StatusBarProps {
    status: Status;
}

export interface Status {
    type: 'idle' | 'loading' | 'success' | 'error';
    message: string;
}

export interface CodeViewerProps {
    sourceCode: string;
    generatedCode: string;
    sourceVendor: string;
    targetVendor: string;
    parsedObjects?: ConvertedObjects | null;
}

export interface UploadPanelProps {
    onUpload: (file: File, vendor: string) => void;
    uploading: boolean;
}

export interface ControlBarProps {
    sourceVendor: string;
    targetVendor: string;
    onTargetChange: (vendor: string) => void;
    onGenerate: () => void;
    onDownload: () => void;
    generating: boolean;
    hasOutput: boolean;
    securityProfiles: SecurityProfilesState;
    onSecurityProfileChange: (profiles: SecurityProfilesState) => void;
    fileName: string;
    onReset: () => void;
}

/** Local UI state for security profiles — uses `enabled` instead of `security_profiles` */
export interface SecurityProfilesState {
    enabled: boolean;
    av: boolean;
    ips: boolean;
    url: boolean;
    ssl: boolean;
}

export interface DeviceListTableProps {
    onAddDevice: () => void;
}

export interface OverviewTabProps {
    device?: Device | null;
    sessionId: string | null;
    sourceCode: string;
    generatedCode: string;
    parsedObjects?: ConvertedObjects | null;
}

export interface ConfigurationTabProps {
    sourceCode: string;
    sourceVendor: string;
    fileName: string;
    onUpload: (file: File, vendor: string) => void;
    uploading: boolean;
    sessionId: string | null;
    deviceVendor?: string;
    securityProfiles: SecurityProfilesState;
    onSecurityProfileChange: (profiles: SecurityProfilesState) => void;
    targetVendor: string;
    onTargetChange: (vendor: string) => void;
    onNavigate: (tab: string) => void;
}

export interface ConversionTabProps {
    sourceCode: string;
    sourceVendor: string;
    generatedCode: string;
    targetVendor: string;
    onGenerate: () => void;
    onDownload: () => void;
    generating: boolean;
    sessionId: string | null;
}

export interface ObjectsTabProps {
    parsedObjects?: ConvertedObjects | null;
    sessionId: string | null;
    conversionFinished: boolean;
    onNavigate: (tab: string) => void;
}

export interface PoliciesTabProps {
    parsedObjects?: ConvertedObjects | null;
    sessionId: string | null;
    conversionFinished: boolean;
    targetVendor: string;
    onNavigate: (tab: string) => void;
}

/** Vendor display metadata */
export interface VendorOption {
    value: string;
    label: string;
    icon: string;
}

/** Delete confirmation modal props */
export interface DeleteConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    count: number;
    loading: boolean;
}

/** Delete dialog props for DeviceListTable */
export interface DeleteDialogProps {
    device: Device;
    onConfirm: () => void;
    onCancel: () => void;
    deleting: boolean;
}

/** StatCard props for OverviewTab */
export interface StatCardProps {
    icon: ComponentType<{ size?: number; color?: string; style?: React.CSSProperties }>;
    label: string;
    value: string | number;
    color: string;
}

/** Security profiles panel props */
export interface SecurityProfilesPanelProps {
    securityProfiles: SecurityProfilesState;
    onSecurityProfileChange: (profiles: SecurityProfilesState) => void;
    compact?: boolean;
}
