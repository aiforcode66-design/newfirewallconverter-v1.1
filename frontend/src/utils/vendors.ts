// Context7: Vendor Type Definitions

/** VendorType - Supported firewall vendor identifiers */
export type VendorType = 'cisco_asa' | 'fortigate' | 'palo_alto' | 'checkpoint';

/** Vendor display metadata */
export interface Vendor {
    value: string;
    label: string;
    icon: string;
}

/** Vendor lookup table */
export const VENDORS: Vendor[] = [
    { value: 'cisco_asa', label: 'Cisco ASA', icon: '🔷' },
    { value: 'fortigate', label: 'FortiGate', icon: '🔶' },
    { value: 'palo_alto', label: 'Palo Alto', icon: '🔴' },
    { value: 'checkpoint', label: 'Check Point', icon: '🟣' },
];

export const VENDOR_LABEL: Record<string, Vendor> = Object.fromEntries(
    VENDORS.map(v => [v.value, v])
);

/** Get display label for vendor type */
export function getVendorLabel(vendor: string): string {
    return VENDORS.find(v => v.value === vendor)?.label || 'Unknown';
}

/** Get icon for vendor type */
export function getVendorIcon(vendor: string): string {
    return VENDORS.find(v => v.value === vendor)?.icon || '❓';
}

/** Vendor language map for Monaco editor */
export const VENDOR_LANG: Record<string, string> = {
    cisco_asa: 'plaintext',
    fortigate: 'plaintext',
    palo_alto: 'plaintext',
    checkpoint: 'shell',
};
