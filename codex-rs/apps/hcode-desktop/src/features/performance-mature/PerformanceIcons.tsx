import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement>;
function Icon({ children, ...props }: Props) { return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...props}>{children}</svg>; }

export const GaugeIcon = (props: Props) => <Icon {...props}><path d="M4.7 19a9 9 0 1 1 14.6 0" /><path d="m12 12 4-4M7 18h10" /></Icon>;
export const DeviceIcon = (props: Props) => <Icon {...props}><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10 18.5h4" /></Icon>;
export const PlayIcon = (props: Props) => <Icon {...props}><path d="m8 5 11 7-11 7V5Z" /></Icon>;
export const StopIcon = (props: Props) => <Icon {...props}><rect x="6" y="6" width="12" height="12" rx="1" /></Icon>;
export const ExportIcon = (props: Props) => <Icon {...props}><path d="M12 3v12m0 0 4-4m-4 4-4-4" /><path d="M5 18v2h14v-2" /></Icon>;
export const AlertIcon = (props: Props) => <Icon {...props}><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></Icon>;
export const ArrowIcon = (props: Props) => <Icon {...props}><path d="m9 18 6-6-6-6" /></Icon>;
export const RefreshIcon = (props: Props) => <Icon {...props}><path d="M20 11a8 8 0 1 0-.3 3M20 4v7h-7" /></Icon>;
export const CloseIcon = (props: Props) => <Icon {...props}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
export const CodeIcon = (props: Props) => <Icon {...props}><path d="m8 9-3 3 3 3m8-6 3 3-3 3m-2-9-4 12" /></Icon>;

