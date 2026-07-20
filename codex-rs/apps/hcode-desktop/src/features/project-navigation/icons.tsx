import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{children}</svg>;
}

export const SearchIcon = (props: IconProps) => <Icon {...props}><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></Icon>;
export const FolderIcon = (props: IconProps) => <Icon {...props}><path d="M3 6.5h6l2 2h10v9H3z"/></Icon>;
export const PlusIcon = (props: IconProps) => <Icon {...props}><path d="M12 5v14M5 12h14"/></Icon>;
export const MoreIcon = (props: IconProps) => <Icon {...props}><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></Icon>;
export const PinIcon = (props: IconProps) => <Icon {...props}><path d="m9 4 6 0-1 5 3 3H7l3-3zM12 12v8"/></Icon>;
export const ArchiveIcon = (props: IconProps) => <Icon {...props}><path d="M4 7h16v13H4zM3 4h18v3H3zM9 11h6"/></Icon>;
export const EditIcon = (props: IconProps) => <Icon {...props}><path d="m4 20 4.5-1L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5"/></Icon>;
export const ChevronIcon = (props: IconProps) => <Icon {...props}><path d="m9 6 6 6-6 6"/></Icon>;
export const PanelIcon = (props: IconProps) => <Icon {...props}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></Icon>;
