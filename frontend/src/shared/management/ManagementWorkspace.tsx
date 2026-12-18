import { ManagementProvider } from './context';
import type { WorkspaceProps } from './model';
import { WorkspaceLayout } from './WorkspaceLayout';
import '../styles/management.css';
export default function ManagementDemo(props:WorkspaceProps){return <ManagementProvider {...props}><WorkspaceLayout/></ManagementProvider>;}
